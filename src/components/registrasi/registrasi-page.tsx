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

interface Team {
  id: string
  nama: string
  asal: string | null
}

interface Participant {
  id: string
  nama: string
  atlet_id: string | null
  team_nama: string | null
  team_id: string | null
  tahun_lahir: number | null
  gender: string | null
  event_category_id: string | null
  catatan_waktu_prestasi: string | null
}

interface Athlete {
  id: string
  nama: string
  atlet_id: string | null
  team_nama: string | null
  team_id: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  gender: string | null
}

interface Category {
  id: string
  nomor_acara: string
  gaya: string
  jenis_kelamin: string
  sesi: string
}

export default function RegistrasiPage({ events, userName }: { events: Event[]; userName: string }) {
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [participants, setParticipants] = useState<Participant[]>([])
  const [athletes, setAthletes] = useState<Athlete[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedAthleteId, setSelectedAthleteId] = useState('')
  const [userRole, setUserRole] = useState<string | null>(null)
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>('')

  // Form individu
  const [formError, setFormError] = useState<string | null>(null)
  const [formLoading, setFormLoading] = useState(false)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([])
  const [catatanWaktu, setCatatanWaktu] = useState<Record<string, string>>({})

  // Form estafet
  const [estafetError, setEstafetError] = useState<string | null>(null)
  const [estafetLoading, setEstafetLoading] = useState(false)
  const [estafetTeam, setEstafetTeam] = useState('')
  const [estafetAthletes, setEstafetAthletes] = useState<string[]>(['', '', '', ''])
  const [estafetCategory, setEstafetCategory] = useState('')

  const event = events.find((e) => e.id === selectedEventId)

  const loadRole = async () => {
    try {
      const res = await fetch('/api/auth/role', { cache: 'no-store' })
      const json = await res.json()
      setUserRole(json.role ?? null)
    } catch {}
  }

  const loadData = async () => {
    if (!selectedEventId) return
    setLoading(true)
    try {
      const [teamsRes, participantsRes, categoriesRes, athletesRes] = await Promise.all([
        fetch(`/api/registrasi/teams?event_id=${selectedEventId}`),
        fetch(`/api/registrasi/participants?event_id=${selectedEventId}`),
        fetch(`/api/registrasi/categories?event_id=${selectedEventId}`),
        fetch(`/api/official/participants`),
      ])
      const teamsJson = await teamsRes.json()
      const participantsJson = await participantsRes.json()
      const categoriesJson = await categoriesRes.json()
      const athletesJson = await athletesRes.json()
      setTeams(Array.isArray(teamsJson) ? teamsJson : [])
      setParticipants(Array.isArray(participantsJson) ? participantsJson : [])
      setCategories(Array.isArray(categoriesJson) ? categoriesJson : [])
      setAthletes(Array.isArray(athletesJson) ? athletesJson : [])
    } catch {
      // silently ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRole()
  }, [])

  useEffect(() => {
    loadData()
  }, [selectedEventId])

  const handleCategoryToggle = (catId: string) => {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((c) => c !== catId) : [...prev, catId]
    )
  }

  const handleAddIndividual = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    setFormLoading(true)

    if (!selectedAthleteId || selectedCategories.length === 0) {
      setFormError('Pilih atlet dan minimal 1 nomor acara wajib diisi.')
      setFormLoading(false)
      return
    }

    const athlete = athletes.find((a) => (a.atlet_id || a.id) === selectedAthleteId)
    if (!athlete) {
      setFormError('Atlet tidak ditemukan.')
      setFormLoading(false)
      return
    }

    try {
      // Daftarkan atlet untuk setiap kategori yang dicentang
      for (const catId of selectedCategories) {
        const waktu = catatanWaktu[catId] ? catatanWaktu[catId].replace(/,/g, ':') : null
        const res = await fetch('/api/registrasi/participants', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nama: athlete.nama,
            tim: athlete.team_nama ?? userName,
            event_id: selectedEventId,
            kategori_id: catId,
            team_id: athlete.team_id,
            atlet_id: athlete.atlet_id || athlete.id,
            tempat_lahir: athlete.tempat_lahir,
            tanggal_lahir: athlete.tanggal_lahir,
            gender: athlete.gender,
            catatan_waktu_prestasi: waktu,
          }),
        })
        if (!res.ok) {
          const err = await res.json()
          setFormError(err.error ?? 'Gagal mendaftarkan atlet')
          setFormLoading(false)
          return
        }
      }

      setSelectedAthleteId('')
      setSelectedCategories([])
      await loadData()
    } catch {
      setFormError('Terjadi kesalahan saat mendaftarkan atlet.')
    } finally {
      setFormLoading(false)
    }
  }

  const handleAddEstafet = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setEstafetError(null)
    setEstafetLoading(true)

    if (!estafetTeam || !estafetCategory || estafetAthletes.some((a) => !a)) {
      setEstafetError('Tim, kategori, dan semua 4 atlet wajib diisi.')
      setEstafetLoading(false)
      return
    }

    try {
      const res = await fetch('/api/registrasi/estafet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: selectedEventId,
          kategori_id: estafetCategory,
          team_name: estafetTeam,
          athlete_ids: estafetAthletes,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        setEstafetError(err.error ?? 'Gagal mendaftarkan tim estafet')
        setEstafetLoading(false)
        return
      }

      setEstafetTeam('')
      setEstafetAthletes(['', '', '', ''])
      setEstafetCategory('')
      await loadData()
    } catch {
      setEstafetError('Terjadi kesalahan saat mendaftarkan tim estafet.')
    } finally {
      setEstafetLoading(false)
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

  // Atlet yang sudah terdaftar oleh tim ini di database tim (untuk dropdown estafet)
  // Gunakan athletes dari /api/official/participants yang berisi semua atlet tim ini
  const myAthletes = athletes.filter((a) => a.team_nama === userName)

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
              Pendaftaran Atlet — Tim: <span className="font-bold">{userName}</span>
            </p>
          </div>
          <Button onClick={() => setSelectedEventId(null)} variant="outline">
            Pilih Event Lain
          </Button>
        </div>

        {/* Form Daftarkan Atlit Individu */}
        <div className="border border-border rounded-lg p-6 mb-8">
          <h2 className="font-anton text-2xl mb-6 uppercase">Daftarkan Atlit Individu</h2>
          {formError && (
            <div className="mb-4 p-3 rounded bg-destructive/10 text-destructive text-sm border border-destructive/20">
              {formError}
            </div>
          )}
          <form onSubmit={handleAddIndividual} className="space-y-4">
            {userRole === 'super_admin' && (
              <div>
                <Label htmlFor="team_filter">Pilih Tim</Label>
                <select
                  id="team_filter"
                  value={selectedTeamFilter}
                  onChange={(e) => setSelectedTeamFilter(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Semua tim...</option>
                  {Array.from(new Set(athletes.map((a) => a.team_nama).filter(Boolean))).map((teamName) => (
                    <option key={teamName} value={teamName!}>
                      {teamName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <Label htmlFor="atlet">Nama Atlet</Label>
              <select
                id="atlet"
                value={selectedAthleteId}
                onChange={(e) => setSelectedAthleteId(e.target.value)}
                required
                className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Pilih atlet...</option>
                {(selectedTeamFilter
                  ? athletes.filter((a) => a.team_nama === selectedTeamFilter)
                  : athletes
                ).map((a) => (
                  <option key={a.atlet_id || a.id} value={a.atlet_id || a.id}>
                    {a.nama} {a.atlet_id ? `(${a.atlet_id})` : ''} — {a.team_nama ?? '-'}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <Label>Nomor Acara (bisa pilih lebih dari satu)</Label>
              <div className="space-y-2 mt-2">
                {categories.map((c) => (
                  <div key={c.id} className="flex items-center gap-2 text-sm">
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(c.id)}
                        onChange={() => handleCategoryToggle(c.id)}
                        className="rounded border-input"
                      />
                      <span>
                        Acara {c.nomor_acara} — {c.gaya} {c.jenis_kelamin} ({c.sesi})
                      </span>
                    </label>
                    {selectedCategories.includes(c.id) && (
                      <input
                        type="text"
                        placeholder="MM,SS,cc"
                        value={catatanWaktu[c.id] ?? ''}
                        onChange={(e) => setCatatanWaktu((prev) => ({ ...prev, [c.id]: e.target.value }))}
                        className="w-24 px-2 py-1 text-xs border border-input rounded font-mono text-center"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={formLoading}
              className="w-full px-4 py-2 bg-helix-bg text-helix-fg rounded hover:bg-helix-bg/90 disabled:opacity-50 text-sm font-bold tracking-[0.02em] uppercase"
            >
              {formLoading ? 'Mendaftarkan...' : 'Daftarkan Atlit Individu'}
            </button>
          </form>
        </div>

        {/* Form Daftarkan Tim Estafet */}
        <div className="border border-border rounded-lg p-6 mb-8">
          <h2 className="font-anton text-2xl mb-6 uppercase">Daftarkan Tim Estafet</h2>
          {estafetError && (
            <div className="mb-4 p-3 rounded bg-destructive/10 text-destructive text-sm border border-destructive/20">
              {estafetError}
            </div>
          )}
          <form onSubmit={handleAddEstafet} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="estafet_team">Tim</Label>
                <select
                  id="estafet_team"
                  value={estafetTeam}
                  onChange={(e) => setEstafetTeam(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Pilih tim...</option>
                  {Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i)).map((letter) => (
                    <option key={letter} value={`Tim ${letter}`}>
                      Tim {letter}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="estafet_category">Nomor Acara (Estafet)</Label>
                <select
                  id="estafet_category"
                  value={estafetCategory}
                  onChange={(e) => setEstafetCategory(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Pilih nomor acara...</option>
                  {categories
                    .filter((c) => c.gaya.toLowerCase().includes('estafet') || c.gaya.toLowerCase().includes('relay'))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        Acara {c.nomor_acara} — {c.gaya} {c.jenis_kelamin} ({c.sesi})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i}>
                  <Label htmlFor={`athlete_${i}`}>Atlet {i + 1}</Label>
                  <select
                    id={`athlete_${i}`}
                    value={estafetAthletes[i]}
                    onChange={(e) => {
                      const newAthletes = [...estafetAthletes]
                      newAthletes[i] = e.target.value
                      setEstafetAthletes(newAthletes)
                    }}
                    required
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Pilih atlet...</option>
                    {myAthletes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={estafetLoading}
              className="w-full px-4 py-2 bg-helix-bg text-helix-fg rounded hover:bg-helix-bg/90 disabled:opacity-50 text-sm font-bold tracking-[0.02em] uppercase"
            >
              {estafetLoading ? 'Mendaftarkan...' : 'Daftarkan Tim Estafet'}
            </button>
          </form>
        </div>

        {/* Daftar atlet yang sudah terdaftar */}
        <div className="mb-8">
          <h2 className="font-anton text-2xl mb-4 uppercase">Daftar Atlet Terdaftar</h2>
          <div className="border border-border rounded-lg overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="p-3 border border-border text-xs uppercase">Nama</th>
                  <th className="p-3 border border-border text-xs uppercase">Tim</th>
                  <th className="p-3 border border-border text-xs uppercase">Nomor Acara</th>
                  <th className="p-3 border border-border text-xs uppercase">Waktu Prestasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {participants.length === 0 ? (
                  <tr>
                    <td className="p-4 text-center text-muted-foreground italic" colSpan={3}>
                      Belum ada atlet terdaftar.
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => {
                    const cat = categories.find((c) => c.id === p.event_category_id)
                    return (
                      <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                        <td className="p-3 border border-border font-medium">{p.nama}</td>
                        <td className="p-3 border border-border text-muted-foreground">{p.team_nama ?? '-'}</td>
                        <td className="p-3 border border-border text-sm">
                          {cat ? `Acara ${cat.nomor_acara} — ${cat.gaya}` : '-'}
                        </td>
                        <td className="p-3 border border-border text-sm text-center font-mono text-xs">
                          {p.catatan_waktu_prestasi ? p.catatan_waktu_prestasi === '99.99.99' ? '-' : p.catatan_waktu_prestasi : '-'}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}

function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ')
}
