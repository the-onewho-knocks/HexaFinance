import api from '../../../services/axios'
import type { NetWorthEntry, NetWorthBreakdown } from '../types'

interface ServerSnapshot { total: number; created_at: string }
interface ServerBreakdown {
  portfolio_value: string
  cash_balance: string
  total_expenses: string
  current_net_worth: string
}

export const networthApi = {
  getHistory: async (userId: string): Promise<NetWorthEntry[]> => {
    const { data } = await api.get<ServerSnapshot[] | null>(`/users/${userId}/networth/history`)
    return (data ?? []).map((row) => ({ date: row.created_at, value: row.total }))
  },
  getBreakdown: async (userId: string): Promise<NetWorthBreakdown | null> => {
    const { data } = await api.get<ServerBreakdown | null>(`/users/${userId}/networth/breakdown`)
    if (!data) return null
    const cash = Number(data.cash_balance)
    const portfolio = Number(data.portfolio_value)
    const expenses = Number(data.total_expenses)
    return {
      assets: cash + portfolio, liabilities: expenses, networth: Number(data.current_net_worth),
      categories: [{ label: 'Paper balance', value: cash }, { label: 'Stock portfolio', value: portfolio }, { label: 'Expenses', value: -expenses }],
    }
  },
  recalculate: async (userId: string): Promise<void> => {
    await api.post(`/users/${userId}/networth/recalculate`)
  },
}
