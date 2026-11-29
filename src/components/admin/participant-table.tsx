'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
// native select used instead of shadcn select (not installed)

interface Participant {
  id: string
  nama: string
  atlet_id: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  tahun_lahir: number | null
  gender: string | null
  team_nama: string | null
  team_event_id: string | null
  kategori: {
    id: string
    nomor_acara: string
    gaya: string
    jenis_kelamin: string
    sesi: string
  } | null
}

interface Event {
  id: string
  nama: string
}

interface Category {
  id: string
  nomor_acara: string
  gaya: string
  jenis_kelamin: string
  sesi: string
}

export default function ParticipantTable() {
  const [participants, setParticipants] = useState<Participant[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(50)
  const [totalPages, setTotalPages] = useState(1)

  // Filters
  const [search, setSearch] = useState('')
  const [selectedEventId, setSelectedEventId] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState('')

  const loadData = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
      })
      if (selectedEventId) params.set('event_id', selectedEventId)
      if (selectedCategoryId) params.set('category_id', selectedCategoryId)
      if (search) params.set('search', search)

      const res = await fetch(`/api/admin/participants?${params.toString()}`)
      if (res.ok) {
        const json = await res.json()
        setParticipants(json.data)
        setTotal(json.total)
        setTotalPages(json.totalPages)
      }
    } catch {
      // silently ignore
    } finally {
      setLoading(false)
    }
  }

  const loadEvents = async () => {
    try {
      const res = await fetch('/api/admin/events')
      if (res.ok) {
        const json = await res.json()
        setEvents(json)
      }
    } catch {}
  }

  const loadCategories = async () => {
    if (!selectedEventId) {
      setCategories([])
      return
    }
    try {
      const res = await fetch(`/api/admin/events/${selectedEventId}/categories`)
      if (res.ok) {
        const json = await res.json()
        setCategories(json)
      }
    } catch {}
  }

  useEffect(() => {
    loadEvents()
  }, [])

  useEffect(() => {
    loadCategories()
  }, [selectedEventId])

  useEffect(() => {
    loadData()
  }, [page, selectedEventId, selectedCategoryId, search])

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPage(1)
    loadData()
  }

  const handleEventChange = (value: string) => {
    setSelectedEventId(value)
    setSelectedCategoryId('')
    setPage(1)
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="border border-border rounded-lg p-4">
        <form onSubmit={handleSearch} className="grid gap-4 md:grid-cols-4">
          <div>
            <Label htmlFor="search">Cari Nama Atlet</Label>
            <Input
              id="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ketik nama..."
            />
          </div>
          <div>
            <Label htmlFor="event_id">Event</Label>
            <select
              id="event_id"
              value={selectedEventId}
              onChange={(e) => handleEventChange(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Semua event</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>{e.nama}</option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="category_id">Kategori</Label>
            <select
              id="category_id"
              value={selectedCategoryId}
              onChange={(e) => { setSelectedCategoryId(e.target.value); setPage(1); }}
              disabled={!selectedEventId}
              className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
            >
              <option value="">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  Acara {c.nomor_acara} — {c.gaya} {c.jenis_kelamin}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? 'Memuat...' : 'Filter'}
            </Button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="p-3 border border-border text-xs uppercase">ID</th>
                <th className="p-3 border border-border text-xs uppercase">Nama</th>
                <th className="p-3 border border-border text-xs uppercase">Tempat Lahir</th>
                <th className="p-3 border border-border text-xs uppercase">Tanggal Lahir</th>
                <th className="p-3 border border-border text-xs uppercase">Gender</th>
                <th className="p-3 border border-border text-xs uppercase">Tim</th>
                <th className="p-3 border border-border text-xs uppercase">Event</th>
                <th className="p-3 border border-border text-xs uppercase">Kategori</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {participants.length === 0 ? (
                <tr>
                  <td className="p-4 text-center text-muted-foreground italic" colSpan={8}>
                    Tidak ada data peserta.
                  </td>
                </tr>
              ) : (
                participants.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                    <td className="p-3 border border-border font-mono text-xs">{p.atlet_id ?? '-'}</td>
                    <td className="p-3 border border-border font-medium">{p.nama}</td>
                    <td className="p-3 border border-border text-muted-foreground">{p.tempat_lahir ?? '-'}</td>
                    <td className="p-3 border border-border text-muted-foreground">
                      {p.tanggal_lahir ? new Date(p.tanggal_lahir).toLocaleDateString('id-ID') : '-'}
                    </td>
                    <td className="p-3 border border-border text-muted-foreground capitalize">{p.gender ?? '-'}</td>
                    <td className="p-3 border border-border text-muted-foreground">{p.team_nama ?? '-'}</td>
                    <td className="p-3 border border-border text-muted-foreground">{p.team_event_id ? 'Event' : '-'}</td>
                    <td className="p-3 border border-border text-sm">
                      {p.kategori ? `Acara ${p.kategori.nomor_acara} — ${p.kategori.gaya}` : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between p-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Total: {total} peserta | Halaman {page} dari {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1 || loading}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages || loading}
              >
                Selanjutnya
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}