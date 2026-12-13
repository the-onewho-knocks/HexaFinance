import { useState, useEffect } from 'react'
import { newsApi, type MarketNewsItem } from '../api/newsApi'

export function useTrendingNews() {
  const [items, setItems] = useState<MarketNewsItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    newsApi.getMarketNews()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false))
  }, [])

  return { items, loading }
}
