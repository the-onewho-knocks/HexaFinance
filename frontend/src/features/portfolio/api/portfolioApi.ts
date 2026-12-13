import api from '../../../services/axios'

interface Holding {
  id: string
  stock_symbol: string
  quantity: number
  avg_price: number
}

export const portfolioApi = {
  getHoldings: async (userId: string, signal?: AbortSignal): Promise<Holding[]> => {
    const { data } = await api.get<Holding[] | null>(`/portfolio/${userId}`, { signal })
    return data ?? []
  },
}
