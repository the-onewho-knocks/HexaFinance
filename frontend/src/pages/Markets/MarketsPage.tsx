import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery as useServerQuery } from '@tanstack/react-query'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, CircleHelp, Radio, RefreshCw, Search, Sparkles, Star } from 'lucide-react'
import { SymbolLogo } from '../../components/ui/SymbolLogo'
import { newsApi } from '../../features/news/api/newsApi'
import { NewsCard } from '../../features/news/components/NewsCard'
import { useQuery } from '../../hooks/useQuery'
import { marketApi, type MarketSnapshotQuote } from '../../features/market/api/marketApi'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { compact, indices, instruments, money, percent, ranges, sampleHistory, stocks, type MarketInstrument, type MarketRange } from './marketSnapshot'
import './markets.css'
import { API_BASE_URL, APP_NAME } from '../../lib/constants'

const MarketPriceChart = lazy(() => import('./MarketPriceChart'))

const allSymbols = instruments.map(({ symbol }) => symbol)
const isStaticFrontend = import.meta.env.VITE_STATIC_FRONTEND === 'true'
const filters = ['Most active', 'Gainers', 'Losers'] as const
type Filter = (typeof filters)[number]

function Change({ value }: { value: number | undefined }) {
  return <span className={value === undefined ? 'market-muted' : value >= 0 ? 'market-up' : 'market-down'}>
    {value === undefined ? '—' : percent.format(value / 100)}
  </span>
}

