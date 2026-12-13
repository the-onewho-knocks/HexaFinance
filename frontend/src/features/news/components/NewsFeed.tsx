import { newsApi, type MarketNewsItem } from '../api/newsApi'
import { NewsCard } from './NewsCard'
import { Loader } from '../../../components/ui/Loader'
import { useQuery } from '../../../hooks/useQuery'

interface NewsFeedProps {
  category: string
}

export function NewsFeed({ category }: NewsFeedProps) {
  const { data: articles, loading, error, refetch } = useQuery<MarketNewsItem[]>(
    `news-${category}`,
    () => newsApi.getMarketNews(category),
  )

  if (loading) return <Loader />
  if (error) return <div className="rounded-lg border border-border p-5" role="alert">
    <p className="text-sm text-gray-300">News sources are temporarily unavailable.</p>
    <button type="button" className="mt-3 text-sm text-accent-light underline" onClick={() => void refetch()}>Try again</button>
  </div>

  const items = articles || []
  if (items.length === 0) return <p className="text-sm text-gray-500">No news articles found.</p>

  const [hero, ...rest] = items

  return (
    <div className="space-y-5">
      <div className="w-full">
        <NewsCard article={hero} featured />
      </div>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        {rest.slice(0, 17).map((a) => (
          <div key={a.id} className="min-w-0">
            <NewsCard article={a} />
          </div>
        ))}
      </div>
    </div>
  )
}
