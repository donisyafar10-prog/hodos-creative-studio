import EventDetail from '@/components/events/event-detail'
import { createServerClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { assignHeatsAndLanes, parseWaktuToSeconds } from '@/lib/heat-assignment'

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

  // Fetch heats and lanes for Buku Acara (FINA lane assignment)
  const heatsByCategory: Record<string, Array<{ id: string; nomor_heat: number; lanes: Array<{ id: string; nomor_lintasan: number; participant_id: string | null; waktu_prestasi: string | null; participant?: { id: string; nama: string; atlet_id: string | null; tempat_lahir: string | null; tanggal_lahir: string | null; tahun_lahir: number | null; gender: string | null; team_nama: string | null; catatan_waktu_prestasi: string | null } }> }>> = {}

  for (const cat of categories ?? []) {
    // Participants
    const { data: participants } = await supabase
      .from('participants')
      .select('id, nama, atlet_id, tempat_lahir, tanggal_lahir, tahun_lahir, gender, catatan_waktu_prestasi, teams(nama)')
      .eq('event_category_id', cat.id)
      .order('nama', { ascending: true })

    // Sort participants using parseWaktuToSeconds for accurate FINA-compliant ordering
    const sortedParticipants = (participants ?? []).map((p: any) => ({
      ...p,
      seconds: parseWaktuToSeconds(p.catatan_waktu_prestasi ?? '').seconds,
    })).sort((a: any, b: any) => a.seconds - b.seconds)

    participantsByCategory[cat.id] = sortedParticipants.map((p: any) => ({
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

    // Heats & Lanes (auto-generate / regenerate when participants > 8).
    // Heat dibentuk ulang jika belum ada heat sama sekali, atau jika heat lama
    // belum mencakup semua peserta (atlet baru yang belum di-assign ke lintasan).
    let { data: heats } = await supabase
      .from('heats')
      .select('id, nomor_heat')
      .eq('event_category_id', cat.id)
      .order('nomor_heat', { ascending: true })

    const participantsCount = sortedParticipants.length
    const hasHeats = (heats ?? []).length > 0

    // Cek berapa peserta yang sudah di-assign ke heat_lanes
    let assignedCount = 0
    if (hasHeats && heats) {
      const heatIds = heats.map((h: any) => h.id)
      const { data: existingLanes } = await supabase
        .from('heat_lanes')
        .select('participant_id')
        .in('heat_id', heatIds)
        .not('participant_id', 'is', null)
      assignedCount = (existingLanes ?? []).length
    }

    const shouldRegenerate = participantsCount > 8 && (!hasHeats || assignedCount < participantsCount)

    if (shouldRegenerate) {
      const participantsForAssignment = sortedParticipants.map((p: any) => ({
        id: p.id,
        nama: p.nama,
        waktu_prestasi: p.catatan_waktu_prestasi ?? '',
      }))

      const { totalHeats, assignments } = assignHeatsAndLanes(participantsForAssignment)

      const adminSupabase = createAdminClient()

      // Hapus heat_lanes dan heat lama jika sudah ada (regenerate)
      if (hasHeats && heats) {
        const heatIds = heats.map((h: any) => h.id)
        await adminSupabase.from('heat_lanes').delete().in('heat_id', heatIds)
        await adminSupabase.from('heats').delete().in('id', heatIds)
      }

      const { data: newHeats, error: hError } = await adminSupabase
        .from('heats')
        .insert(
          Array.from({ length: totalHeats }, (_, i) => ({
            event_category_id: cat.id,
            nomor_heat: i + 1,
          }))
        )
        .select('id, nomor_heat')

      if (!hError && newHeats) {
        const heatIdByNumber = new Map(newHeats.map((h: any) => [h.nomor_heat, h.id]))

        const laneInserts = assignments.map((a) => ({
          heat_id: heatIdByNumber.get(a.heat)!,
          nomor_lintasan: a.lane,
          participant_id: a.participantId,
          waktu_prestasi: null,
        }))

        await adminSupabase.from('heat_lanes').insert(laneInserts)

        // Refetch heats after generation
        const { data: refetchedHeats } = await adminSupabase
          .from('heats')
          .select('id, nomor_heat')
          .eq('event_category_id', cat.id)
          .order('nomor_heat', { ascending: true })

        heats = refetchedHeats ?? null
      }
    }

    const heatIds = heats?.map((h: any) => h.id) ?? []
    const heatsWithLanes: any[] = []

    if (heatIds.length > 0) {
      const adminSupabase = createAdminClient()
      const { data: lanes } = await adminSupabase
        .from('heat_lanes')
        .select('id, heat_id, nomor_lintasan, participant_id, waktu_prestasi, participants!inner(id, nama, atlet_id, tempat_lahir, tanggal_lahir, tahun_lahir, gender, catatan_waktu_prestasi, teams(nama))')
        .in('heat_id', heatIds)
        .order('nomor_lintasan', { ascending: true })

      for (const heat of heats ?? []) {
        const heatLanes = (lanes ?? []).filter((l: any) => l.heat_id === heat.id)
        heatsWithLanes.push({
          id: heat.id,
          nomor_heat: heat.nomor_heat,
          lanes: heatLanes.map((l: any) => ({
            id: l.id,
            nomor_lintasan: l.nomor_lintasan,
            participant_id: l.participant_id,
            waktu_prestasi: l.waktu_prestasi,
            participant: l.participants ? {
              id: l.participants.id,
              nama: l.participants.nama,
              atlet_id: l.participants.atlet_id ?? null,
              tempat_lahir: l.participants.tempat_lahir ?? null,
              tanggal_lahir: l.participants.tanggal_lahir ?? null,
              tahun_lahir: l.participants.tahun_lahir ?? null,
              gender: l.participants.gender ?? null,
              team_nama: l.participants.teams?.nama ?? null,
              catatan_waktu_prestasi: l.participants.catatan_waktu_prestasi ?? null,
            } : undefined,
          })),
        })
      }
    }

    heatsByCategory[cat.id] = heatsWithLanes
  }

  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <EventDetail
          event={event}
          categories={categories ?? []}
          participantsByCategory={participantsByCategory}
          heatsByCategory={heatsByCategory}
        />
      </div>
    </div>
  )
}
