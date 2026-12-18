import api from '../../../services/axios'
export interface MarketSnapshotQuote {
  symbol: string
  price: number
  change?: number
  volume?: number
  lastTradeTime?: string
  isRealTime?: boolean
}

interface ProviderQuote {
  body?: {
    symbol?: string
    primaryData?: {
      lastSalePrice: string
      netChange: string
      percentageChange: string
      volume: string
      lastTradeTimestamp?: string
      isRealTime?: boolean
    }
  }
}

function parseNumber(value?: string) {
  if (typeof value !== 'string' || !value.trim()) return Number.NaN
  return Number(value.replace(/[$,%]/g, '').replace('−', '-'))
}

export const marketApi = {
  getDailyCloses: async (symbol: string, signal: AbortSignal) => {
    const { data } = await api.get<{ date: string; close: number }[]>(`/history/${encodeURIComponent(symbol)}`, {
      params: { period: '1m' }, signal, timeout: 17_000,
    })
    return (data ?? []).flatMap(({ date, close }) =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(close) && close > 0 ? [{ time: date, price: close }] : [])
  },
  getPrices: async (symbols: string[], signal?: AbortSignal): Promise<MarketSnapshotQuote[]> => {
    const { data } = await api.get<Record<string, ProviderQuote>>('/market/prices', {
      params: { symbols: symbols.join(',') }, signal, timeout: 17_000,
    })
    return symbols.flatMap((symbol) => {
      const quote = data?.[symbol]?.body?.primaryData
      const price = parseNumber(quote?.lastSalePrice)
      if (!Number.isFinite(price) || price <= 0) return []
      const change = parseNumber(quote?.percentageChange)
      const volume = parseNumber(quote?.volume)
      const timestamp = quote?.lastTradeTimestamp?.trim()
      return [{
        symbol, price,
        change: Number.isFinite(change) ? change : undefined,
        volume: Number.isFinite(volume) ? volume : undefined,
        lastTradeTime: timestamp && !/^n\/?a$/i.test(timestamp) ? timestamp : undefined,
        isRealTime: quote?.isRealTime,
      }]
    })
  },
}
