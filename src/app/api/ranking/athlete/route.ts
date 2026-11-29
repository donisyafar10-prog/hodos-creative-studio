import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(req: Request) {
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

  const { searchParams } = new URL(req.url)
  const cabang = searchParams.get('cabang')
  const kualitas = searchParams.get('kualitas')

  // Fetch ranking points with related data
  let query = supabase
    .from('athlete_ranking_points')
    .select('*, events(cabang_olahraga, tingkat_kualitas, nama), participants!inner(nama, teams!inner(nama))')

  const { data: points, error } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Group by athlete and calculate totals
  const athleteMap = new Map<string, {
    nama: string
    team_nama: string
    total_point: number
    emas: number
    perak: number
    perunggu: number
  }>()

  for (const p of points ?? []) {
    const participant = p.participants as any
    const event = p.events as any
    if (!participant) continue

    // Apply filters
    if (cabang && event?.cabang_olahraga !== cabang) continue
    if (kualitas && event?.tingkat_kualitas !== parseInt(kualitas, 10)) continue

    const key = p.athlete_id
    const existing = athleteMap.get(key) ?? {
      nama: participant.nama,
      team_nama: participant.teams?.nama ?? '-',
      total_point: 0,
      emas: 0,
      perak: 0,
      perunggu: 0,
    }

    existing.total_point += Number(p.point) || 0

    // Count medals based on posisi
    if (p.posisi === 1) existing.emas += 1
    else if (p.posisi === 2) existing.perak += 1
    else if (p.posisi === 3) existing.perunggu += 1

    athleteMap.set(key, existing)
  }

  // Convert to array and sort by total_point desc
  const rankings = Array.from(athleteMap.values())
    .map((r, idx) => ({
      rank: idx + 1,
      ...r,
      total_medal: r.emas + r.perak + r.perunggu,
    }))
    .sort((a, b) => b.total_point - a.total_point)
    .map((r, idx) => ({ ...r, rank: idx + 1 }))

  return NextResponse.json({ rankings })
}