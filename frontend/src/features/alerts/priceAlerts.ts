import { queryOptions } from '@tanstack/react-query'
import { toast } from 'sonner'
import api from '../../services/axios'

export type Direction = 'above' | 'below'
export interface AlertInput {
  symbol: string
  direction: Direction
  threshold: string
}

export interface PriceAlert extends AlertInput {
  id: string
  created_at: string
  triggered_at: string | null
  triggered_price: string | null
}

export const alertPrice = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4,
})

const alertPath = (userId: string) => `/users/${userId}/alerts`

export function priceAlertsQuery(userId: string) {
  return queryOptions({
    queryKey: ['price-alerts', userId],
    queryFn: async ({ signal }) => {
      const { data } = await api.get<PriceAlert[]>(`${alertPath(userId)}/`, { signal, timeout: 8000 })
      return data
    },
    enabled: Boolean(userId),
  })
}

export async function createPriceAlert(userId: string, input: AlertInput) {
  await api.post(`${alertPath(userId)}/`, input, { timeout: 8000 })
}

export async function deletePriceAlert(userId: string, alertId: string) {
  await api.delete(`${alertPath(userId)}/${alertId}`, { timeout: 8000 })
}

export async function checkPriceAlerts(userId: string, signal?: AbortSignal) {
  const { data } = await api.post<PriceAlert[]>(`${alertPath(userId)}/check`, {}, { signal, timeout: 20_000 })
  return data
}

export function notifyPriceAlerts(alerts: PriceAlert[]) {
  for (const alert of alerts) {
    toast.success(`${alert.symbol} reached ${alertPrice.format(Number(alert.triggered_price))}`, {
      id: alert.id,
      description: `Target ${alert.direction === 'above' ? 'at or above' : 'at or below'} ${alertPrice.format(Number(alert.threshold))}`,
    })
  }
}
