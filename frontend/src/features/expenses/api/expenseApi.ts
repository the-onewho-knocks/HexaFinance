import api from '../../../services/axios'
import type { Expense } from '../types'

export const expenseApi = {
  list: async (userId: string): Promise<Expense[]> => {
    const { data } = await api.get<(Omit<Expense, 'amount'> & { amount: string })[] | null>(`/users/${userId}/expenses/`)
    return (data ?? []).map((expense) => ({ ...expense, amount: Number(expense.amount) }))
  },
  add: async (userId: string, payload: Pick<Expense, 'category' | 'amount' | 'description' | 'date'>): Promise<void> => {
    await api.post(`/users/${userId}/expenses/`, payload)
  },
  remove: async (userId: string, expenseId: string): Promise<void> => {
    await api.delete(`/users/${userId}/expenses/${expenseId}`)
  },
  getTotal: async (userId: string): Promise<number> => {
    const { data } = await api.get<{ total_expenses: string }>(`/users/${userId}/expenses/total`)
    return Number(data.total_expenses)
  },
}
