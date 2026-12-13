import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { plannedExpenseApi } from '../../features/plannedExpenses/api/plannedExpenseApi'
import { useMutation } from '@tanstack/react-query'
import { DeletePlanDialog } from '../../features/plannedExpenses/components/DeletePlanDialog'
import { AddPlanModal } from '../../features/plannedExpenses/components/AddPlanModal'
import { PlannedExpenseTable } from '../../features/plannedExpenses/components/PlannedExpenseTable'
import { useQuery } from '../../hooks/useQuery'
import { Button } from '../../components/ui/Button'
import { Loader } from '../../components/ui/Loader'
import { Card } from '../../components/ui/Card'

export default function PlannedExpensesPage() {
  const { user } = useAuth()
  const [adding, setAdding] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const { data, error, loading, refetch } = useQuery(`plans-${user?.id}`, () => plannedExpenseApi.list(user!.id), { enabled: Boolean(user) })
  const deletePlan = useMutation({
    mutationFn: (id: string) => plannedExpenseApi.remove(user!.id, id),
    onSuccess: () => { setPendingDelete(null); void refetch() },
    onError: () => toast.error('Could not delete the plan'),
  })
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Planned expenses</h2>
      <Button type="button" disabled={!user} onClick={() => setAdding(true)}>Add plan</Button>
    </header>
    {loading ? <Loader /> : error ? <p className="text-sm text-rose-300" role="alert">Could not load planned expenses.</p> : <Card>
      <PlannedExpenseTable plans={data ?? []} onDelete={setPendingDelete} />
    </Card>}
    <DeletePlanDialog open={pendingDelete !== null} onClose={() => setPendingDelete(null)} onConfirm={() => {
      if (pendingDelete && !deletePlan.isPending) deletePlan.mutate(pendingDelete)
    }} />
    <AddPlanModal open={adding} onClose={() => setAdding(false)} onCreate={async (payload) => {
      try { await plannedExpenseApi.create(user!.id, payload); void refetch(); return true }
      catch { toast.error('Could not save the plan'); return false }
    }} />
  </div>
}
