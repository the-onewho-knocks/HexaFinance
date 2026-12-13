import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Activity, ArrowRight, Search } from 'lucide-react'
import './history.css'
import { AreaChart } from '../../components/charts/AreaChart'
import api from '../../services/axios'

interface HistoricalPrice { date: string; close: number }

export default function HistoryPage() {
  const [params, setParams] = useSearchParams()
  const requested = params.get('symbol')?.trim().toUpperCase() || 'SPY'
  return <HistoryView key={requested} requested={requested} onSearch={symbol => setParams({ symbol })} />
}

function HistoryView({ requested, onSearch }: { requested: string; onSearch: (symbol: string) => void }) {
  const [symbol, setSymbol] = useState(requested)
  const [range, setRange] = useState('Max')
  const query = useQuery({
    queryKey: ['price-history', requested],
    enabled: Boolean(requested),
    queryFn: async ({ signal }) => {
      const { data } = await api.get<HistoricalPrice[]>(`/history/${encodeURIComponent(requested)}`, { params: { period: 'max' }, timeout: 17_000, signal })
      return data
    },
  })
  const history = query.data
  const loading = query.isFetching
  const error = query.isError ? 'Price history is unavailable for this symbol.' : history && !history.length ? 'No history found for this symbol.' : ''
  const chartData = useMemo(() => [...new Map((history ?? []).flatMap(({ date, close }) => {
    const time = date.slice(0, 10)
    return /^\d{4}-\d{2}-\d{2}$/.test(time) && Number.isFinite(close) ? [[time, { time, value: close }] as const] : []
  })).values()].sort((a, b) => a.time.localeCompare(b.time)), [history])

  const end = chartData.at(-1)?.time
  const cutoff = new Date(end ?? '1970-01-01')
  const months: Record<string, number> = { '1M': 1, '6M': 6, '1Y': 12, '5Y': 60 }
  cutoff.setUTCMonth(cutoff.getUTCMonth() - (months[range] ?? 0))
  const startDate = cutoff.toISOString().slice(0, 10)
  const visible = useMemo(() => range === 'Max' ? chartData : chartData.filter(point => point.time >= startDate), [range, chartData, startDate])

  const first = visible[0]?.value
  const last = visible.at(-1)?.value
  const change = first && last !== undefined ? (last / first - 1) * 100 : undefined
  const lineColor = change === undefined || change >= 0 ? '#48d5aa' : '#ff8293'
  const price = (value: number) => value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })
  return <div className="history-workspace">
    <header className="history-heading">
      <div><div className="history-kicker"><Activity size={15} /> Historical prices</div><h1>Price history</h1></div>
      <form role="search" onSubmit={event => {
        event.preventDefault()
        const next = symbol.trim().toUpperCase()
        if (next === requested) void query.refetch()
        else if (next) onSearch(next)
      }}>
        <Search size={17} aria-hidden="true" />
        <input aria-label="Stock symbol" value={symbol} placeholder="Search symbol" onChange={event => setSymbol(event.target.value)} />
        <button aria-label="View history" disabled={!symbol.trim()}><ArrowRight size={18} /></button>
      </form>
    </header>
    <nav className="history-symbols" aria-label="Quick symbol selection">
      {Array.from(new Set(['SPY','AAPL','NVDA','MSFT',requested])).map(ticker =>
        <button key={ticker} aria-pressed={ticker === requested} onClick={() => onSearch(ticker)}>{ticker}</button>)}
    </nav>
    <section className="history-panel" aria-labelledby="history-instrument">
      <div className="history-toolbar">
        <div><h2 id="history-instrument">{requested} <small>Daily closes</small></h2>
          {last !== undefined && <div className="history-quote"><strong>{price(last)}</strong>
            {change !== undefined && <span style={{color:lineColor}}>{change >= 0 ? '+' : ''}{change.toFixed(2)}% <small>over selected range</small></span>}
          </div>}
        </div>
        <div className="history-ranges" role="group" aria-label="History range">
          {['1M','6M','1Y','5Y','Max'].map(option => <button key={option} aria-pressed={range === option} onClick={() => setRange(option)}>{option}</button>)}
        </div>
      </div>
      {visible.length > 0 ? <>
        <AreaChart data={visible} color={lineColor} height={380} />
        <dl className="history-stats">
          <div><dt>Period</dt><dd>{visible[0].time} – {end}</dd></div>
          <div><dt>Sessions</dt><dd>{visible.length.toLocaleString()}</dd></div>
          <div><dt>Lowest close</dt><dd>{price(Math.min(...visible.map(row => row.value)))}</dd></div>
          <div><dt>Highest close</dt><dd>{price(Math.max(...visible.map(row => row.value)))}</dd></div>
        </dl>
      </> : <p role="status" className="history-message">{error || (loading ? 'Loading daily prices…' : 'No daily closes available.')}</p>}
    </section>
  </div>
}
