
import type { ResearchResponse } from '../types'
import { Badge } from '../../../components/ui/Badge'
import { Card, CardTitle } from '../../../components/ui/Card'
import { Skeleton } from '../../../components/ui/Skeleton'
import { formatDate } from '../../../lib/formatDate'
import { ResearchCompanyLogo } from './ResearchCompanyLogo'
import { ResearchCompanyPhotos } from './ResearchCompanyPhotos'
import { ResearchPriceChart } from './ResearchPriceChart'

interface ResearchReportProps {
  result: ResearchResponse
}

interface ResearchPoint {
  point?: string
  source?: string
}

type ResearchItem = string | ResearchPoint | null | undefined

const recBadge = {
  BUY: 'success',
  SELL: 'danger',
  HOLD: 'warning',
} as const

// Normalize backend data so React always renders strings.
function normalizeResearchItem(item: ResearchItem) {
  if (typeof item === 'string') {
    return {
      point: item,
      source: null,
    }
  }

  if (!item || typeof item !== 'object') {
    return null
  }

  return {
    point:
      typeof item.point === 'string'
        ? item.point
        : 'No description available',
    source:
      typeof item.source === 'string' && item.source.trim()
        ? item.source
        : null,
  }
}

// Reusable component for strengths, risks, opportunities and red flags.
function ResearchList({
  items,
  color,
}: {
  items?: ResearchItem[]
  color: 'green' | 'red' | 'accent' | 'yellow'
}) {
  const dotColors = {
    green: 'bg-green-500',
    red: 'bg-red-500',
    accent: 'bg-accent',
    yellow: 'bg-yellow-500',
  }

  if (!items || items.length === 0) {
    return (
      <p className="mt-3 text-sm text-gray-500">
        No information available.
      </p>
    )
  }

  return (
    <ul className="mt-3 space-y-3">
      {items.map((item, index) => {
        const normalized = normalizeResearchItem(item)

        if (!normalized) return null

        return (
          <li
            key={index}
            className="flex items-start gap-2 text-sm text-gray-300 leading-relaxed"
          >
            <span
              className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dotColors[color]}`}
            />

            <div className="min-w-0">
              <p>{normalized.point}</p>

              {normalized.source && (
                <p className="mt-1 text-xs text-gray-500">
                  Source: {normalized.source}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export function ResearchReport({ result }: ResearchReportProps) {
  const summaryParagraphs = result.executive_summary.trim().split(/\r?\n\s*\r?\n/).filter(Boolean)
  const sources = { news: 'news', financial: 'financial statements', market: 'market quotes', sec: 'SEC filings' } as const
  const unavailable = Object.entries(sources).flatMap(([key, label]) => {
    const agent = result.agent_outputs?.[key]
    return agent && typeof agent === 'object' && 'error' in agent && agent.error ? [label] : []
  })
  return (
    <div className="research-report space-y-5 animate-fadeIn">

      <header className="research-report-head flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <ResearchCompanyLogo key={result.symbol} symbol={result.symbol} companyName={result.company_name} />

          <div>
            <h2 className="text-xl font-bold text-gray-100">
              {result.company_name}
            </h2>

            <p className="text-sm text-gray-500">
              {result.symbol} &middot; {formatDate(result.created_at)}
              {result.analysis_model ? ` · Model ${result.analysis_model}` : ' · Rule-based analysis'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-gray-500">
              Confidence
            </div>

            <div className="text-2xl font-bold text-gray-100">
              {(
                (Number(result.confidence_score) || 0) * 100
              ).toFixed(0)}%
            </div>
          </div>

          <Badge
            variant={recBadge[result.recommendation]}
            className="text-sm px-3 py-1"
          >
            {result.recommendation}
          </Badge>
        </div>
      </header>

      <nav className="research-jumps" aria-label="Report sections">
        <a href="#research-summary">Overview</a><a href="#research-findings">Findings</a>
        {result.sources?.length > 0 && <a href="#research-sources">Sources ({result.sources.length})</a>}
      </nav>
      {unavailable.length > 0 && (
        <p className="rounded-lg border border-amber-900/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-200" role="status">
          This report has limited coverage. Unavailable sources include {new Intl.ListFormat('en-US').format(unavailable)}.
        </p>
      )}

      {/* Executive Summary */}
      <Card id="research-summary" className="scroll-mt-24">
        <CardTitle className="text-base">
          Executive Summary
        </CardTitle>
        <div className="mt-3 max-w-3xl space-y-3 text-sm leading-relaxed text-gray-300 sm:text-base">
          {summaryParagraphs.length ? summaryParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)
            : <p>No summary available.</p>}
        </div>
      </Card>

      <ResearchPriceChart key={result.symbol} symbol={result.symbol} />

      {/* Strengths, Risks, Opportunities, Red Flags */}
      <div id="research-findings" className="grid scroll-mt-24 grid-cols-1 gap-4 sm:grid-cols-2">

        <Card className="border-green-900/30">
          <CardTitle className="text-sm text-green-400">
            Strengths
          </CardTitle>

          <ResearchList
            items={result.strengths}
            color="green"
          />
        </Card>

        <Card className="border-red-900/30">
          <CardTitle className="text-sm text-red-400">
            Risks
          </CardTitle>

          <ResearchList
            items={result.risks}
            color="red"
          />
        </Card>

        <Card className="border-accent/20">
          <CardTitle className="text-sm text-accent-light">
            Opportunities
          </CardTitle>

          <ResearchList
            items={result.opportunities}
            color="accent"
          />
        </Card>

        <Card className="border-yellow-900/30">
          <CardTitle className="text-sm text-yellow-400">
            Red Flags
          </CardTitle>

          <ResearchList
            items={result.red_flags}
            color="yellow"
          />
        </Card>

      </div>

      {/* Detailed summaries */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

        {result.news_summary && (
          <Card>
            <CardTitle>News Summary</CardTitle>
            <p className="mt-3 text-sm text-gray-300 leading-relaxed">
              {result.news_summary}
            </p>
          </Card>
        )}

        {result.financial_summary && (
          <Card>
            <CardTitle>Financial Summary</CardTitle>
            <p className="mt-3 text-sm text-gray-300 leading-relaxed">
              {result.financial_summary}
            </p>
          </Card>
        )}

        {result.market_summary && (
          <Card>
            <CardTitle>Market Summary</CardTitle>
            <p className="mt-3 text-sm text-gray-300 leading-relaxed">
              {result.market_summary}
            </p>
          </Card>
        )}

        {result.sec_summary && (
          <Card>
            <CardTitle>SEC Summary</CardTitle>
            <p className="mt-3 text-sm text-gray-300 leading-relaxed">
              {result.sec_summary}
            </p>
          </Card>
        )}

      </div>

      {/* Sources */}
      {result.sources && result.sources.length > 0 && (
        <Card id="research-sources" className="scroll-mt-24">
          <CardTitle>Sources</CardTitle>

          <div className="mt-3 flex flex-wrap gap-2">
            {result.sources.map((source, index) => {
              const className = 'rounded-md bg-border px-2.5 py-1 text-xs text-gray-300'
              return source.url && /^https?:\/\//i.test(source.url)
                ? <a key={index} className={`${className} hover:text-accent-light hover:underline`} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                : <span key={index} className={className}>{source.title}</span>
            })}
          </div>
        </Card>
      )}

      <ResearchCompanyPhotos key={`${result.symbol}:${result.company_name}`} symbol={result.symbol} companyName={result.company_name} />

    </div>
  )
}

export function ResearchReportSkeleton() {
  return (
    <div className="space-y-5">

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 rounded-xl" />

          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-36" />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-16 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Skeleton className="aspect-[16/9] rounded-lg" />
        <Skeleton className="aspect-[16/9] rounded-lg" />
        <Skeleton className="aspect-[16/9] rounded-lg" />
        <Skeleton className="aspect-[16/9] rounded-lg" />
      </div>

      <Skeleton className="h-32 rounded-lg" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
        <Skeleton className="h-32 rounded-lg" />
      </div>

    </div>
  )
}
