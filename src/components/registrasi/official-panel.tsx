'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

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

interface OfficialAccount {
  id: string
  nama: string | null
  email: string
}

interface UserProfile {
  role: string | null
  nama: string | null
}

export default function OfficialPanel({ userName }: { userName: string }) {
  const [participants, setParticipants] = useState<Participant[]>([])
  const [officialAccounts, setOfficialAccounts] = useState<OfficialAccount[]>([])
  const [loading, setLoading] = useState(false)
  const [userProfile, setUserProfile] = useState<UserProfile>({ role: null, nama: null })

  // Form daftarkan atlet
  const [formError, setFormError] = useState<string | null>(null)
  const [formSuccess, setFormSuccess] = useState<string | null>(null)
  const [formLoading, setFormLoading] = useState(false)
  const [nama, setNama] = useState('')
  const [tempatLahir, setTempatLahir] = useState('')
  const [tanggalLahir, setTanggalLahir] = useState('')
  const [gender, setGender] = useState('')
  const [selectedTeam, setSelectedTeam] = useState<string>('')

  const isSuperAdmin = userProfile.role === 'super_admin'

  const loadProfile = async () => {
    try {
      const res = await fetch('/api/auth/role', { cache: 'no-store' })
      const json = await res.json()
      setUserProfile({ role: json.role ?? null, nama: userName })
    } catch {}
  }

  const loadData = async () => {
    setLoading(true)
    try {
      // Untuk super admin: ambil daftar akun official dari admin accounts API
      if (isSuperAdmin) {
        try {
          const accRes = await fetch('/api/admin/accounts')
          const accJson = await accRes.json()
          const officials = (Array.isArray(accJson.profiles) ? accJson.profiles : [])
            .filter((p: any) => p.role === 'official')
          setOfficialAccounts(officials)
          if (officials.length > 0) {
            setSelectedTeam(officials[0].id)
          }
        } catch {}
      }

      const participantsRes = await fetch('/api/official/participants')
      const participantsJson = await participantsRes.json()
      setParticipants(Array.isArray(participantsJson) ? participantsJson : [])
    } catch {
      // silently ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadProfile()
  }, [])

  useEffect(() => {
    if (userProfile.role) {
      loadData()
    }
  }, [userProfile.role])

  const handleAddAthlete = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setFormError(null)
    setFormSuccess(null)
    setFormLoading(true)

    if (!nama || !tempatLahir || !tanggalLahir || !gender) {
      setFormError('Semua field wajib diisi.')
      setFormLoading(false)
      return
    }

    const timToUse = isSuperAdmin ? selectedTeam : userName
    if (isSuperAdmin && !timToUse) {
      setFormError('Pilih tim terlebih dahulu.')
      setFormLoading(false)
      return
    }

    const selectedTeamName = isSuperAdmin
      ? (officialAccounts.find((a) => a.id === selectedTeam)?.nama ?? officialAccounts.find((a) => a.id === selectedTeam)?.email ?? userName)
      : userName

    try {
      const res = await fetch('/api/registrasi/participants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nama,
          tim: selectedTeamName,
          team_id: null,
          tempat_lahir: tempatLahir,
          tanggal_lahir: tanggalLahir,
          gender,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        setFormError(err.error ?? 'Gagal mendaftarkan atlet')
        setFormLoading(false)
        return
      }

      const teamName = isSuperAdmin
        ? (officialAccounts.find((a) => a.id === selectedTeam)?.nama ?? timToUse)
        : userName
      setFormSuccess(`Atlet "${nama}" berhasil didaftarkan ke tim ${teamName}`)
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

  return (
    <div className="min-h-screen bg-background text-foreground py-6 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <Link href="/" className="text-sm underline underline-offset-4">
              ← Kembali ke Beranda
            </Link>
            <h1 className="font-anton text-3xl mb-1 uppercase mt-2">Panel Official</h1>
            <p className="text-sm text-muted-foreground">
              Profil Tim: <span className="font-bold">{userName}</span>
            </p>
          </div>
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
                Profil tim ini terhubung dengan akun Official/Tim Anda. Data atlet yang didaftarkan akan masuk ke database tim ini (semua event).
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
            {formSuccess && (
              <div className="mb-4 p-3 rounded bg-green/10 text-green text-sm border border-green/20">
                {formSuccess}
              </div>
            )}
            <form onSubmit={handleAddAthlete} className="space-y-4">
              {isSuperAdmin && (
                <div>
                  <Label htmlFor="team_select">Pilih Tim</Label>
                  <select
                    id="team_select"
                    value={selectedTeam}
                    onChange={(e) => setSelectedTeam(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Pilih tim...</option>
                    {officialAccounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.nama ?? a.email}</option>
                    ))}
                  </select>
                </div>
              )}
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
                  <th className="p-3 border border-border text-xs uppercase">Tim</th>
                  <th className="p-3 border border-border text-xs uppercase">Tempat Lahir</th>
                  <th className="p-3 border border-border text-xs uppercase">Tanggal Lahir</th>
                  <th className="p-3 border border-border text-xs uppercase">Gender</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {participants.length === 0 ? (
                  <tr>
                    <td className="p-4 text-center text-muted-foreground italic" colSpan={6}>
                      Belum ada atlet terdaftar.
                    </td>
                  </tr>
                ) : (
                  participants.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                      <td className="p-3 border border-border font-mono text-xs">{p.atlet_id ?? '-'}</td>
                      <td className="p-3 border border-border font-medium">{p.nama}</td>
                      <td className="p-3 border border-border text-muted-foreground">{p.team_nama ?? '-'}</td>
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