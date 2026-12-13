import { useAuth } from '../../features/auth/hooks/useAuth'
import { transactionsApi } from '../../features/transactions/api/transactionsApi'
import { TransactionHistory } from '../../features/transactions/components/TransactionHistory'
import { useQuery } from '../../hooks/useQuery'
import { Loader } from '../../components/ui/Loader'

export default function TransactionsPage() {
  const { user } = useAuth()
  const { data, loading, error } = useQuery(`transactions-${user?.id}`, () => transactionsApi.getTransactions(user!.id), { enabled: Boolean(user) })
  return <div className="mx-auto max-w-6xl space-y-5">
    <h2 className="text-lg font-semibold tracking-tight">Trading activity</h2>
    {loading ? <Loader /> : error ? <p className="text-sm text-rose-300" role="alert">Could not load transactions.</p> : data?.length ? <TransactionHistory transactions={data} /> : <p className="text-sm text-slate-400">No transactions yet.</p>}
  </div>
}
