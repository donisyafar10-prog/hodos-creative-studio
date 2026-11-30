import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { generateAtletId } from '@/lib/atlet-id'
import { assignHeatsAndLanes } from '@/lib/heat-assignment'

async function getAuthorizedProfile(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, nama')
    .eq('id', user.id)
    .single()

  if (!profile || !['super_admin', 'admin', 'official'].includes(profile.role)) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { profile }
}

export async function POST(req: Request) {
  const cookieStore = cookies()
  const supabase = createServerClient({
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value
      },
      set(name: string, value: string, options: any) {
        try { cookieStore.set({ name, value, ...options }) } catch {}
      },
      remove(name: string, options: any) {
        try { cookieStore.set({ name, value: '', ...options }) } catch {}
      },
    },
  })

  const auth = await getAuthorizedProfile(supabase)
  if ('error' in auth) return auth.error

  const body = await req.json()
  const { nama, tim, tempat_lahir, tanggal_lahir, gender, event_id, kategori_id, team_id, atlet_id, catatan_waktu_prestasi } = body

  // Jika atlet_id dikirim, ambil data atlet dari database
  let resolvedNama = nama
  let resolvedTempatLahir = tempat_lahir
  let resolvedTanggalLahir = tanggal_lahir
  let resolvedGender = gender

  if (atlet_id) {
    // Coba cari by atlet_id (HDS-XXXXX) atau by id (UUID)
    let existingAthlete = null
    const { data: byAtletId } = await supabase
      .from('participants')
      .select('nama, tempat_lahir, tanggal_lahir, gender')
      .eq('atlet_id', atlet_id)
      .single()
    if (byAtletId) {
      existingAthlete = byAtletId
    } else {
      const { data: byId } = await supabase
        .from('participants')
        .select('nama, tempat_lahir, tanggal_lahir, gender')
        .eq('id', atlet_id)
        .single()
      if (byId) existingAthlete = byId
    }
    if (existingAthlete) {
      resolvedNama = existingAthlete.nama ?? nama
      resolvedTempatLahir = existingAthlete.tempat_lahir ?? tempat_lahir
      resolvedTanggalLahir = existingAthlete.tanggal_lahir ?? tanggal_lahir
      resolvedGender = existingAthlete.gender ?? gender
    }
  }

  if (!resolvedNama) {
    return NextResponse.json({ error: 'Field wajib: nama' }, { status: 400 })
  }
  // Fallback untuk field yang mungkin null (atlet lama / data seed)
  resolvedTempatLahir = resolvedTempatLahir || '-'
  resolvedTanggalLahir = resolvedTanggalLahir || new Date().toISOString().split('T')[0]
  resolvedGender = resolvedGender || 'putra'

  // Tentukan tim yang digunakan
  let timToUse = tim
  if (auth.profile.role === 'official' || auth.profile.role === 'admin') {
    // Official/admin biasa: wajib pakai nama tim sendiri (dari profil)
    timToUse = auth.profile.nama
  }
  // super_admin: bisa pakai tim dari request (tim parameter)

  // Generate unique atlet_id (HDS-XXXXX)
  const atletId = await generateAtletId()

  // Tentukan team_id
  // Untuk panel official (tanpa event_id): cari/buat team global (tanpa event_id) berdasarkan nama tim
  // Untuk registrasi event (dengan event_id): cari/buat team per event
  let resolvedTeamId: string | null = team_id || null
  if (!resolvedTeamId && timToUse) {
    let teamQuery = supabase
      .from('teams')
      .select('id')
      .eq('nama', timToUse)

    if (event_id) {
      teamQuery = teamQuery.eq('event_id', event_id)
    } else {
      // Panel official: team global (event_id IS NULL)
      teamQuery = teamQuery.is('event_id', null)
    }

    const { data: existingTeams } = await teamQuery

    if (existingTeams && existingTeams.length > 0) {
      resolvedTeamId = existingTeams[0].id
    } else {
      const insertData: any = { nama: timToUse }
      if (event_id) {
        insertData.event_id = event_id
      }
      // Panel official: tidak set event_id (team global)
      const { data: newTeam } = await supabase
        .from('teams')
        .insert(insertData)
        .select('id')
        .single()
      resolvedTeamId = newTeam?.id ?? null
    }
  }

  const { data: participant, error } = await supabase
    .from('participants')
    .insert({
      nama: resolvedNama,
      team_id: resolvedTeamId,
      tempat_lahir: resolvedTempatLahir,
      tanggal_lahir: resolvedTanggalLahir,
      gender: resolvedGender,
      atlet_id: atletId,
      event_category_id: kategori_id || null,
      catatan_waktu_prestasi: catatan_waktu_prestasi ?? '99.99.99',
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Auto-generate / regenerate heats when category has more than 8 participants.
  // Jika heat sudah ada, hapus dan buat ulang sehingga atlet baru ikut masuk ke Buku Acara.
  if (kategori_id) {
    try {
      const adminSupabase = createAdminClient()

      const { data: catParticipants } = await adminSupabase
        .from('participants')
        .select('id, nama, catatan_waktu_prestasi')
        .eq('event_category_id', kategori_id)

      if (catParticipants && catParticipants.length > 8) {
        const { totalHeats, assignments } = assignHeatsAndLanes(
          catParticipants.map((p) => ({
            id: p.id,
            nama: p.nama,
            waktu_prestasi: p.catatan_waktu_prestasi ?? '',
          }))
        )

        // Hapus heat dan heat_lanes lama jika sudah ada (regenerate)
        const { data: existingHeats } = await adminSupabase
          .from('heats')
          .select('id')
          .eq('event_category_id', kategori_id)

        if (existingHeats && existingHeats.length > 0) {
          const heatIds = existingHeats.map((h) => h.id)
          await adminSupabase.from('heat_lanes').delete().in('heat_id', heatIds)
          await adminSupabase.from('heats').delete().in('id', heatIds)
        }

        const { data: newHeats } = await adminSupabase
          .from('heats')
          .insert(
            Array.from({ length: totalHeats }, (_, i) => ({
              event_category_id: kategori_id,
              nomor_heat: i + 1,
            }))
          )
          .select('id, nomor_heat')

        if (newHeats) {
          const heatIdByNumber = new Map(newHeats.map((h) => [h.nomor_heat, h.id]))
          const laneInserts = assignments.map((a) => ({
            heat_id: heatIdByNumber.get(a.heat)!,
            nomor_lintasan: a.lane,
            participant_id: a.participantId,
            waktu_prestasi: null,
          }))
          await adminSupabase.from('heat_lanes').insert(laneInserts)
        }
      }
    } catch (e) {
      console.error('Auto-heat generation failed:', e)
    }
  }

  return NextResponse.json(participant)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const eventId = searchParams.get('event_id')

  if (!eventId) {
    return NextResponse.json({ error: 'event_id wajib diisi' }, { status: 400 })
  }

  const cookieStore = cookies()
  const supabase = createServerClient({
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value
      },
      set(name: string, value: string, options: any) {
        try { cookieStore.set({ name, value, ...options }) } catch {}
      },
      remove(name: string, options: any) {
        try { cookieStore.set({ name, value: '', ...options }) } catch {}
      },
    },
  })

  const auth = await getAuthorizedProfile(supabase)
  if ('error' in auth) return auth.error

  // Ambil category IDs untuk event ini dulu
  const { data: categories } = await supabase
    .from('event_categories')
    .select('id')
    .eq('event_id', eventId)

  const categoryIds = (categories ?? []).map((c: any) => c.id)

  let query = supabase
    .from('participants')
    .select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, team_id, tahun_lahir, gender, event_category_id, catatan_waktu_prestasi, teams(nama)')
    .order('nama', { ascending: true })

  // Filter by team for non-super_admin
  if (auth.profile.role !== 'super_admin') {
    // Cari team_id berdasarkan nama tim dari profil
    const { data: userTeam } = await supabase
      .from('teams')
      .select('id')
      .eq('nama', auth.profile.nama)
      .eq('event_id', eventId)
      .single()
    if (userTeam) {
      query = query.eq('team_id', userTeam.id)
    } else {
      // Tim tidak ditemukan untuk event ini
      return NextResponse.json([])
    }
  }

  if (categoryIds.length > 0) {
    query = query.in('event_category_id', categoryIds)
  } else {
    query = query.is('event_category_id', null)
  }

  const { data: participants, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const result = (participants ?? []).map((p: any) => ({
    id: p.id,
    nama: p.nama,
    atlet_id: p.atlet_id ?? null,
    tempat_lahir: p.tempat_lahir ?? null,
    tanggal_lahir: p.tanggal_lahir ?? null,
    team_nama: p?.teams?.nama ?? null,
    tahun_lahir: p.tahun_lahir ?? null,
    gender: p.gender ?? null,
    event_category_id: p.event_category_id,
    catatan_waktu_prestasi: p.catatan_waktu_prestasi ?? null,
  }))

  return NextResponse.json(result)
}