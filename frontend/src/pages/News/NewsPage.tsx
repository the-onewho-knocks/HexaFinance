import { useState } from 'react'
import { Tabs } from '../../components/ui/Tabs'
import { NewsFeed } from '../../features/news/components/NewsFeed'
import { TrendingNews } from '../../features/news/components/TrendingNews'

const categories = [
  { key: 'SPY', label: 'U.S. market' },
  { key: 'QQQ', label: 'Nasdaq 100' },
  { key: 'NVDA', label: 'NVIDIA' },
  { key: 'AAPL', label: 'Apple' },
]

export default function NewsPage() {
  const [active, setActive] = useState('SPY')

  return (
    <div className="space-y-6 animate-fadeIn">
      <h1 className="text-3xl font-bold tracking-tight">Market news</h1>
      <Tabs tabs={categories} active={active} onChange={setActive} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        <div className="min-w-0 lg:col-span-3">
          <NewsFeed category={active} />
        </div>
        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-20">
            <TrendingNews />
          </div>
        </div>
      </div>
    </div>
  )
}
