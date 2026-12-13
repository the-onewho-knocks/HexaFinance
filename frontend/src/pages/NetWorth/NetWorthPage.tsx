import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { networthApi } from '../../features/networth/api/networthApi'
import { NetWorthChart } from '../../features/networth/components/NetWorthChart'
import { NetWorthHistoryTable } from '../../features/networth/components/NetWorthHistory'
import { BreakdownCard } from '../../features/networth/components/BreakdownCard'
import { RecalculateButton } from '../../features/networth/components/RecalculateButton'
import { useQuery } from '../../hooks/useQuery'
import { Loader } from '../../components/ui/Loader'
import { Card } from '../../components/ui/Card'

export default function NetWorthPage({ canRecalculate, onRecalculate }: { canRecalculate: boolean; onRecalculate: () => void }) {
  const { user } = useAuth()
  const { data, error, loading, refetch } = useQuery(`networth-${user?.id}`, async () => {
    const [history, breakdown] = await Promise.all([networthApi.getHistory(user!.id), networthApi.getBreakdown(user!.id)])
    return { history, breakdown }
  }, { enabled: Boolean(user) })
  const recalculation = useMutation({
    mutationFn: () => networthApi.recalculate(user!.id),
    onSuccess: () => { void refetch(); onRecalculate() },
    onError: () => toast.error('Could not recalculate net worth'),
  })
  const dailyHistory = new Map<string, { date: string; value: number }>()
  for (const row of data?.history ?? []) {
    const date = row.date.slice(0, 10)
    if (!dailyHistory.has(date)) dailyHistory.set(date, { ...row, date })
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Net worth details</h2>
      {user && <RecalculateButton disabled={!canRecalculate} loading={recalculation.isPending} onClick={() => recalculation.mutate()} />}
    </header>
    {loading ? <Loader /> : error ? <p className="text-sm text-rose-300" role="alert">Could not load net worth.</p> : <>
      {data?.breakdown && <div className="space-y-2">
        <p className="text-sm text-slate-400">Last saved breakdown</p>
        <BreakdownCard breakdown={data.breakdown} />
      </div>}
      {dailyHistory.size > 1 && <NetWorthChart history={[...dailyHistory.values()].reverse()} />}
      <Card>
        <h2 className="mb-3 text-sm font-medium text-gray-300">History</h2>
        {data?.history.length ? <NetWorthHistoryTable history={data.history} /> : <p className="text-sm text-slate-400">Calculate net worth to create your first snapshot.</p>}
      </Card>
    </>}
  </div>
}
