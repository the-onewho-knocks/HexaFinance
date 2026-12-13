import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/hooks/useAuth'
import { checkPriceAlerts, notifyPriceAlerts, priceAlertsQuery } from './priceAlerts'

export function PriceAlertMonitor() {
  const { token, user } = useAuth()
  const userId = token ? user?.id ?? '' : ''
  const cache = useQueryClient()
  const { data } = useQuery(priceAlertsQuery(userId))
  const active = data?.some((alert) => !alert.triggered_at) ?? false

  useEffect(() => {
    if (!userId || !active) return
    const controller = new AbortController()
    let pending = false

    async function check() {
      if (pending || document.hidden) return
      pending = true
      try {
        const triggered = await checkPriceAlerts(userId, controller.signal)
        if (!controller.signal.aborted && triggered.length) {
          notifyPriceAlerts(triggered)
          void cache.invalidateQueries({ queryKey: priceAlertsQuery(userId).queryKey })
        }
      } catch {
        // The page offers a retry. Keep background polling quiet during provider outages.
      } finally {
        pending = false
      }
    }

    void check()
    const timer = window.setInterval(() => { void check() }, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      controller.abort()
    }
  }, [active, cache, userId])

  return null
}
