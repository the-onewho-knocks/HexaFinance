import { useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { expenseApi } from '../../features/expenses/api/expenseApi'
import { AddExpenseModal } from '../../features/expenses/components/AddExpenseModal'
import { ExpenseSummaryView } from '../../features/expenses/components/ExpenseSummary'
import { ExpenseTable } from '../../features/expenses/components/ExpenseTable'
import { useQuery } from '../../hooks/useQuery'
import { Loader } from '../../components/ui/Loader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'

export default function ExpensesPage() {
  const { user } = useAuth()
  const [adding, setAdding] = useState(false)
  const { data, error, loading, refetch } = useQuery(`expenses-${user?.id}`, () => expenseApi.list(user!.id), { enabled: Boolean(user) })
  const byCategory = new Map<string, { category: string; total: number; count: number }>()
  for (const expense of data ?? []) {
    const category = byCategory.get(expense.category) ?? { category: expense.category, total: 0, count: 0 }
    category.total += expense.amount
    category.count += 1
    byCategory.set(expense.category, category)
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold tracking-tight">Recorded expenses</h2>
      <Button type="button" disabled={!user} onClick={() => setAdding(true)}>Add expense</Button>
    </header>
    {loading ? <Loader /> : error ? <p className="text-sm text-rose-300" role="alert">Could not load expenses.</p> : data?.length ? <>
      <ExpenseSummaryView byCategory={[...byCategory.values()]} total={data.reduce((total, expense) => total + expense.amount, 0)} />
      <Card><ExpenseTable expenses={data} /></Card>
    </> : <Card><p className="text-sm text-slate-400">No expenses recorded yet.</p></Card>}
    <AddExpenseModal open={adding} onClose={() => setAdding(false)} onAdd={async (payload) => {
      try { await expenseApi.add(user!.id, payload); void refetch(); return true }
      catch { toast.error('Could not save the expense'); return false }
    }} />
  </div>
}
