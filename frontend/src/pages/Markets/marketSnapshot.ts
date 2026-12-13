export const indices = [
  { symbol: 'SPY', name: 'S&P 500', label: 'S&P 500 ETF', price: 598.73, change: 0.84, volume: 41_730_000, color: '#4d8ef7' },
  { symbol: 'QQQ', name: 'Nasdaq 100', label: 'Nasdaq 100 ETF', price: 521.48, change: 1.26, volume: 32_190_000, color: '#aa8bf8' },
  { symbol: 'DIA', name: 'Dow Jones', label: 'Dow Jones ETF', price: 427.36, change: -0.18, volume: 3_840_000, color: '#f7af63' },
  { symbol: 'IWM', name: 'Russell 2000', label: 'Russell 2000 ETF', price: 213.94, change: 0.52, volume: 23_660_000, color: '#6bcacc' },
]

export const stocks = [
  { symbol: 'NVDA', name: 'NVIDIA', label: 'Technology', price: 132.64, change: 3.24, volume: 182_430_000, color: '#9ed448' },
  { symbol: 'AAPL', name: 'Apple', label: 'Technology', price: 232.41, change: 0.68, volume: 48_620_000, color: '#c6d4e2' },
  { symbol: 'MSFT', name: 'Microsoft', label: 'Technology', price: 415.28, change: 1.12, volume: 24_180_000, color: '#72adfb' },
  { symbol: 'AMZN', name: 'Amazon', label: 'Consumer cyclical', price: 208.56, change: 1.86, volume: 39_840_000, color: '#f9b363' },
  { symbol: 'TSLA', name: 'Tesla', label: 'Consumer cyclical', price: 268.93, change: -2.38, volume: 96_120_000, color: '#f3868e' },
  { symbol: 'META', name: 'Meta Platforms', label: 'Communication', price: 618.70, change: -0.42, volume: 16_530_000, color: '#87a7fd' },
  { symbol: 'GOOGL', name: 'Alphabet', label: 'Communication', price: 174.26, change: 0.91, volume: 28_960_000, color: '#b7a0f7' },
]

export type MarketInstrument = (typeof stocks)[number]
export const instruments = [...indices, ...stocks]
export const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 })
export const percent = new Intl.NumberFormat('en-US', { style: 'percent', signDisplay: 'exceptZero', minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const ranges = ['1D', '1W', '1M', '3M', '1Y'] as const
export type MarketRange = (typeof ranges)[number]

const intraday = [0, .09, .05, .17, .12, .27, .25, .44, .43, .35, .38, .57, .66, .64, .57, .61, .72, .66, .83, .79, .91, .85, .92, 1, .94, 1.07, 1]
const rangeScale = { '1D': 1, '1W': 2.8, '1M': 4.5, '3M': 8, '1Y': 15 }
const session = Date.UTC(2025, 2, 7, 16)
const days = { '1D': 0, '1W': 7, '1M': 30, '3M': 90, '1Y': 365 }
const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Fixed examples keep charts consistent across reloads, with the final point matching the displayed sample quote.
export function sampleHistory(instrument: MarketInstrument, range: MarketRange) {
  const last = intraday.length - 1
  const movement = instrument.price - instrument.price / (1 + instrument.change * rangeScale[range] / 100)
  return intraday.map((point, i) => {
    const minutes = 9 * 60 + 30 + i * 15
    const clock = `${Math.floor(minutes / 60) > 12 ? Math.floor(minutes / 60) - 12 : Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}${minutes >= 720 ? 'p' : 'a'}`
    return {
      time: range === '1D' ? clock : monthDay.format(session - (1 - i / last) * days[range] * 86400000),
      price: Number((instrument.price + movement * (point - 1)).toFixed(2)),
    }
  })
}
