import HeatAssignmentPage from '@/components/admin/heat-assignment'
import { createServerClient } from '@/lib/supabase/server'

export default async function AdminHeatsPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { categoryId: string }
}) {
  const supabase = createServerClient()
  const categoryId = searchParams.categoryId

  if (!categoryId) {
    return <div className="text-center py-12">Pilih kategori untuk atur heat</div>
  }

  const { data: category } = await supabase
    .from('event_categories')
    .select('*, events(nama)')
    .eq('id', categoryId)
    .single()

  if (!category) {
    return <div className="text-center py-12">Kategori tidak ditemukan</div>
  }

  const { data: participants } = await supabase
    .from('participants')
    .select('*')
    .eq('event_category_id', categoryId)

  const { data: heats } = await supabase
    .from('heats')
    .select('*, heat_lanes(*, participants(*))')
    .eq('event_category_id', categoryId)
    .order('nomor_heat', { ascending: true })

  return (
    <HeatAssignmentPage
      category={category}
      participants={participants ?? []}
      heats={heats ?? []}
    />
  )
}