import NetWorthPage from '../NetWorth/NetWorthPage'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { dashboardApi } from '../../features/dashboard/api/dashboardApi'
import { transactionsApi } from '../../features/transactions/api/transactionsApi'
import { TransactionHistory } from '../../features/transactions/components/TransactionHistory'
import { useQuery } from '../../hooks/useQuery'
import { usePortfolioValuation } from '../../features/portfolio/hooks/usePortfolioValuation'
import { Card, CardTitle } from '../../components/ui/Card'
import { Loader } from '../../components/ui/Loader'
import { money } from '../Markets/marketSnapshot'

export default function DashboardPage() {
  const [selected, setSelected] = useState(0)
  const { user } = useAuth()
  const valuation = usePortfolioValuation(user?.id)
  const { data, error, loading, refetch } = useQuery(`dashboard-${user?.id}`, async () => {
    const [summary, trades] = await Promise.all([
      dashboardApi.getDashboard(user!.id), transactionsApi.getTransactions(user!.id),
    ])
    return { ...summary, trades: trades.slice(0, 5) }
  }, { enabled: Boolean(user) })
  const portfolioValue = valuation.isError ? null : valuation.data?.total ?? null
  const netWorth = data?.cash != null && data.totalExpenses !== null && portfolioValue !== null
    ? data.cash + portfolioValue - data.totalExpenses : null
  const assets = data?.cash != null && portfolioValue !== null ? data.cash + portfolioValue : null
  const allocation = assets !== null && assets > 0 && data?.cash != null ? 100 * data.cash / assets : null
  const metrics = data ? [
    ['Net worth', netWorth, '/dashboard', 'View net worth history', 'Cash and holdings after recorded expenses.'], ['Stock portfolio', portfolioValue, '/portfolio', 'Explore holdings', 'Estimated market value of your holdings.'],
    ['Paper balance', data.cash, '/trade', 'Open order ticket', 'Cash available for your next simulated trade.'], ['Expenses', data.expenses, '/expenses', 'Review expenses', 'Total of the expense records returned for your dashboard.'],
  ] as const : []

  return <div className="mx-auto max-w-6xl space-y-5">
    <header><h1 className="text-3xl font-bold tracking-tight">Account dashboard</h1><p className="mt-2 text-sm text-slate-400">Balances and recent activity for {user?.name || 'your account'}.</p></header>
    {loading ? <Loader /> : error ? <p className="text-sm text-rose-300" role="alert">Could not load the account dashboard.</p> : data && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(([label, value], index) => <button type="button" key={label} aria-pressed={index === selected} onClick={() => setSelected(index)} className="account-metric"><span className="text-sm text-slate-300">{label}</span><span className="mt-2 block break-words text-lg font-bold tabular-nums sm:text-xl">{index < 2 && valuation.isPending ? 'Checking…' : value === null || !Number.isFinite(value) ? 'Unavailable' : money.format(value)}</span></button>)}
      </div>
      {!valuation.isPending && portfolioValue === null && <p className="text-sm text-slate-400" role="status">
        Net worth and portfolio value need a quote for every holding. <Link className="text-accent-light underline" to="/portfolio">Check your holdings</Link>.
      </p>}
      {selected === 0 ? <NetWorthPage canRecalculate={portfolioValue !== null && !valuation.isFetching} onRecalculate={() => void refetch()} /> : <Card variant="solid" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div><CardTitle>{metrics[selected][0]}</CardTitle><p className="mt-1 text-sm text-slate-400">{metrics[selected][4]}</p></div>
          <Link className="market-filter" to={metrics[selected][2]}>{metrics[selected][3]} ↗</Link>
        </div>
        {allocation !== null && allocation >= 0 && allocation <= 100 && <div className="mt-6">
          <div className="mb-2 flex justify-between gap-2 text-xs text-slate-300"><span>Cash allocation</span><span>{Math.round(allocation)}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-600"><div className="h-full bg-accent" style={{width: allocation + '%'}} /></div>
        </div>}
      </Card>}
      {data.trades.length ? <TransactionHistory transactions={data.trades} /> : <Card><CardTitle>Recent fills</CardTitle><p className="mt-3 text-sm text-slate-400">No fills yet. <Link to="/trade" className="text-accent-light underline">Open paper trading</Link></p></Card>}
    </>}
  </div>
}
