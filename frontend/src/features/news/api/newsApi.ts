import api from '../../../services/axios'

interface NewsArticle {
  title: string
  link: string
  publisher: string
  image?: string
  summary: string
  pubDate: string
}

export interface MarketNewsItem {
  datetime: number | null
  headline: string
  id: number
  source: string
  image?: string
  summary: string
  url: string
}

export const newsApi = {
  getMarketNews: async (symbol = 'SPY'): Promise<MarketNewsItem[]> => {
    const { data } = await api.get<{ data?: NewsArticle[] }>(`/market/news/${encodeURIComponent(symbol)}`, { timeout: 17_000 })
    return (data?.data ?? []).flatMap((item, id) => {
      if (!item.title || typeof item.link !== 'string' || !/^https?:\/\//i.test(item.link)) return []
      const datetime = Date.parse(item.pubDate) / 1000
      return [{ image: item.image?.startsWith('https://') ? item.image : undefined, datetime: Number.isFinite(datetime) ? datetime : null, headline: item.title, id, source: item.publisher, summary: item.summary, url: item.link }]
    })
  },
}
