import api from '../../../services/axios'

export interface HeatmapItem {
  symbol: string
  name: string
  value: number
  change_pct: number
  source?: string
}

const PAGES_PER_BATCH = 4
const MAX_PAGE = 10_000

async function getHeatmap(page: number, signal: AbortSignal): Promise<HeatmapItem[]> {
  const { data } = await api.get<HeatmapItem[]>('/heatmap/market', { params: { page }, signal, timeout: 17_000 })
  if (!Array.isArray(data)) throw new Error('Invalid heatmap response')
  return data
}

export async function getHeatmapBatch(start: number, signal: AbortSignal) {
  const pages = Math.min(PAGES_PER_BATCH, MAX_PAGE - start + 1)
  const results = await Promise.allSettled(
    Array.from({ length: pages }, (_, index) => getHeatmap(start + index, signal)),
  )
  const items: HeatmapItem[] = []
  for (const [index, result] of results.entries()) {
    if (result.status === 'rejected') {
      if (index === 0) throw result.reason
      // Resume at the failed page so a retry can't skip symbols.
      return { items, nextPage: start + index }
    }
    if (result.value.length === 0) return { items, nextPage: undefined }
    items.push(...result.value)
  }
  const nextPage = start + pages
  return { items, nextPage: nextPage <= MAX_PAGE ? nextPage : undefined }
}
