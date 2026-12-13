import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import api from '../../../services/axios'
import { AreaChart } from '../../../components/charts/AreaChart'
import { Card } from '../../../components/ui/Card'
import { Skeleton } from '../../../components/ui/Skeleton'

export function ResearchPriceChart({symbol}: {symbol: string}) {
  const [period, setPeriod] = useState('3m')
  const {data, isPending, isError} = useQuery({
    queryKey: ['research-prices', symbol, period],
    queryFn: async ({signal}) => {
      const response = await api.get<{date:string;close:number}[]>(`/history/${encodeURIComponent(symbol)}`, {params:{period}, signal, timeout:17000})
      const closes = new Map<string,number>()
      for (const row of response.data) {
        const date = row.date.slice(0,10)
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(row.close)) closes.set(date,row.close)
      }
      return [...closes].sort(([a],[b]) => a.localeCompare(b)).map(([time,value]) => ({time,value}))
    },
  })
  return <Card className="mb-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-semibold">{symbol} · Daily closing price</h2>
      <div role="group" aria-label="Price chart range" className="flex gap-1">
        {['1m','3m','6m','1y'].map(range => <button className="market-filter" key={range} aria-pressed={range === period} onClick={() => setPeriod(range)}>{range.toUpperCase()}</button>)}
      </div>
    </div>
    {isPending ? <Skeleton className="h-60" /> : isError || !data?.length ? <p role="status">Price history is unavailable for {symbol}.</p> : <AreaChart data={data} height={250} color="#e03fd8" />}
    <Link className="mt-3 inline-block text-sm text-accent-light" to={'/history?symbol=' + encodeURIComponent(symbol)}>Full price history ↗</Link>
  </Card>
}
