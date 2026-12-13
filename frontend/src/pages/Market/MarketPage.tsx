import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Activity, Search } from 'lucide-react'
import { getHeatmapBatch, type HeatmapItem } from '../../features/market/api/heatmapApi'
import { Button } from '../../components/ui/Button'
import { compact, percent, stocks } from '../Markets/marketSnapshot'
import '../Markets/markets.css'

export default function MarketPage() {
  const [search, setSearch] = useState('')
  const { data, isPending, isError, isFetching, isFetchNextPageError, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery({
    queryKey: ['market-heatmap'],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => getHeatmapBatch(pageParam, signal),
    getNextPageParam: (batch) => batch.nextPage,
    staleTime: 60_000,
  })
  const query = search.trim().toLowerCase()
  const liveItems = new Map<string, HeatmapItem>()
  for (const batch of data?.pages ?? []) {
    for (const item of batch.items) liveItems.set(item.symbol, item)
  }
  const usingSample = !liveItems.size && (isError || Boolean(data))
  const loadedItems = usingSample ? stocks.map((stock) => ({
    symbol: stock.symbol, name: stock.name, value: 0, change_pct: stock.change,
  })) : [...liveItems.values()]
  const sources = [...new Set([...liveItems.values()].flatMap((item) => item.source ? [item.source] : []))]
  const items = loadedItems.filter((item) => `${item.name} ${item.symbol}`.toLowerCase().includes(query))
  const marketCap = Math.max(1, ...items.map((item) => item.value))

  return (
    <div className="markets">
      <div className="markets-heading">
        <div>
          <div className="markets-kicker"><Activity size={15} /> U.S. markets</div>
          <h1>Market heatmap</h1>
          <p>{sources.length ? `Daily changes from ${sources.join(' and ')}. Quotes may be delayed.` : 'Compare daily price changes across U.S. stocks.'}</p>
        </div>
        <label className="market-search">
          <Search size={17} />
          <input type="search" aria-label="Filter loaded symbols" placeholder="Filter loaded symbols…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
      </div>
      {usingSample && <div className="market-card mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm" role="status">
        <p>Market data is unavailable. Showing illustrative sample data.</p>
        <button type="button" className="market-text-link" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Retrying…' : 'Retry live data'}</button>
      </div>}
      {isPending ? <div className="market-card market-empty" role="status">Loading market data…</div> : <>
        <p className="mb-3 text-sm text-slate-400" role="status">
          {query ? `${items.length} of ` : ''}{loadedItems.length} {usingSample ? 'sample ' : ''}{loadedItems.length === 1 ? 'symbol' : 'symbols'}
        </p>
        {items.length > 0 ? <div className="market-heatmap">
          {[...items].sort((a, b) => b.value - a.value).map((item) => (
            <article key={item.symbol} className="market-card" style={{
              gridColumn: item.value / marketCap >= .35 ? 'span 2' : undefined,
              backgroundColor: item.change_pct === 0 ? undefined : item.change_pct > 0
                ? `rgb(28 142 105 / ${Math.min(.45, .12 + Math.abs(item.change_pct) / 20)})`
                : `rgb(158 63 77 / ${Math.min(.45, .12 + Math.abs(item.change_pct) / 20)})`,
            }}>
              <div><strong>{item.symbol}</strong><span className={item.change_pct > 0 ? 'market-up' : item.change_pct < 0 ? 'market-down' : 'market-muted'}>{percent.format(item.change_pct / 100)}</span></div>
              <p>{item.name}</p>
              {item.value > 0 && <small>Market cap ${compact.format(item.value)}</small>}
            </article>
          ))}
        </div> : <p className="market-card market-empty">{query ? 'No loaded symbols match this filter.' : 'No quotes available.'}</p>}
        {hasNextPage && <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          {isFetchNextPageError && <p className="text-sm text-rose-300" role="alert">Could not load more symbols.</p>}
          <Button type="button" variant="secondary" disabled={isFetching} onClick={() => void fetchNextPage()}>
            {isFetching ? 'Loading symbols…' : isFetchNextPageError ? 'Retry loading symbols' : 'Load more symbols'}
          </Button>
        </div>}
      </>}
    </div>
  )
}
