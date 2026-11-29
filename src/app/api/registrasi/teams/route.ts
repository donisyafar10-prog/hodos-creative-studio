import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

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
    .select('role, nama')
    .eq('id', user.id)
    .single()

  if (!profile || !['super_admin', 'admin', 'official'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const body = await req.json()
  const { nama, asal, event_id } = body

  // Tentukan nama tim: super_admin pakai dari body, official/admin pakai nama profil
  let timNama = profile.nama
  if (profile.role === 'super_admin') {
    if (!nama) {
      return NextResponse.json({ error: 'Nama tim wajib diisi' }, { status: 400 })
    }
    timNama = nama
  }

  if (!event_id) {
    return NextResponse.json({ error: 'Event wajib diisi' }, { status: 400 })
  }

  // Cek apakah tim sudah ada untuk event ini
  const { data: existingTeam } = await supabase
    .from('teams')
    .select('id')
    .eq('nama', timNama)
    .eq('event_id', event_id)
    .single()

  if (existingTeam) {
    return NextResponse.json({ error: 'Tim sudah terdaftar untuk event ini' }, { status: 400 })
  }

  const { data: team, error } = await supabase
    .from('teams')
    .insert({
      nama: timNama,
      asal,
      event_id,
    })
    .select()
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(team)
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const eventId = searchParams.get('event_id')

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

  let query = supabase.from('teams').select('*')
  if (eventId) query = query.eq('event_id', eventId)

  const { data: teams } = await query.order('nama', { ascending: true })
  return NextResponse.json(teams ?? [])
}