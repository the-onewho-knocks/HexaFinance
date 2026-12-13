import api from '../../../services/axios'
import type { PlannedExpense } from '../types'

interface ServerPlan {
  id: string
  user_id: string
  title: string
  amount: string
  note: string
  date: string
  created_at: string
}

export const plannedExpenseApi = {
  list: async (userId: string): Promise<PlannedExpense[]> => {
    const { data } = await api.get<ServerPlan[] | null>(`/users/${userId}/planned-expenses/`)
    return (data ?? []).map((plan) => ({
      id: plan.id, user_id: plan.user_id, category: plan.title, description: plan.note,
      amount: Number(plan.amount), target_date: plan.date, created_at: plan.created_at,
    }))
  },
  create: async (userId: string, plan: Pick<PlannedExpense, 'category' | 'amount' | 'description' | 'target_date'>): Promise<void> => {
    await api.post(`/users/${userId}/planned-expenses/`, {
      title: plan.category, amount: plan.amount, note: plan.description,
      date: new Date(`${plan.target_date}T00:00:00Z`).toISOString(),
    })
  },
  remove: async (userId: string, planId: string): Promise<void> => {
    await api.delete(`/users/${userId}/planned-expenses/${planId}`)
  },
}
