import { createServerClient } from '@/lib/supabase/server'
import { cookies } from 'next/headers'

export async function generateAtletId(): Promise<string> {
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

  for (let attempt = 0; attempt < 10; attempt++) {
    const num = String(Math.floor(Math.random() * 90000) + 10000).padStart(5, '0')
    const id = `HDS-${num}`
    const { data } = await supabase
      .from('participants')
      .select('id')
      .eq('atlet_id', id)
      .single()
    if (!data) return id
  }
  throw new Error('Gagal generate ID unik setelah 10 percobaan')
}