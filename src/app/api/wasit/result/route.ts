import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

// Point calculation based on event quality (tingkat_kualitas 1-5)
function calculatePoints(tingkatKualitas: number, posisi: number): number {
  // Bintang 5: 1st=25, 2nd=22, 3rd=20, 4th=18, 5th=16, 6th=14, 7th=12, 8th=10, 9th=8, 10th=6
  // Decreasing by 2 each position
  // Lower stars: multiply by ratio (tingkat_kualitas / 5)
  const basePoints = [25, 22, 20, 18, 16, 14, 12, 10, 8, 6]
  if (posisi < 1 || posisi > 10) return 0
  const basePoint = basePoints[posisi - 1]
  return Math.round(basePoint * (tingkatKualitas / 5))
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

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !['super_admin', 'admin', 'wasit'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { laneId, waktu_prestasi } = body

  if (!laneId || waktu_prestasi === undefined) {
    return NextResponse.json({ error: 'Lane ID dan waktu wajib diisi' }, { status: 400 })
  }

  // Get lane info to find participant and event
  const { data: lane, error: laneError } = await supabase
    .from('heat_lanes')
    .select('id, heat_id, participant_id, heats!inner(event_category_id, event_categories!inner(event_id, tingkat_kualitas))')
    .eq('id', laneId)
    .single()

  if (laneError || !lane) {
    return NextResponse.json({ error: 'Lane tidak ditemukan' }, { status: 404 })
  }

  const { error } = await supabase
    .from('heat_lanes')
    .update({ waktu_prestasi })
    .eq('id', laneId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // If participant exists and has waktu_prestasi, calculate ranking point
  if (lane.participant_id && waktu_prestasi) {
    // Get all lanes in the same heat to determine posisi
    const { data: allLanes } = await supabase
      .from('heat_lanes')
      .select('id, participant_id, waktu_prestasi')
      .eq('heat_id', lane.heat_id)
      .not('waktu_prestasi', 'is', null)

    if (allLanes && allLanes.length > 0) {
      // Sort by waktu_prestasi (ascending = fastest first)
      const sorted = [...allLanes].sort((a, b) => {
        const ta = a.waktu_prestasi ? new Date(`1970-01-01T00:${a.waktu_prestasi}`).getTime() : Infinity
        const tb = b.waktu_prestasi ? new Date(`1970-01-01T00:${b.waktu_prestasi}`).getTime() : Infinity
        return ta - tb
      })

      const posisi = sorted.findIndex(l => l.id === laneId) + 1

      if (posisi > 0) {
        // Get event quality and category
        const heatLanes = lane.heats as any
        const eventCategory = heatLanes?.event_categories as any
        const tingkatKualitas = eventCategory?.tingkat_kualitas ?? 1
        const eventId = eventCategory?.event_id
        const kategoriId = heatLanes?.event_category_id

        const point = calculatePoints(tingkatKualitas, posisi)

        if (point > 0 && eventId && kategoriId) {
          // Upsert ranking point
          const { error: pointError } = await supabase
            .from('athlete_ranking_points')
            .upsert({
              athlete_id: lane.participant_id,
              event_id: eventId,
              kategori_id: kategoriId,
              posisi,
              point,
            }, {
              onConflict: 'athlete_id,event_id,kategori_id',
              ignoreDuplicates: false,
            })

          if (pointError) {
            console.error('Error saving ranking point:', pointError)
          }
        }
      }
    }
  }

  return NextResponse.json({ success: true })
}