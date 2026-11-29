import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

async function getAuthorizedProfile(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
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
  const { event_id, kategori_id, team_name, athlete_ids } = body

  if (!event_id || !kategori_id || !team_name || !athlete_ids || athlete_ids.length !== 4) {
    return NextResponse.json({ error: 'Data tidak lengkap. Butuh event, kategori, tim, dan 4 atlet.' }, { status: 400 })
  }

  // Cari atau buat tim
  let teamId: string | null = null
  const { data: existingTeam } = await supabase
    .from('teams')
    .select('id')
    .eq('nama', team_name)
    .eq('event_id', event_id)
    .single()

  if (existingTeam) {
    teamId = existingTeam.id
  } else {
    const { data: newTeam } = await supabase
      .from('teams')
      .insert({ nama: team_name, event_id })
      .select('id')
      .single()
    teamId = newTeam?.id ?? null
  }

  if (!teamId) {
    return NextResponse.json({ error: 'Gagal membuat/temukan tim' }, { status: 500 })
  }

  // Ambil kategori untuk cek apakah estafet
  const { data: category } = await supabase
    .from('event_categories')
    .select('*')
    .eq('id', kategori_id)
    .single()

  if (!category) {
    return NextResponse.json({ error: 'Kategori tidak ditemukan' }, { status: 404 })
  }

  // Buat peserta estafet (satu entry per tim estafet)
  // Gunakan nama tim sebagai nama "atlet estafet" atau gabungan nama
  const athleteNames: string[] = []
  for (const aid of athlete_ids) {
    const { data: p } = await supabase.from('participants').select('nama').eq('id', aid).single()
    if (p) athleteNames.push(p.nama)
  }

  const estafetName = `${team_name} Estafet (${athleteNames.join(', ')})`

  const { data: estafetParticipant, error } = await supabase
    .from('participants')
    .insert({
      nama: estafetName,
      team_id: teamId,
      event_category_id: kategori_id,
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Buat heat lane untuk estafet (satu heat, 4 lintasan)
  const { data: heat } = await supabase
    .from('heats')
    .select('id')
    .eq('event_category_id', kategori_id)
    .order('nomor_heat', { ascending: false })
    .limit(1)
    .single()

  let heatId = heat?.id
  if (!heatId) {
    const { data: newHeat } = await supabase
      .from('heats')
      .insert({ event_category_id: kategori_id, nomor_heat: 1 })
      .select('id')
      .single()
    heatId = newHeat?.id
  }

  if (heatId) {
    // Assign 4 atlet ke 4 lintasan
    const lanes = athlete_ids.map((aid: string, idx: number) => ({
      heat_id: heatId,
      nomor_lintasan: idx + 1,
      participant_id: aid,
      waktu_prestasi: null,
    }))

    await supabase.from('heat_lanes').insert(lanes)
  }

  return NextResponse.json(estafetParticipant)
}