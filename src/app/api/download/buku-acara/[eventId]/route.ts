import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { makeBukuAcaraPdf } from '@/lib/pdf-helper'

const ALLOWED_ROLES = ['super_admin', 'admin', 'official']

async function getAuthorizedUser(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
    return { error: NextResponse.json({ error: 'Forbidden - download access restricted' }, { status: 403 }) }
  }

  return { user, profile }
}

export async function GET(
  req: Request,
  { params }: { params: { eventId: string } }
) {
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

  const auth = await getAuthorizedUser(supabase)
  if ('error' in auth) return auth.error

  const { eventId } = params

  const { data: event, error: eError } = await supabase
    .from('events')
    .select('*')
    .eq('id', eventId)
    .single()

  if (eError || !event) {
    return NextResponse.json({ error: 'Event tidak ditemukan' }, { status: 404 })
  }

  const { data: categories } = await supabase
    .from('event_categories')
    .select('*')
    .eq('event_id', eventId)
    .order('urutan', { ascending: true })

  const { data: teams } = await supabase.from('teams').select('id, nama').eq('event_id', eventId)

  const heatsByCategory = new Map<string, Array<{ id: string; nomor_heat: number; lanes: Array<{ nomor_lintasan: number; participant_id: string | null; waktu_prestasi: string | null; participant?: { id: string; nama: string; atlet_id: string | null; tempat_lahir: string | null; tanggal_lahir: string | null; tahun_lahir: number | null; gender: string | null; team_nama: string | null } }> }>>()
  for (const cat of categories ?? []) {
    const { data: heats } = await supabase
      .from('heats')
      .select('id, nomor_heat')
      .eq('event_category_id', cat.id)
      .order('nomor_heat', { ascending: true })

    const heatIds = (heats ?? []).map((h: any) => h.id)
    const heatList: any[] = []
    if (heatIds.length > 0) {
      const { data: lanes } = await supabase
        .from('heat_lanes')
        .select('id, heat_id, nomor_lintasan, participant_id, waktu_prestasi, participants(id, nama, atlet_id, tempat_lahir, tanggal_lahir, tahun_lahir, gender, teams(nama))')
        .in('heat_id', heatIds)
        .order('nomor_lintasan', { ascending: true })

      for (const heat of heats ?? []) {
        const heatLanes = (lanes ?? []).filter((l: any) => l.heat_id === heat.id)
        heatList.push({
          id: heat.id,
          nomor_heat: heat.nomor_heat,
          lanes: heatLanes.map((l: any) => ({
            nomor_lintasan: l.nomor_lintasan,
            participant_id: l.participant_id,
            waktu_prestasi: l.waktu_prestasi,
            participant: l.participants ? {
              id: l.participants.id,
              nama: l.participants.nama,
              atlet_id: l.participants.atlet_id ?? null,
              tempat_lahir: l.participants.tempat_lahir ?? null,
              tanggal_lahir: l.participants.tanggal_lahir ?? null,
              tahun_lahir: l.participants.tahun_lahir ?? null,
              gender: l.participants.gender ?? null,
              team_nama: l.participants.teams?.nama ?? null,
            } : undefined,
          })),
        })
      }
    }
    heatsByCategory.set(cat.id, heatList)
  }

  const pdfBuffer = makeBukuAcaraPdf({
    event: { nama: event.nama, tanggal: event.tanggal, lokasi: event.lokasi },
    categories: (categories ?? []).map((c) => ({
      id: c.id,
      nomor_acara: c.nomor_acara,
      gaya: c.gaya,
      jenis_kelamin: c.jenis_kelamin,
      sesi: c.sesi,
      urutan: c.urutan,
    })),
    teams: teams ?? [],
    heatsByCategory,
  })

  return new NextResponse(pdfBuffer as any, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Buku Acara - ${event.nama}.pdf"`,
    },
  })
}
