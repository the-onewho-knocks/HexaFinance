import { useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { Bell, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { Card, CardTitle } from '../../components/ui/Card'
import { Dialog } from '../../components/ui/Dialog'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { alertPrice, checkPriceAlerts, createPriceAlert, deletePriceAlert, notifyPriceAlerts, priceAlertsQuery, type AlertInput, type Direction } from '../../features/alerts/priceAlerts'
import { APP_NAME } from '../../lib/constants'

const directions = [
  { value: 'above', label: 'At or above' },
  { value: 'below', label: 'At or below' },
]

export default function AlertsPage() {
  const { user } = useAuth()
  const userId = user?.id ?? ''
  const [params] = useSearchParams()
  const [symbol, setSymbol] = useState(() => params.get('symbol')?.toUpperCase() ?? '')
  const [direction, setDirection] = useState<Direction>('above')
  const [threshold, setThreshold] = useState('')
  const [removeId, setRemoveId] = useState<string | null>(null)
  const cache = useQueryClient()
  const query = priceAlertsQuery(userId)
  const { data, isPending, isError, refetch } = useQuery(query)
  const refresh = () => cache.invalidateQueries({ queryKey: query.queryKey })
  const pendingCount = data?.filter((alert) => !alert.triggered_at).length ?? 0
  const [filter, setFilter] = useState('All')
  const listed = (data ?? []).filter(alert => filter === 'All' || (filter === 'Triggered') === Boolean(alert.triggered_at))
  const ticker = symbol.trim().toUpperCase()
  const valid = /^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(ticker) && /^[0-9]{1,10}(\.[0-9]{1,4})?$/.test(threshold) && Number(threshold) > 0

  const save = useMutation({
    mutationFn: (input: AlertInput) => createPriceAlert(userId, input),
    onSuccess: () => { setThreshold(''); toast.success('Price alert saved'); return refresh() },
    onError: (error) => {
      const detail: unknown = isAxiosError(error) ? error.response?.data : undefined
      toast.error(typeof detail === 'string' && detail.length < 200 ? detail.trim() : 'Could not save the price alert')
    },
  })
  const remove = useMutation({
    mutationFn: (id: string) => deletePriceAlert(userId, id),
    onSuccess: () => { setRemoveId(null); return refresh() },
    onError: () => toast.error('Could not remove the price alert'),
  })
  const check = useMutation({
    mutationFn: () => checkPriceAlerts(userId),
    onSuccess: (triggered) => {
      if (triggered.length) notifyPriceAlerts(triggered)
      else toast.info('No new alerts triggered')
      return refresh()
    },
    onError: () => toast.error('Could not check prices. Try again shortly.'),
  })

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Price alerts</h1>
        <p className="mt-2 max-w-xl text-sm text-slate-400">Get a one-time notification in {APP_NAME} when a provider quote reaches your target. Checks run every minute while {APP_NAME} is open and visible.</p>
      </div>
      <Button type="button" variant="secondary" disabled={!pendingCount || check.isPending} onClick={() => check.mutate()}>{check.isPending ? 'Checking…' : 'Check prices now'}</Button>
    </header>
    <Card variant="solid">
      <CardTitle>New alert</CardTitle>
      <form className="mt-4 grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={(event) => {
        event.preventDefault()
        if (valid && !save.isPending) save.mutate({ symbol: ticker, direction, threshold })
      }}>
        <Input label="Stock symbol" value={symbol} onChange={(event) => setSymbol(event.target.value)} placeholder="AAPL" maxLength={15} required />
        <Select label="Trigger when price is" options={directions} value={direction} onChange={(event) => setDirection(event.target.value as Direction)} />
        <Input label="Target price (USD)" type="text" inputMode="decimal" value={threshold} onChange={(event) => setThreshold(event.target.value.trim())} placeholder="200.00" maxLength={15} required />
        <Button type="submit" disabled={!valid || save.isPending} className="whitespace-nowrap">{save.isPending ? 'Saving…' : 'Create alert'}</Button>
      </form>
    </Card>
    <Card variant="solid">
      <div className="flex flex-wrap items-center justify-between gap-3"><CardTitle>Your alerts</CardTitle>
        <div className="flex flex-wrap gap-1">{(['All','Watching','Triggered'] as const).map(label => <button key={label} className="market-filter" aria-pressed={filter === label} onClick={() => setFilter(label)}>{label} <span className="tabular-nums">{data ? label === 'All' ? data.length : label === 'Watching' ? pendingCount : data.length - pendingCount : '—'}</span></button>)}</div>
      </div>
      {isPending ? <p role="status" className="mt-4 text-sm text-slate-400">Loading alerts…</p> : isError ? <p role="alert" className="mt-4 text-sm text-rose-300">Could not load alerts. <button type="button" className="cursor-pointer underline" onClick={() => void refetch()}>Try again</button></p> : listed.length ? (
        <ul className="mt-3 divide-y divide-border">
          {listed.map((alert) => <li key={alert.id} className="flex flex-wrap items-center gap-3 py-3">
            <Bell size={17} className={alert.triggered_at ? 'text-emerald-300' : 'text-accent-light'} aria-hidden="true" />
            <div className="min-w-32 flex-1">
              <p className="font-semibold">{alert.symbol}</p>
              <p className="text-xs text-slate-400">{directions.find((item) => item.value === alert.direction)?.label} {alertPrice.format(Number(alert.threshold))}</p>
            </div>
            <div className="text-sm">
              {alert.triggered_at ? <p className="text-emerald-300">Triggered at {alertPrice.format(Number(alert.triggered_price))}</p> : <p className="text-slate-300">Watching</p>}
              {alert.triggered_at && <time dateTime={alert.triggered_at} className="text-xs text-slate-400">{new Date(alert.triggered_at).toLocaleString()}</time>}
            </div>
            <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${alert.symbol} alert`} onClick={() => setRemoveId(alert.id)}><Trash2 size={16} /></Button>
          </li>)}
        </ul>
      ) : <p className="mt-4 text-sm text-slate-400">{filter === 'All' ? 'No price alerts yet.' : filter === 'Watching' ? 'No alerts are watching prices.' : 'No alerts have triggered yet.'}</p>}
    </Card>
    <Dialog open={Boolean(removeId)} title="Remove price alert" message="This alert will be removed from your account." variant="danger" confirmLabel="Remove" onClose={() => setRemoveId(null)}
      onConfirm={() => { if (removeId && !remove.isPending) remove.mutate(removeId) }} />
  </div>
}
