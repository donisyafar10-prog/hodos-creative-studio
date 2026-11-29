import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

// FINA lane order: waktu tercepat di lintasan 4,5,3,6,2,7,1,8
const FINA_LANES = [4, 5, 3, 6, 2, 7, 1, 8]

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
    .order('catatan_waktu_prestasi', { ascending: true }) // terlama → tercepat

  if (!participants || participants.length === 0) {
    return NextResponse.json({ error: 'Tidak ada peserta untuk kategori ini' }, { status: 400 })
  }

  // Urutkan: terlama → tercepat (ascending). Seri terakhir = tercepat.
  const sorted = [...participants].sort((a, b) => {
    const ta = a.catatan_waktu_prestasi ?? '99:99:99'
    const tb = b.catatan_waktu_prestasi ?? '99:99:99'
    return ta.localeCompare(tb)
  })

  // Bagi ke seri (8 per seri). Seri pertama = terlama, seri terakhir = tercepat.
  const heats: any[] = []
  const HEAT_SIZE = 8
  let heatNumber = 1
  for (let i = 0; i < sorted.length; i += HEAT_SIZE) {
    const chunk = sorted.slice(i, i + HEAT_SIZE)
    // Dalam satu seri, urutkan tercepat → terlama untuk mapping FINA
    const withinHeatSorted = [...chunk].sort((a, b) => {
      const ta = a.catatan_waktu_prestasi ?? '99:99:99'
      const tb = b.catatan_waktu_prestasi ?? '99:99:99'
      return tb.localeCompare(ta) // tercepat dulu
    })

    // Buat heat
    const { data: heat, error: heatError } = await supabase
      .from('heats')
      .insert({ event_category_id: categoryId, nomor_heat: heatNumber })
      .select('id')
      .single()

    if (heatError || !heat) {
      return NextResponse.json({ error: heatError?.message ?? 'Gagal buat heat' }, { status: 500 })
    }

    // Assign lintasan pakai FINA
    const lanes = withinHeatSorted.map((p, idx) => ({
      heat_id: heat.id,
      nomor_lintasan: FINA_LANES[idx] ?? (idx + 1),
      participant_id: p.id,
      waktu_prestasi: p.catatan_waktu_prestasi ?? null,
    }))

    const { error: laneError } = await supabase.from('heat_lanes').insert(lanes)
    if (laneError) {
      return NextResponse.json({ error: laneError.message }, { status: 500 })
    }

    heats.push({ heatNumber, count: chunk.length })
    heatNumber++
  }

  return NextResponse.json({ success: true, heats })
}