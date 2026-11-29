import { createServerClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

const ALLOWED_ROLES = ['super_admin', 'admin']

async function getAuthorizedProfile(supabase: any) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !ALLOWED_ROLES.includes(profile.role)) {
    return { error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  }

  return { profile }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const eventId = searchParams.get('event_id')
  const categoryId = searchParams.get('category_id')
  const search = searchParams.get('search')
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '50')
  const offset = (page - 1) * limit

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
    .select(`
      id,
      nama,
      atlet_id,
      tempat_lahir,
      tanggal_lahir,
      tahun_lahir,
      gender,
      event_category_id,
      team_id,
      teams!inner(id, nama, event_id),
      event_categories!inner(id, nomor_acara, gaya, jenis_kelamin, sesi, event_id)
    `, { count: 'exact' })
    .order('nama', { ascending: true })

  // Filter by event (via teams or categories)
  if (eventId) {
    query = query.or(`teams.event_id.eq.${eventId},event_categories.event_id.eq.${eventId}`)
  }

  if (categoryId) {
    query = query.eq('event_category_id', categoryId)
  }

  if (search) {
    query = query.ilike('nama', `%${search}%`)
  }

  query = query.range(offset, offset + limit - 1)

  const { data: participants, error, count } = await query

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const result = (participants ?? []).map((p: any) => ({
    id: p.id,
    nama: p.nama,
    atlet_id: p.atlet_id ?? null,
    tempat_lahir: p.tempat_lahir ?? null,
    tanggal_lahir: p.tanggal_lahir ?? null,
    tahun_lahir: p.tahun_lahir ?? null,
    gender: p.gender ?? null,
    team_nama: p?.teams?.nama ?? null,
    team_event_id: p?.teams?.event_id ?? null,
    kategori: p?.event_categories ? {
      id: p.event_categories.id,
      nomor_acara: p.event_categories.nomor_acara,
      gaya: p.event_categories.gaya,
      jenis_kelamin: p.event_categories.jenis_kelamin,
      sesi: p.event_categories.sesi,
    } : null,
  }))

  return NextResponse.json({
    data: result,
    total: count ?? 0,
    page,
    limit,
    totalPages: Math.ceil((count ?? 0) / limit),
  })
}