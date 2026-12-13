import api from '../../../services/axios'
import type { Transaction } from '../types'

type TradeSide = Transaction['type']
type ServerTransaction = Omit<Transaction, 'type' | 'timestamp' | 'quantity' | 'price' | 'total'> & {
  side: TradeSide
  created_at: string
  quantity: string
  price: string
  total: string
}

function normalize(row: ServerTransaction): Transaction {
  return {
    id: row.id, user_id: row.user_id, symbol: row.symbol, type: row.side, timestamp: row.created_at,
    quantity: Number(row.quantity), price: Number(row.price), total: Number(row.total),
  }
}

export const transactionsApi = {
  getTransactions: async (userId: string): Promise<Transaction[]> => {
    const { data } = await api.get<ServerTransaction[]>(`/transactions/${userId}`)
    return (data ?? []).map(normalize)
  },
  execute: async (side: TradeSide, symbol: string, quantity: number): Promise<Transaction> => {
    const { data } = await api.post<{ transaction: ServerTransaction }>(`/transactions/${side}`, {
      symbol, quantity: String(quantity),
    })
    return normalize(data.transaction)
  },
}
