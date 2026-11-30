import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { assignHeatsAndLanes, parseWaktuToSeconds } from '@/lib/heat-assignment'

export async function POST(req: Request) {
  const cookieStore = cookies()
  const supabase = createServerClient({
    cookies: {
      get(name: string) { return cookieStore.get(name)?.value },
      set(name: string, value: string, options: any) { try { cookieStore.set({ name, value, ...options }) } catch {} },
      remove(name: string, options: any) { try { cookieStore.set({ name, value: '', ...options }) } catch {} },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'admin'].includes(profile.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { categoryId } = await req.json()
  if (!categoryId) return NextResponse.json({ error: 'categoryId wajib diisi' }, { status: 400 })

  // Hapus heats & lanes lama untuk kategori ini (regenerate)
  const { data: oldHeats } = await supabase.from('heats').select('id').eq('event_category_id', categoryId)
  if (oldHeats && oldHeats.length > 0) {
    const heatIds = oldHeats.map((h: any) => h.id)
    await supabase.from('heat_lanes').delete().in('heat_id', heatIds)
    await supabase.from('heats').delete().eq('event_category_id', categoryId)
  }

  // Ambil semua peserta di kategori ini (dengan catatan waktu prestasi)
  const { data: participants } = await supabase
    .from('participants')
    .select('id, nama, catatan_waktu_prestasi')
    .eq('event_category_id', categoryId)

  if (!participants || participants.length === 0) {
    return NextResponse.json({ error: 'Tidak ada peserta untuk kategori ini' }, { status: 400 })
  }

  // Sort participants using parseWaktuToSeconds for accurate FINA-compliant ordering
  const sortedParticipants = participants
    .map(p => ({
      id: p.id,
      nama: p.nama,
      waktu_prestasi: p.catatan_waktu_prestasi ?? '',
      seconds: parseWaktuToSeconds(p.catatan_waktu_prestasi ?? '').seconds,
    }))
    .sort((a, b) => a.seconds - b.seconds)

  // Gunakan algoritma FINA terpusat dari lib (sama dengan /assign)
  const { totalHeats, assignments } = assignHeatsAndLanes(sortedParticipants)

  const { data: newHeats, error: hError } = await supabase
    .from('heats')
    .insert(
      Array.from({ length: totalHeats }, (_, i) => ({
        event_category_id: categoryId,
        nomor_heat: i + 1,
      }))
    )
    .select('id, nomor_heat')

  if (hError) {
    return NextResponse.json({ error: hError.message }, { status: 500 })
  }

  const heatIdByNumber = new Map(newHeats!.map((h) => [h.nomor_heat, h.id]))

  const laneInserts = assignments.map((a) => ({
    heat_id: heatIdByNumber.get(a.heat)!,
    nomor_lintasan: a.lane,
    participant_id: a.participantId,
    waktu_prestasi: null,
  }))

  const { error: lError } = await supabase.from('heat_lanes').insert(laneInserts)

  if (lError) {
    return NextResponse.json({ error: lError.message }, { status: 500 })
  }

  return NextResponse.json({ success: true, totalHeats, assignments })
}
