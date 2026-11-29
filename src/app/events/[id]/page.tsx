import EventDetail from '@/components/events/event-detail'
import { createServerClient } from '@/lib/supabase/server'

export default async function EventDetailPage({
  params,
}: {
  params: { id: string }
}) {
  const supabase = createServerClient()

  const { data: event } = await supabase
    .from('events')
    .select('*')
    .eq('id', params.id)
    .single()

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Event tidak ditemukan</h1>
          <p className="text-muted-foreground">Silakan kembali ke daftar event.</p>
        </div>
      </div>
    )
  }

  const { data: categories } = await supabase
    .from('event_categories')
    .select('*')
    .eq('event_id', params.id)
    .order('urutan', { ascending: true })

  // Fetch participants with catatan_waktu_prestasi for Buku Acara
  const participantsByCategory: Record<string, Array<{ id: string; nama: string; atlet_id: string | null; tempat_lahir: string | null; tanggal_lahir: string | null; tahun_lahir: number | null; gender: string | null; team_nama: string | null; catatan_waktu_prestasi: string | null }>> = {}
  for (const cat of categories ?? []) {
    const { data: participants } = await supabase
      .from('participants')
      .select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, tahun_lahir, gender, catatan_waktu_prestasi, teams(nama)')
      .eq('event_category_id', cat.id)
      .order('nama', { ascending: true })

    participantsByCategory[cat.id] = (participants ?? []).map((p: any) => ({
      id: p.id,
      nama: p.nama,
      atlet_id: p.atlet_id ?? null,
      tempat_lahir: p.tempat_lahir ?? null,
      tanggal_lahir: p.tanggal_lahir ?? null,
      tahun_lahir: p.tahun_lahir ?? null,
      gender: p.gender ?? null,
      team_nama: p?.teams?.nama ?? null,
      catatan_waktu_prestasi: p.catatan_waktu_prestasi ?? null,
    }))
  }

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <EventDetail
          event={event}
          categories={categories ?? []}
          participantsByCategory={participantsByCategory}
        />
      </div>
    </div>
  )
}
