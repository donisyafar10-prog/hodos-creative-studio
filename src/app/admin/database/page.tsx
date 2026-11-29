import ParticipantTable from '@/components/admin/participant-table'

export default function AdminDatabasePage() {
  return (
    <div className="space-y-8">
      <h1 className="font-anton text-4xl uppercase">Database Peserta</h1>
      <p className="text-muted-foreground">
        Kelola dan lihat seluruh data peserta yang terdaftar di sistem.
      </p>
      <ParticipantTable />
    </div>
  )
}