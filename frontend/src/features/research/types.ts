
export interface ResearchRequest {
  symbol: string
  user_id?: string
  deep_analysis?: boolean
}

export interface Source {
  type: string
  title: string
  url?: string
  published_at?: string
}

// A research point can be a plain string or a structured object.
export interface ResearchPoint {
  point: string
  source?: string
}

export type ResearchItem = string | ResearchPoint

export interface ResearchResponse {
  request_id: string
  symbol: string
  company_name: string

  executive_summary: string
  analysis_model?: string | null
  investment_thesis: string

  recommendation: 'BUY' | 'SELL' | 'HOLD'
  confidence_score: number

  news_summary: string
  financial_summary: string
  market_summary: string
  sec_summary: string
  memory_summary: string

  key_metrics: Record<string, unknown>

  // Supports both old and new backend response formats.
  strengths: ResearchItem[]
  risks: ResearchItem[]
  opportunities: ResearchItem[]
  red_flags: ResearchItem[]

  sources: Source[]

  agent_outputs: Record<string, unknown>
  errors: string[]

  created_at: string
}
