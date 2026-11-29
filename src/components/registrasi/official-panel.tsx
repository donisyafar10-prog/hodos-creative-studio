'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Event {
  id: string
  nama: string
  tanggal: string | null
}

interface Participant {
  id: string
  nama: string
  atlet_id: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  gender: string | null
  team_nama: string | null
  event_category_id: string | null
}

interface Category {
  id: string
  nomor_acara: string
  gaya: string
  jenis_kelamin: string
  sesi: string
}

export default function OfficialPanel({ events, userName }: { events: Event[]; userName: string }) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)

  // Form daftarkan atlet
  const [formError, setFormError] = useState<string | null>(null)
  const [formLoading, setFormLoading] = useState(false)
  const [nama, setNama] = useState('')
  const [tempatLahir, setTempatLahir] = useState('')
  const [tanggalLahir, setTanggalLahir] = useState('')
  const [gender, setGender] = useState('')

  const event = events.find((e) => e.id === selectedEventId)

  const loadData = async () => {
    if (!selectedEventId) return
    setLoading(true)
    try {
      const [participantsRes, categoriesRes] = await Promise.all([
        fetch(`/api/registrasi/participants?event_id=${selectedEventId}`),
        fetch(`/api/registrasi/categories?event_id=${selectedEventId}`),
      ])
      const participantsJson = await participantsRes.json()
      const categoriesJson = await categoriesRes.json()
      setParticipants(Array.isArray(participantsJson) ? participantsJson : [])
      setCategories(Array.isArray(categoriesJson) ? categoriesJson : [])
    } catch {
      // silently ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [selectedEventId])

  const handleAddAthlete = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    setFormLoading(true)

    if (!nama || !tempatLahir || !tanggalLahir || !gender) {
      setFormError('Semua field wajib diisi.')
      setFormLoading(false)
      return
    }

    try {
      const res = await fetch('/api/registrasi/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama,
          tim: userName,
          tempat_lahir: tempatLahir,
          tanggal_lahir: tanggalLahir,
          gender,
          event_id: selectedEventId,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        setFormError(err.error ?? 'Gagal mendaftarkan atlet')
        setFormLoading(false)
        return
      }

      setNama('')
      setTempatLahir('')
      setTanggalLahir('')
      setGender('')
      await loadData()
    } catch {
      setFormError('Terjadi kesalahan saat mendaftarkan atlet.')
    } finally {
      setFormLoading(false)
    }
  }

  if (!events.length) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Belum ada event yang aktif</h1>
          <p className="text-muted-foreground">Silakan tunggu hingga ada event yang dipublikasikan.</p>
        </div>
      </div>
    )
  }

  if (!selectedEventId) {
    return (
      <div className="min-h-screen bg-background text-foreground py-12 px-4">
        <div className="max-w-2xl mx-auto">
          <h1 className="font-anton text-4xl mb-8 uppercase text-center">Pilih Event</h1>
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                onClick={() => setSelectedEventId(event.id)}
                className="block border border-border rounded-lg p-6 hover:bg-muted/50 transition-colors text-left cursor-pointer"
              >
                <h2 className="font-anton text-xl mb-1 uppercase">{event.nama}</h2>
                <p className="text-sm text-muted-foreground">
                  {event.tanggal ? new Date(event.tanggal).toLocaleDateString('id-ID') : '-'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground py-6 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Link href="/registrasi" className="text-sm underline underline-offset-4">
              ← Kembali ke pilihan event
            </Link>
            <h1 className="font-anton text-3xl mb-1 uppercase">{event?.nama}</h1>
            <p className="text-sm text-muted-foreground">
              Profil Tim: <span className="font-bold">{userName}</span>
            </p>
          </div>
          <Button onClick={() => setSelectedEventId(null)} variant="outline">
            Pilih Event Lain
          </Button>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Profil Tim */}
          <div className="border border-border rounded-lg p-6">
            <h2 className="font-anton text-2xl mb-6 uppercase">Profil Tim</h2>
            <div className="space-y-3">
              <div>
                <Label>Nama Tim</Label>
                <p className="font-medium">{userName}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Profil tim ini terhubung dengan akun Official/Tim Anda. Data atlet yang didaftarkan akan masuk ke database tim ini.
              </p>
            </div>
          </div>

          {/* Daftarkan Atlit */}
          <div className="border border-border rounded-lg p-6">
            <h2 className="font-anton text-2xl mb-6 uppercase">Daftarkan Atlit</h2>
            {formError && (
              <div className="mb-4 p-3 rounded bg-destructive/10 text-destructive text-sm border border-destructive/20">
                {formError}
              </div>
            )}
            <form onSubmit={handleAddAthlete} className="space-y-4">
              <div>
                <Label htmlFor="nama">Nama Atlet</Label>
                <Input id="nama" value={nama} onChange={(e) => setNama(e.target.value)} required placeholder="Contoh: Ahmad Fikri" />
              </div>
              <div>
                <Label htmlFor="tempat_lahir">Tempat Lahir</Label>
                <Input id="tempat_lahir" value={tempatLahir} onChange={(e) => setTempatLahir(e.target.value)} required placeholder="Contoh: Kendari" />
              </div>
              <div>
                <Label htmlFor="tanggal_lahir">Tanggal Lahir</Label>
                <Input id="tanggal_lahir" type="date" value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="gender">Jenis Kelamin</Label>
                <select
                  id="gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Pilih...</option>
                  <option value="putra">Putra</option>
                  <option value="putri">Putri</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={formLoading}
                className="w-full px-4 py-2 bg-helix-bg text-helix-fg rounded hover:bg-helix-bg/90 disabled:opacity-50 text-sm font-bold tracking-[0.02em] uppercase"
              >
                {formLoading ? 'Mendaftarkan...' : 'Daftarkan Atlit'}
              </button>
            </form>
          </div>
        </div>

        {/* Daftar atlet */}
        <div className="mt-8">
          <h2 className="font-anton text-2xl mb-4 uppercase">Daftar Atlit Terdaftar</h2>
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3 border border-border text-xs uppercase">ID</th>
                  <th className="p-3 border border-border text-xs uppercase">Nama</th>
                  <th className="p-3 border border-border text-xs uppercase">Tempat Lahir</th>
                  <th className="p-3 border border-border text-xs uppercase">Tanggal Lahir</th>
                  <th className="p-3 border border-border text-xs uppercase">Gender</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {participants.length === 0 ? (
                  <tr>
                    <td className="p-4 text-center text-muted-foreground italic" colSpan={5}>
                      Belum ada atlet terdaftar.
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
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}