import MedalTable from '@/components/ranking/medal-table'
import BestSwimmer from '@/components/ranking/best-swimmer'
import AthleteRanking from '@/components/ranking/athlete-ranking'

export default function RankingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="font-anton text-4xl mb-8 text-center uppercase">Rekap Medali & Ranking</h1>

        <div className="flex flex-col gap-8">
          <AthleteRanking />
          <MedalTable />
          <BestSwimmer />
        </div>
      </div>
    </div>
  )
}
