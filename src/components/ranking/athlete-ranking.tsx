'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

interface RankingEntry {
  rank: number
  nama: string
  team_nama: string
  total_point: number
  emas: number
  perak: number
  perunggu: number
  total_medal: number
}

export default function AthleteRanking() {
  const [rankings, setRankings] = useState<RankingEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cabangFilter, setCabangFilter] = useState<string>('')
  const [kualitasFilter, setKualitasFilter] = useState<string>('')

  const fetchRankings = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (cabangFilter) params.append('cabang', cabangFilter)
      if (kualitasFilter) params.append('kualitas', kualitasFilter)

      const res = await fetch(`/api/ranking/athlete?${params.toString()}`)
      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Gagal memuat ranking')
        setRankings([])
      } else {
        setRankings(data.rankings ?? [])
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRankings()
  }, [cabangFilter, kualitasFilter])

  return (
    <section className="mb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <h2 className="font-anton text-2xl uppercase">Ranking Atlet (Top 20)</h2>
        <div className="flex flex-wrap gap-2">
          <select
            value={cabangFilter}
            onChange={(e) => setCabangFilter(e.target.value)}
            className="px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Semua Cabang</option>
            <option value="renang">Renang</option>
            <option value="selam">Selam</option>
          </select>
          <select
            value={kualitasFilter}
            onChange={(e) => setKualitasFilter(e.target.value)}
            className="px-3 py-2 bg-background border border-input rounded text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="">Semua Kualitas</option>
            <option value="5">⭐⭐⭐⭐⭐ Bintang 5</option>
            <option value="4">⭐⭐⭐⭐ Bintang 4</option>
            <option value="3">⭐⭐⭐ Bintang 3</option>
            <option value="2">⭐⭐ Bintang 2</option>
            <option value="1">⭐ Bintang 1</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded bg-destructive/10 text-destructive text-sm border border-destructive/20">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-center text-muted-foreground">Memuat ranking...</div>
      ) : rankings.length === 0 ? (
        <div className="p-8 text-center text-muted-foreground">Belum ada data ranking.</div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="p-3 border border-border text-xs uppercase w-12">Rank</th>
                <th className="p-3 border border-border text-xs uppercase">Nama Atlet</th>
                <th className="p-3 border border-border text-xs uppercase">Tim</th>
                <th className="p-3 border border-border text-xs uppercase w-20">Total Point</th>
                <th className="p-3 border border-border text-xs uppercase w-16 text-center">Emas</th>
                <th className="p-3 border border-border text-xs uppercase w-16 text-center">Perak</th>
                <th className="p-3 border border-border text-xs uppercase w-20 text-center">Perunggu</th>
                <th className="p-3 border border-border text-xs uppercase w-20 text-center">Total Medal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rankings.slice(0, 20).map((r, idx) => (
                <tr key={r.nama + r.team_nama} className={`hover:bg-muted/50 transition-colors ${idx === 0 ? 'bg-yellow-50' : idx === 1 ? 'bg-gray-50' : idx === 2 ? 'bg-amber-50' : ''}`}>
                  <td className="p-3 border border-border font-bold text-lg">
                    {r.rank}
                    {r.rank === 1 && ' 🥇'}
                    {r.rank === 2 && ' 🥈'}
                    {r.rank === 3 && ' 🥉'}
                  </td>
                  <td className="p-3 border border-border font-medium">{r.nama}</td>
                  <td className="p-3 border border-border text-muted-foreground">{r.team_nama}</td>
                  <td className="p-3 border border-border font-bold text-helix-fg">{r.total_point}</td>
                  <td className="p-3 border border-border text-center text-yellow-600 font-bold">{r.emas}</td>
                  <td className="p-3 border border-border text-center text-gray-400 font-bold">{r.perak}</td>
                  <td className="p-3 border border-border text-center text-amber-700 font-bold">{r.perunggu}</td>
                  <td className="p-3 border border-border text-center font-bold">{r.total_medal}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}