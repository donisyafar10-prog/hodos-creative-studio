import RegistrasiPage from '@/components/registrasi/registrasi-page'
import { createServerClient } from '@/lib/supabase/server'
import { requireRole } from '@/lib/auth'
import { cookies } from 'next/headers'

export default async function RegistrasiPageWrapper() {
  await requireRole(['super_admin', 'admin', 'official'])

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

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama')
    .eq('id', user?.id)
    .single()

  const { data: events } = await supabase
    .from('events')
    .select('*')
    .in('status', ['published', 'ongoing'])
    .order('tanggal', { ascending: true })

  return <RegistrasiPage events={events ?? []} userName={profile?.nama ?? 'Tim'} />
}