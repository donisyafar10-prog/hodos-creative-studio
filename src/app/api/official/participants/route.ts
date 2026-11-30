import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const ALLOWED_ROLES = ['super_admin', 'admin', 'official']

async function getAuthorizedProfile(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, nama')
    .eq('id', user.id)
    .single()

  if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { profile }
}

export async function GET() {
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

  let query = supabase
    .from('participants')
    .select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, gender, team_id, teams(nama)')
    .order('nama', { ascending: true })

  // Filter by team for non-super_admin
  // Panel official: team global (event_id IS NULL)
  // super_admin: bisa lihat semua atlet tanpa filter
  if (auth.profile.role !== 'super_admin') {
    const { data: userTeams } = await supabase
      .from('teams')
      .select('id')
      .eq('nama', auth.profile.nama)
      .is('event_id', null)
    if (userTeams && userTeams.length > 0) {
      const teamIds = userTeams.map((t: any) => t.id)
      query = query.in('team_id', teamIds)
    } else {
      return NextResponse.json([])
    }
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
    gender: p.gender ?? null,
    team_nama: p?.teams?.nama ?? null,
    team_id: p?.team_id ?? null,
  }))

  return NextResponse.json(result)
}