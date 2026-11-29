'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface Event {
  id: string
  nama: string
  tanggal: string | null
  lokasi: string | null
  status: string
}

interface Category {
  id: string
  nomor_acara: string
  gaya: string
  jenis_kelamin: string
  sesi: string
  urutan: number
}

interface Participant {
  id: string
  nama: string
  atlet_id: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  tahun_lahir: number | null
  gender: string | null
  team_nama: string | null
}

interface HeatLane {
  id: string
  heat_id: string
  nomor_lintasan: number
  participant_id: string | null
  waktu_prestasi: string | null
  heats?: {
    nomor_heat: number
  }
}

export default function EventDetail({
  event,
  categories,
  participantsByCategory,
}: {
  event: Event
  categories: Category[]
  participantsByCategory: Record<string, Participant[]>
}) {
  const [activeTab, setActiveTab] = useState<'buku-acara' | 'buku-hasil' | 'medali' | 'best-swimmer'>('buku-acara')

  const renderBukuAcara = () => (
    <div className="border border-border rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold uppercase">Buku Acara</h2>
        <a
          href={`/api/download/buku-acara/${event.id}`}
          className="px-3 py-1 text-xs font-bold tracking-widest uppercase bg-helix-bg text-helix-fg rounded hover:bg-helix-bg/90"
        >
          Unduh PDF
        </a>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Semua kategori acara dalam satu halaman. Silakan scroll untuk melihat seluruh peserta.
      </p>

      {categories.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Belum ada kategori acara yang ditambahkan.</p>
      ) : (
        <>
          {categories.map((cat) => {
            const participants = participantsByCategory[cat.id] ?? []
            return (
              <section key={cat.id} className="border-b border-border pb-8 last:border-0 mb-8 last:mb-0">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-anton text-2xl mb-1 uppercase">
                      Acara {cat.nomor_acara}
                    </h3>
                    <p className="text-sm font-semibold text-primary">
                      {cat.gaya} {cat.jenis_kelamin.charAt(0).toUpperCase() + cat.jenis_kelamin.slice(1)}
                    </p>
                    <p className="text-xs text-muted-foreground">{cat.sesi}</p>
                  </div>
                  <span className="text-xs font-bold px-2 py-1 bg-muted rounded text-muted-foreground">
                    {participants.length} peserta
                  </span>
                </div>

                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50 border-b border-border">
                      <tr>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">ID</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Pos</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Lintasan</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase">Nama Atlet</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Ket</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Lahir</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Groub</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase">Nama Tim</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Prestasi</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Penyisihan</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Akhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {participants.length === 0 ? (
                        <tr>
                          <td className="p-4 text-center text-muted-foreground italic" colSpan={11}>
                            Belum ada peserta terdaftar.
                          </td>
                        </tr>
                      ) : (
                        participants.map((p, idx) => {
                          const ket = p.gender === 'putra' ? 'P' : p.gender === 'putri' ? 'W' : '-'
                          const lahir = p.tanggal_lahir
                            ? new Date(p.tanggal_lahir).toLocaleDateString('id-ID')
                            : (p.tempat_lahir ?? p.tahun_lahir ?? '-')
                          return (
                          <tr key={p.id} className="hover:bg-muted/50 transition-colors">
                            <td className="p-2 text-center font-mono text-xs">{p.atlet_id ?? '-'}</td>
                            <td className="p-2 text-center">{idx + 1}</td>
                            <td className="p-2 text-center text-muted-foreground">-</td>
                            <td className="p-2 font-medium">{p.nama}</td>
                            <td className="p-2 text-center text-muted-foreground">{ket}</td>
                            <td className="p-2 text-center">{lahir}</td>
                            <td className="p-2 text-center text-muted-foreground">{p.gender === 'campuran' ? 'Camp.' : (p.gender || '-')}</td>
                            <td className="p-2">{p.team_nama ?? '-'}</td>
                            <td className="p-2 text-center text-muted-foreground">-</td>
                            <td className="p-2 text-center text-muted-foreground">-</td>
                            <td className="p-2 text-center text-muted-foreground">-</td>
                          </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </>
      )}
    </div>
  )

  const renderBukuHasil = () => (
    <div className="border border-border rounded-lg p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold uppercase">Buku Hasil</h2>
        <a
          href={`/api/download/buku-hasil/${event.id}`}
          className="px-3 py-1 text-xs font-bold tracking-widest uppercase bg-helix-bg text-helix-fg rounded hover:bg-helix-bg/90"
        >
          Unduh PDF
        </a>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Rekapan hasil akhir dari semua seri. Posisi (Pos) berdasarkan waktu akhir tercepat.
      </p>

      {categories.length === 0 ? (
        <p className="text-muted-foreground text-center py-8">Belum ada kategori acara yang ditambahkan.</p>
      ) : (
        <>
          {categories.map((cat) => {
            return (
              <section key={cat.id} className="border-b border-border pb-8 last:border-0 mb-8 last:mb-0">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-anton text-2xl mb-1 uppercase">
                      Acara {cat.nomor_acara}
                    </h3>
                    <p className="text-sm font-semibold text-primary">
                      {cat.gaya} {cat.jenis_kelamin.charAt(0).toUpperCase() + cat.jenis_kelamin.slice(1)}
                    </p>
                    <p className="text-xs text-muted-foreground">{cat.sesi}</p>
                  </div>
                </div>

                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50 border-b border-border">
                      <tr>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Pos</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase">Nama Atlet</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Ket</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Lahir</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Groub</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase">Nama Tim</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Prestasi</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Penyisihan</th>
                        <th className="p-2 text-xs font-medium text-muted-foreground uppercase text-center">Akhir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      <tr>
                        <td className="p-4 text-center text-muted-foreground italic" colSpan={9}>
                          Buku Hasil akan terisi setelah Wasit menginput waktu akhir.
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            )
          })}
        </>
      )}
    </div>
  )

  const renderMedali = () => (
    <div className="border border-border rounded-lg p-4 mb-6">
      <h2 className="text-2xl font-bold mb-4 uppercase">Perolehan Medali</h2>
      <p className="text-sm text-muted-foreground mb-4">Dihitung otomatis dari Buku Hasil (Pos 1=Emas, 2=Perak, 3=Perunggu).</p>
      <p className="text-muted-foreground text-center py-8">Belum ada data medali.</p>
    </div>
  )

  const renderBestSwimmer = () => (
    <div className="border border-border rounded-lg p-4 mb-6">
      <h2 className="text-2xl font-bold mb-4 uppercase">Best Swimmer</h2>
      <p className="text-sm text-muted-foreground mb-4">Atlet dengan total poin terbanyak di event ini.</p>
      <p className="text-muted-foreground text-center py-8">Belum ada data Best Swimmer.</p>
    </div>
  )

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-anton text-4xl mb-2 uppercase">{event.nama}</h1>
          <p className="text-muted-foreground">
            {event.tanggal ? new Date(event.tanggal).toLocaleDateString('id-ID') : '-'} &nbsp;|&nbsp;
            {event.lokasi || '-'}
          </p>
        </div>
        <Link href="/events" className="text-sm underline underline-offset-4">
          ← Kembali ke daftar
        </Link>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-border">
        <nav className="flex gap-1" role="tablist">
          <button
            role="tab"
            aria-selected={activeTab === 'buku-acara'}
            onClick={() => setActiveTab('buku-acara')}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              activeTab === 'buku-acara'
                ? 'bg-helix-bg text-helix-fg border-b-2 border-helix-fg'
                : 'text-muted-foreground hover:text-helix-fg'
            }`}
          >
            Buku Acara
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'buku-hasil'}
            onClick={() => setActiveTab('buku-hasil')}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              activeTab === 'buku-hasil'
                ? 'bg-helix-bg text-helix-fg border-b-2 border-helix-fg'
                : 'text-muted-foreground hover:text-helix-fg'
            }`}
          >
            Buku Hasil
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'medali'}
            onClick={() => setActiveTab('medali')}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              activeTab === 'medali'
                ? 'bg-helix-bg text-helix-fg border-b-2 border-helix-fg'
                : 'text-muted-foreground hover:text-helix-fg'
            }`}
          >
            Perolehan Medali
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'best-swimmer'}
            onClick={() => setActiveTab('best-swimmer')}
            className={`px-4 py-2 text-sm font-medium rounded-t transition-colors ${
              activeTab === 'best-swimmer'
                ? 'bg-helix-bg text-helix-fg border-b-2 border-helix-fg'
                : 'text-muted-foreground hover:text-helix-fg'
            }`}
          >
            Best Swimmer
          </button>
        </nav>
      </div>

      {/* Tab Content */}
      <div className="border border-t-0 border-border rounded-b-lg p-4">
        {activeTab === 'buku-acara' && renderBukuAcara()}
        {activeTab === 'buku-hasil' && renderBukuHasil()}
        {activeTab === 'medali' && renderMedali()}
        {activeTab === 'best-swimmer' && renderBestSwimmer()}
      </div>
    </div>
  )
}