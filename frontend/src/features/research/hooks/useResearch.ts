import { useState } from 'react'
import { isAxiosError } from 'axios'
import { researchApi } from '../api/researchApi'
import type { ResearchResponse } from '../types'

export function useResearch(owner: string) {
  const key = 'hexafinance:research:v1:' + owner
  const [reports, setReports] = useState<ResearchResponse[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? '[]')
      return Array.isArray(stored) ? stored.filter(report => report?.symbol && report?.request_id && typeof report.executive_summary === 'string').slice(0, 5) : []
    } catch { return [] }
  })
  const [selected, setSelected] = useState(reports[0]?.symbol)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ symbol: string; message: string } | null>(null)
  async function run(symbol: string) {
    setLoading(true)
    setError(null)
    if (reports.some(report => report.symbol === symbol)) setSelected(symbol)
    try {
      const report = await researchApi.runResearch({ symbol })
      const updated = [report, ...reports.filter(previous => previous.symbol !== report.symbol)].slice(0, 5)
      setReports(updated)
      setSelected(report.symbol)
      try { localStorage.setItem(key, JSON.stringify(updated)) } catch { /* Keep the report available in memory. */ }
    } catch (err) {
      const status = isAxiosError(err) ? err.response?.status : undefined
      const timedOut = isAxiosError(err) && err.code === 'ECONNABORTED'
      const message = timedOut ? 'The report took too long to generate.'
        : status === 429 ? 'Research is receiving too many requests.'
        : !status || status >= 500 ? 'The research service is temporarily unavailable.'
        : 'The research service could not generate a report for this symbol.'
      setError({ symbol, message })
    } finally { setLoading(false) }
  }
  return { run, loading, error, reports, setSelected, result: reports.find(report => report.symbol === selected) }
}
