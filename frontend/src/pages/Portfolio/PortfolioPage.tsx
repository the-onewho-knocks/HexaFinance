import { Link } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { usePortfolioValuation } from '../../features/portfolio/hooks/usePortfolioValuation'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { money } from '../Markets/marketSnapshot'

export default function PortfolioPage() {
  const { user } = useAuth()
  const { data, isError, isPending, isFetching, refetch } = usePortfolioValuation(user?.id)

  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-tight">Current positions</h2><Link className="text-sm text-accent-light underline" to="/trade">Paper trading</Link></header>
    <Card>
      {isPending ? <Loader /> : isError || !data ? <div className="flex flex-wrap items-center gap-3" role="alert">
        <p className="text-sm text-rose-300">Could not load portfolio holdings.</p>
        <Button size="sm" variant="secondary" disabled={isFetching} onClick={() => void refetch()}>Retry</Button>
      </div> : <>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div aria-live="polite">
            <p className="text-sm text-slate-400">Total market value</p>
            <p className="mt-1 text-xl font-bold tabular-nums">{data.total === null ? 'Unavailable' : money.format(data.total)}</p>
            {data.missing > 0 && <p className="mt-1 text-sm text-slate-400">Missing quotes for {data.missing} of {data.positions.length} positions.</p>}
          </div>
          {data.positions.length > 0 && <Button size="sm" variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
            {isFetching ? 'Refreshing…' : 'Refresh quotes'}
          </Button>}
        </div>
        {data.positions.length === 0 ? <p className="mt-4 text-sm text-slate-400">No holdings yet.</p> :
          <div className="mt-4 overflow-x-auto" role="region" aria-label="Portfolio positions" tabIndex={0}>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-400"><tr>{['Symbol','Shares','Average cost','Provider price','Market value'].map(label =>
                <th scope="col" key={label} className="whitespace-nowrap px-2 py-3">{label}</th>,
              )}</tr></thead>
              <tbody>{data.positions.map(holding => <tr className="border-t border-border" key={holding.id}>
                <th scope="row" className="px-2 py-3">{holding.stock_symbol}</th>
                <td className="px-2 py-3">{holding.quantity}</td>
                <td className="px-2 py-3">{money.format(holding.avg_price)}</td>
                <td className="px-2 py-3">
                  {holding.quote ? <>
                    {money.format(holding.quote.price)}
                    <span className="block text-xs text-slate-400">{holding.quote.lastTradeTime || 'Quote time unavailable'}</span>
                    {holding.quote.isRealTime === false && <span className="block text-xs text-slate-400">May be delayed</span>}
                  </> : 'Unavailable'}
                </td>
                <td className="px-2 py-3">{holding.marketValue === null ? '—' : money.format(holding.marketValue)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
      </>}
    </Card>
  </div>
}
