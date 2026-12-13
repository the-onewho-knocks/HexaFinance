import api from '../../../services/axios'

interface DashboardResponse {
  networth: { cash_balance: string; total_expenses: string } | null
  expenses: { amount: string }[] | null
}

export const dashboardApi = {
  getDashboard: async (userId: string) => {
    const { data } = await api.get<DashboardResponse>(`/dashboard/${userId}`)
    return {
      cash: data.networth ? Number(data.networth.cash_balance) : null,
      totalExpenses: data.networth ? Number(data.networth.total_expenses) : null,
      expenses: (data.expenses ?? []).reduce((total, row) => total + Number(row.amount), 0),
    }
  },
}
