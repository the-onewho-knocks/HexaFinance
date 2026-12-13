import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { marketApi, type MarketSnapshotQuote } from '../../features/market/api/marketApi'
import { transactionsApi } from '../../features/transactions/api/transactionsApi'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { userApi } from '../../features/user/api/userApi'
import { useQuery } from '../../hooks/useQuery'
import { Card, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { TransactionHistory } from '../../features/transactions/components/TransactionHistory'
import { money, percent } from '../Markets/marketSnapshot'

export default function TradePage() {
  const { token, user } = useAuth()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [symbol, setSymbol] = useState('')
  const [quote, setQuote] = useState<MarketSnapshotQuote | null>(null)
  const [loadingQuote, setLoadingQuote] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [quantity, setQuantity] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [filledOrder, setFilledOrder] = useState('')
  const shares = Number(quantity)
  const validShares = Number.isSafeInteger(shares) && shares > 0 && shares <= 2_147_483_647
  const quoteMatchesSearch = symbol === search.trim().toUpperCase()
  const { data: transactions, error, loading } = useQuery(
    `transactions-${user?.id}`, () => transactionsApi.getTransactions(user!.id), { enabled: !!token && !!user },
  )
  const { data: profile, error: balanceError, loading: loadingBalance } = useQuery(
    `profile-${user?.id}`, () => userApi.getProfile(user!.id), { enabled: !!token && !!user },
  )
  const cash = !balanceError && Number.isFinite(profile?.fake_balance) ? profile!.fake_balance : null
  const estimate = quote && validShares ? Math.round(quote.price * shares * 100) / 100 : null

  useEffect(() => {
    if (!symbol) return
    const controller = new AbortController()
    marketApi.getPrices([symbol], controller.signal).then(([result]) => {
      if (!controller.signal.aborted) setQuote(result ?? null)
    }).catch(() => {
      if (!controller.signal.aborted) setQuote(null)
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingQuote(false)
    })
    return () => controller.abort()
  }, [symbol, attempt])

  function selectSymbol(ticker: string) {
    if (!/^[A-Z0-9][A-Z0-9.^=-]{0,14}$/.test(ticker)) {
      toast.error('Enter a valid stock symbol')
      return
    }
    setSearch(ticker)
    if (ticker === symbol) setAttempt((value) => value + 1)
    setSymbol(ticker)
    setQuote(null)
    setLoadingQuote(true)
    setFilledOrder('')
    setQuantity('')
  }

  async function execute() {
    if (!token || !user || !quote || !quoteMatchesSearch || !validShares || submitting) return
    setSubmitting(true)
    setFilledOrder('')
    try {
      const fill = await transactionsApi.execute(side, symbol, shares)
      setFilledOrder(`Order filled. ${fill.type === 'buy' ? 'Bought' : 'Sold'} ${fill.quantity} ${fill.symbol} at ${money.format(fill.price)} per share · ${money.format(fill.total)} total.`)
      setQuantity('')
    } catch (err) {
      const body = isAxiosError(err) ? err.response?.data : null
      toast.error(typeof body === 'string' && body.trim() ? body.trim() : 'Order could not be confirmed. Check transaction history before retrying.')
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`transactions-${user.id}`] }),
        queryClient.invalidateQueries({ queryKey: [`profile-${user.id}`] }),
        queryClient.invalidateQueries({ queryKey: ['portfolio-valuation', user.id] }),
        queryClient.invalidateQueries({ queryKey: [`dashboard-${user.id}`] }),
        queryClient.invalidateQueries({ queryKey: [`networth-${user.id}`] }),
      ])
      setSubmitting(false)
    }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <header><h1 className="text-3xl font-bold tracking-tight">Paper trading</h1><p className="mt-2 text-sm text-slate-400">Place simulated market orders with a paper balance.</p></header>
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardTitle>Order ticket</CardTitle>
        <form className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(event) => { event.preventDefault(); if (!submitting) selectSymbol(search.trim().toUpperCase()) }}>
          <Input aria-label="Stock ticker" value={search} onChange={(event) => setSearch(event.target.value)} disabled={submitting} placeholder="Symbol, e.g. AAPL" />
          <Button type="submit" className="whitespace-nowrap" disabled={submitting || !search.trim()}>Get quote</Button>
        </form>
        {symbol && <div className="my-4 rounded-md border border-border p-4" role="status">
          <strong>{symbol}</strong>
          {loadingQuote ? <p className="mt-1 text-sm text-slate-400">Fetching quote…</p> : quote ? <>
            <p className="mt-1 text-2xl font-bold">{money.format(quote.price)}</p>
            {quote.change !== undefined && <p className={quote.change < 0 ? 'text-rose-300' : 'text-emerald-300'}>{percent.format(quote.change / 100)} daily change</p>}
            <p className="mt-1 text-xs text-slate-400">{quote.lastTradeTime || 'Quote time unavailable'}{quote.isRealTime === false ? ' · May be delayed' : ''}</p>
          </> : <p className="mt-1 text-sm text-slate-400">A provider quote is unavailable for {symbol}.</p>}
        </div>}
        {!token ? <p className="mt-4 text-sm text-slate-400"><Link className="text-accent-light underline" to="/login">Sign in</Link> to submit a paper order.</p> : quote && <div className="space-y-4">
          <div className="flex gap-2" role="group" aria-label="Order side">
            {(['buy', 'sell'] as const).map((option) => <Button key={option} type="button" variant={side === option ? 'primary' : 'secondary'} aria-pressed={side === option} onClick={() => setSide(option)} disabled={submitting}>{option === 'buy' ? 'Buy' : 'Sell'}</Button>)}
          </div>
          <Input id="paper-shares" label="Whole shares" type="number" min={1} step={1} value={quantity} disabled={submitting} onChange={(event) => setQuantity(event.target.value)} />
          <dl className="space-y-2 border-y border-border py-3 text-sm">
            <div className="flex flex-wrap justify-between gap-x-2"><dt className="text-slate-400">Available paper cash</dt><dd className="tabular-nums">{cash !== null ? money.format(cash) : loadingBalance ? 'Checking…' : 'Unavailable'}</dd></div>
            <div className="flex flex-wrap justify-between gap-x-2"><dt className="text-slate-400">Estimated {side === 'buy' ? 'cost' : 'proceeds'}</dt><dd className="font-semibold tabular-nums">{estimate === null ? '—' : money.format(estimate)}</dd></div>
          </dl>
          {estimate !== null && <p className="text-sm text-slate-400">The final fill uses the quote fetched at execution.</p>}
          {side === 'buy' && estimate !== null && cash !== null && estimate > cash && <p className="text-sm text-amber-200" role="status">Estimated cost exceeds available paper cash.</p>}
          {!quoteMatchesSearch && <p className="text-sm text-slate-400">Get a quote for the new symbol to continue.</p>}
          <Button type="button" disabled={!validShares || !quoteMatchesSearch || submitting || !user} onClick={() => void execute()}>{submitting ? 'Submitting…' : `Market ${side} ${symbol}`}</Button>
        </div>}
        {filledOrder && <p className="mt-4 text-sm text-emerald-300" role="status">{filledOrder}</p>}
      </Card>
      <Card className="min-w-0">
        <CardTitle>Recent fills</CardTitle>
        {!token ? <p className="mt-4 text-sm text-slate-400">Paper trades appear here after you sign in.</p> : error ? <p className="mt-4 text-sm text-rose-300">Transaction history is unavailable.</p> : loading ? <p className="mt-4 text-sm text-slate-400">Loading trades…</p> : transactions?.length ? <div className="mt-4"><TransactionHistory transactions={transactions.slice(0, 5)} /></div> : <p className="mt-4 text-sm text-slate-400">No orders have been filled.</p>}
      </Card>
    </div>
  </div>
}
