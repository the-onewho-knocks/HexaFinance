import { BarChart3, BrainCircuit, Newspaper, Receipt, Wallet } from 'lucide-react'
import { Card, CardTitle } from '../../components/ui/Card'
import { APP_NAME } from '../../lib/constants'

const features = [
  { icon: BarChart3, title: 'Markets', description: 'Browse stock quotes, price charts, and the market heatmap. Provider prices may be delayed.' },
  { icon: Newspaper, title: 'Market news', description: 'Read market and company headlines, with publisher attribution and links to the original articles.' },
  { icon: Wallet, title: 'Portfolio and paper trading', description: 'Place simulated market orders and review your cash balance, holdings, and fills.' },
  { icon: BrainCircuit, title: 'Stock research', description: 'Review market data, company filings, and financials in one report. Research can use a local model through LM Studio.' },
  { icon: Receipt, title: 'Personal finance', description: 'Track expenses, plan future spending, and record net worth snapshots.' },
]

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">About {APP_NAME}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">A market workspace for stock research, paper trading, and personal finance.</p>
      </header>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, description }) => (
          <Card key={title}>
            <Icon className="mb-3 h-5 w-5 text-accent-light" aria-hidden="true" />
            <CardTitle>{title}</CardTitle>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