export default function MarketsPage() {
  const [symbol, setSymbol] = useState('SPY')
  const [range, setRange] = useState<MarketRange>('1D')
  const [universe, setUniverse] = useState<'Index ETFs' | 'Stocks'>('Index ETFs')
  const apiStatus = useServerQuery({
    queryKey: ['api-health'],
    enabled: isStaticFrontend,
    queryFn: async ({ signal }) => {
      const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/health`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
        cache: 'no-store',
      })
      if (!response.ok || await response.text() !== 'OK') throw new Error('Live service unavailable')
      return true
    },
    retry: 3,
    retryDelay: 15_000,
    staleTime: 60_000,
  })
  const apiReady = !isStaticFrontend || apiStatus.isSuccess
  const headlines = useQuery('news-SPY', () => newsApi.getMarketNews('SPY'), { enabled: apiReady })
  const [filter, setFilter] = useState<Filter>('Most active')
  const [search, setSearch] = useState('')
  const [quoteMode, setQuoteMode] = useState<'auto' | 'sample' | 'provider'>(isStaticFrontend ? 'auto' : 'sample')
  const [watchlist, setWatchlist] = useLocalStorage<string[]>('hexa-market-watchlist', ['NVDA', 'AAPL', 'MSFT', 'AMZN', 'TSLA'])
  const [snapshots, setSnapshots] = useState<{ time: string; quotes: Record<string, MarketSnapshotQuote> }[]>([])
  const [quoteStatus, setQuoteStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [refresh, setRefresh] = useState(0)
  const snapshotsQuotes = snapshots.at(-1)?.quotes
  const selected = instruments.find((item) => item.symbol === symbol) ?? indices[0]
  const wantsProvider = apiReady && quoteMode !== 'sample'
  const sample = quoteMode === 'sample' || (isStaticFrontend && !snapshotsQuotes?.[symbol])
  const quote = (item: MarketInstrument) => sample ? item : snapshotsQuotes?.[item.symbol]
  const current = quote(selected)
  const latestPrices = snapshots.flatMap((row) => {
    const price = row.quotes[symbol]?.price
    return price === undefined ? [] : [{ time: row.time, price }]
  })
  const history = useServerQuery({
    queryKey: ['overview-daily-closes', symbol],
    queryFn: ({ signal }) => marketApi.getDailyCloses(symbol, signal),
    enabled: isStaticFrontend && wantsProvider && latestPrices.length < 2,
    staleTime: 5 * 60_000,
  })
  const hasDailyCloses = isStaticFrontend && latestPrices.length < 2 && (history.data?.length ?? 0) > 1
  const sampleChart = sample || (isStaticFrontend && latestPrices.length < 2 && !hasDailyCloses)
  const chartData = sampleChart ? sampleHistory(selected, range) : hasDailyCloses ? history.data! : latestPrices
  const chartSource = sampleChart ? 'Sample price history' : hasDailyCloses ? 'Daily closes · Past month' : 'Quotes collected during this visit'
  const rangeChange = range === '1D' || !sample ? current?.change : (chartData.at(-1)!.price / chartData[0].price - 1) * 100

  useEffect(() => {
    if (!wantsProvider) return
    const controller = new AbortController()
    marketApi.getPrices(allSymbols, controller.signal).then((rows) => {
      if (controller.signal.aborted) return
      if (!rows.length) {
        setQuoteStatus('error')
        return
      }
      const time = new Date().toLocaleTimeString('en-US')
      setSnapshots((previous) => [...previous.slice(-59), { time, quotes: Object.fromEntries(rows.map((row) => [row.symbol, row])) }])
      setQuoteStatus('ready')
    }).catch(() => {
      if (!controller.signal.aborted) setQuoteStatus('error')
    })
    return () => controller.abort()
  }, [wantsProvider, refresh])

  const matches = search.trim() ? instruments.filter((item) =>
    `${item.symbol} ${item.name}`.toLowerCase().includes(search.trim().toLowerCase()),
  ) : []
  const movers = stocks.filter((item) => {
    const change = quote(item)?.change
    return filter === 'Most active' || (change !== undefined && (filter === 'Gainers' ? change > 0 : change < 0))
  }).sort((a, b) => {
    const first = quote(a)
    const second = quote(b)
    if (filter === 'Most active') return (second?.volume ?? -1) - (first?.volume ?? -1)
    return ((second?.change ?? 0) - (first?.change ?? 0)) * (filter === 'Losers' ? -1 : 1)
  })
  const pinned = watchlist.flatMap((ticker) => stocks.filter((item) => item.symbol === ticker))
  const color = (rangeChange ?? 0) < 0 ? '#fb8290' : 'var(--color-accent)'

  function toggleWatch(ticker: string) {
    setWatchlist(watchlist.includes(ticker) ? watchlist.filter((item) => item !== ticker) : [...watchlist, ticker])
  }

  function refreshQuotes() {
    setQuoteStatus('loading')
    setRefresh((value) => value + 1)
  }

  return (
    <div className="markets">
      <div className="markets-heading">
        <div>
          <div className="markets-kicker"><Activity size={15} /> U.S. markets</div>
          <h1>Market overview</h1>

        </div>
        <form className="market-search" role="search" onSubmit={(event) => {
          event.preventDefault()
          if (matches[0]) { setSymbol(matches[0].symbol); setSearch('') }
        }}>
          <Search size={17} />
          <input type="search" aria-label="Find a symbol or company" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Escape') setSearch('') }} placeholder="Search stocks, ETFs…" />
          {search.trim() && <div className="market-search-results">
            {matches.length ? matches.map((item) => <button type="button" key={item.symbol} onClick={() => { setSymbol(item.symbol); setSearch('') }}>
              <SymbolLogo symbol={item.symbol} className="market-stock-mark" decorative />
              <strong>{item.symbol}</strong><span>{item.name}</span><ArrowRight size={14} />
            </button>) : <p>No matching symbols.</p>}
          </div>}
        </form>
      </div>

      <nav className="market-explore" aria-label="Explore markets">
        <a href="#market-summary">Market summary</a><a href="#market-movers">Stock movers</a><a href="#top-stories">Top stories</a><Link to="/market">Heatmap</Link>
      </nav>
      <section id="market-summary" aria-labelledby="summary-heading">
      <div className="summary-title"><h2 id="summary-heading">Market summary</h2>
        <div className="market-ranges" aria-label="Instrument group" role="group">{(['Index ETFs','Stocks'] as const).map(group => <button key={group} aria-pressed={universe === group} onClick={() => setUniverse(group)}>{group}</button>)}</div>
      </div>
      <div className="markets-toolbar">
        <div className="market-switch" role="group" aria-label="Data source">
          <button type="button" aria-pressed={sample} onClick={() => setQuoteMode('sample')}>Sample data</button>
          <button type="button" aria-pressed={!sample} disabled={!apiReady} onClick={() => {
            if (!sample) return
            setQuoteMode('provider')
            if (quoteMode === 'sample' || quoteStatus !== 'loading') refreshQuotes()
          }}><Radio size={14} /> Provider quotes</button>
        </div>
        <div className="market-data-status" role="status">
          {!apiReady ? <>
            <span className="market-status-dot" />
            <span>{apiStatus.isError ? 'Sample prices · Live service unavailable' : 'Sample prices · Connecting to live service'}</span>
            {apiStatus.isError && <button type="button" className="market-text-link" disabled={apiStatus.isFetching} onClick={() => void apiStatus.refetch()}>
              {apiStatus.isFetching ? 'Retrying…' : 'Retry connection'}
            </button>}
          </> : sample ? <><span className="market-status-dot" /> {wantsProvider && quoteStatus === 'loading' ? 'Sample prices · Fetching provider quotes' : wantsProvider ? 'Provider quote unavailable · Sample prices' : 'Illustrative snapshot · USD'}</> : <>
            <span>{quoteStatus === 'loading' ? 'Fetching quotes…' : quoteStatus === 'error' ? (snapshots.length ? 'Refresh failed · showing last received data' : 'Provider quotes unavailable') : `Received at ${snapshots.at(-1)?.time} · USD`}</span>
            <button type="button" className="market-icon-button" aria-label="Refresh quotes" disabled={quoteStatus === 'loading'} onClick={refreshQuotes}><RefreshCw size={15} /></button>
          </>}
        </div>
      </div>

      <div className="market-indices" aria-label={universe}>
        {(universe === 'Stocks' ? stocks : indices).map((item) => {
          const value = quote(item)
          return <button type="button" aria-pressed={symbol === item.symbol} className="market-index market-card" key={item.symbol} onClick={() => setSymbol(item.symbol)}>
            <span className="market-index-top">
              <span className="market-index-label"><SymbolLogo symbol={item.symbol} className="market-stock-mark" decorative />{item.name}</span>
              <span className="market-symbol-pill">{item.symbol}</span>
            </span>
            <span className="market-index-bottom"><strong>{value ? money.format(value.price) : '—'}</strong><Change value={value?.change} /></span>
          </button>
        })}
      </div>

      </section>
      <div className="markets-grid">
        <section className="market-card market-chart" aria-labelledby="market-chart-title">
          <div className="market-chart-heading">
            <div>
              <div className="market-chart-symbol">
                <SymbolLogo key={symbol} symbol={symbol} className="market-stock-mark" decorative />
                <span className="market-symbol-pill">{symbol}</span>
              </div>
              <h2 id="market-chart-title">{selected.name} {indices.includes(selected) ? 'ETF' : ''}</h2>
              <div className="market-chart-price"><strong>{current ? money.format(current.price) : '—'}</strong><Change value={rangeChange} /><span className="market-muted">{sample ? range === '1D' ? 'session' : range : 'daily change'}</span></div>
            </div>
            {sampleChart && <div className="market-ranges" role="group" aria-label="Chart range">
              {ranges.map((period) => <button type="button" key={period} aria-pressed={period === range} onClick={() => setRange(period)}>{period}</button>)}
            </div>}
          </div>
          {chartData.length > 1 ? <div className="market-chart-plot" role="img" aria-label={`${selected.name} ${chartSource.toLowerCase()}, from ${money.format(chartData[0].price)} to ${money.format(chartData.at(-1)!.price)}`}>
            <Suspense fallback={<span className="market-empty">Loading chart…</span>}>
              <MarketPriceChart data={chartData} color={color} />
            </Suspense>
          </div> : <div className="market-chart-plot market-empty"><Activity size={26} /><p>{quoteStatus === 'loading' ? 'Loading provider quotes…' : chartData.length ? 'Refresh to capture another price point.' : 'No provider quotes available for this symbol.'}</p></div>}
          <div className="market-chart-footer"><span><span className="market-status-dot" /> {chartSource}</span><span>{sampleChart && range === '1D' ? 'USD · ET' : 'USD'}</span></div>
          <nav className="chart-actions" aria-label={symbol + ' chart actions'}>
            <Link to={'/history?symbol=' + encodeURIComponent(symbol)}>Full price history <ArrowRight size={14} /></Link>
            <Link to={'/alerts?symbol=' + encodeURIComponent(symbol)}>Create price alert</Link>
          </nav>
        </section>

        <section className="market-card market-watch" aria-labelledby="market-watch-title">
          <div className="market-section-heading"><div><h2 id="market-watch-title">Watchlist</h2><p>{pinned.length} symbols</p></div><Star size={18} /></div>
          {pinned.length ? <ul>
            {pinned.map((item) => {
              const value = quote(item)
              return <li key={item.symbol}><button type="button" aria-pressed={symbol === item.symbol} onClick={() => setSymbol(item.symbol)}>
                <SymbolLogo symbol={item.symbol} className="market-stock-mark" decorative />
                <span className="market-company"><strong>{item.symbol}</strong><small>{item.name}</small></span>
                <span className="market-watch-price"><strong>{value ? money.format(value.price) : '—'}</strong><Change value={value?.change} /></span>
              </button></li>
            })}
          </ul> : <div className="market-empty"><Star size={22} /><p>Star a stock below to add it here.</p></div>}
          <a className="market-text-link" href="#market-movers">Manage symbols <ArrowRight size={15} /></a>
        </section>

        <section className="market-card market-movers" id="market-movers" aria-labelledby="market-movers-title">
          <div className="market-section-heading"><div><h2 id="market-movers-title">Market movers</h2><p>Selected U.S. stocks</p></div>
            <div className="market-ranges" role="group" aria-label="Filter market movers">
              {filters.map((item) => <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
            </div>
          </div>
          <div className="market-table-wrap"><table>
            <thead><tr><th scope="col">Company</th><th scope="col">Price</th><th scope="col">Change</th><th scope="col">Volume</th><th scope="col"><span className="sr-only">Watchlist</span></th></tr></thead>
            <tbody>{movers.map((item) => {
              const value = quote(item)
              return <tr key={item.symbol}>
                <th scope="row"><button type="button" className="market-company-button" onClick={() => setSymbol(item.symbol)} aria-pressed={symbol === item.symbol}>
                  <SymbolLogo symbol={item.symbol} className="market-stock-mark" decorative /><span className="market-company"><strong>{item.symbol}</strong><small>{item.name}</small></span>
                </button></th>
                <td>{value ? money.format(value.price) : '—'}</td><td><Change value={value?.change} /></td><td>{value?.volume ? compact.format(value.volume) : '—'}</td>
                <td><button type="button" className="market-icon-button market-star" aria-label={`Watch ${item.symbol}`} aria-pressed={watchlist.includes(item.symbol)} onClick={() => toggleWatch(item.symbol)}><Star size={16} /></button></td>
              </tr>
            })}</tbody>
          </table></div>
          {!movers.length && <p className="market-empty">No matching quotes in this view.</p>}
        </section>

        <div className="market-secondary">
          <section className="market-card market-breadth" aria-labelledby="market-breadth-title">
            <div className="market-section-heading"><div><h2 id="market-breadth-title">Market breadth</h2><p>Among the stocks shown here</p></div><Activity size={18} /></div>
            <div className="market-breadth-counts">
              <span className="market-up"><ArrowUpRight size={15} /> {stocks.filter((item) => (quote(item)?.change ?? 0) > 0).length} advancing</span>
              <span className="market-down"><ArrowDownRight size={15} /> {stocks.filter((item) => (quote(item)?.change ?? 0) < 0).length} declining</span>
            </div>
            <div className="market-breadth-bar" aria-hidden="true">{stocks.map((item) => <span key={item.symbol} className={(quote(item)?.change ?? 0) > 0 ? 'is-up' : (quote(item)?.change ?? 0) < 0 ? 'is-down' : ''} />)}</div>
            <Link className="market-text-link" to="/market">Explore the heatmap <ArrowRight size={15} /></Link>
          </section>
          <section className="market-card market-research" aria-labelledby="market-research-title">
            <div className="market-research-icon"><Sparkles size={19} /></div>
            <h2 id="market-research-title">Stock research</h2>
            <p>Review financials, filings, and market news in one report.</p>
            <Link className="market-text-link" to="/research">Open research <ArrowRight size={15} /></Link>
          </section>
        </div>
      </div>
      <section id="top-stories" aria-labelledby="stories-heading">
        <div className="summary-title"><h2 id="stories-heading">Top stories</h2><Link className="market-text-link" to="/news">All market news <ArrowRight size={15} /></Link></div>
        {headlines.data?.length ? <div className="market-stories">{headlines.data.slice(0,3).map(article => <NewsCard key={article.url} article={article} />)}</div>
          : <p className="market-muted" role="status">{headlines.loading ? 'Loading headlines…' : 'Headlines are currently unavailable.'}</p>}
      </section>
      <p className="market-disclaimer"><CircleHelp size={14} /> Prices are in USD. Trading on {APP_NAME} is simulated.</p>
    </div>
  )
}
