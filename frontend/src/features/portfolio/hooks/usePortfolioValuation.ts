import { useQuery } from '@tanstack/react-query'
import { marketApi } from '../../market/api/marketApi'
import { portfolioApi } from '../api/portfolioApi'

export function usePortfolioValuation(userId: string | undefined) {
  return useQuery({
    queryKey: ['portfolio-valuation', userId],
    enabled: Boolean(userId),
    staleTime: 30_000,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const holdings = await portfolioApi.getHoldings(userId!, signal)
      const symbols = [...new Set(holdings.map(holding => holding.stock_symbol))]
      const requests = []
      for (let offset = 0; offset < symbols.length; offset += 25) {
        requests.push(marketApi.getPrices(symbols.slice(offset, offset + 25), signal))
      }
      const groups = await Promise.allSettled(requests)
      const quotes = new Map(groups.flatMap(group =>
        group.status === 'fulfilled' ? group.value.map(quote => [quote.symbol, quote] as const) : [],
      ))
      const positions = holdings.map(holding => {
        const quote = quotes.get(holding.stock_symbol)
        return { ...holding, quote, marketValue: quote ? quote.price * holding.quantity : null }
      })
      const missing = positions.filter(position => position.marketValue === null).length
      return {
        positions,
        missing,
        total: missing ? null : positions.reduce((total, position) => total + (position.marketValue ?? 0), 0),
      }
    },
  })
}
