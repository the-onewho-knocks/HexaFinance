import { useQuery } from '../../../hooks/useQuery'
import { Card, CardTitle } from '../../../components/ui/Card'
import { Loader } from '../../../components/ui/Loader'
import { newsApi } from '../api/newsApi'
import { timeAgo } from '../../../lib/formatDate'

export function TrendingNews() {
  const { data: items, loading } = useQuery('news-SPY', () => newsApi.getMarketNews())
  if (loading) return <Loader />
  if (!items?.length) return null

  return (
    <Card>
      <CardTitle>Trending News</CardTitle>
      <div className="mt-3 space-y-3">
        {items.slice(0, 5).map((item) => (
          <a key={item.id} href={item.url} target="_blank" rel="noopener noreferrer" className="group block">
            <p className="text-sm text-gray-200 group-hover:text-accent-light transition-colors line-clamp-2">{item.headline}</p>
            <p className="text-xs text-gray-500 mt-1">{item.source}{item.datetime !== null && ` · ${timeAgo(new Date(item.datetime * 1000).toISOString())}`}</p>
          </a>
        ))}
      </div>
    </Card>
  )
}
