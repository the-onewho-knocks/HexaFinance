import { useState } from 'react'
import { FlaskConical, Search } from 'lucide-react'
import { ResearchReport, ResearchReportSkeleton } from '../../features/research/components/ResearchReport'
import { ResearchCompanyLogo } from '../../features/research/components/ResearchCompanyLogo'
import { useResearch } from '../../features/research/hooks/useResearch'
import { useAuth } from '../../features/auth/hooks/useAuth'
import { Loader } from '../../components/ui/Loader'
import './research.css'

export default function ResearchPage() {
  const {token,user} = useAuth()
  if (token && !user) return <Loader />
  const owner = token && user ? user.id : 'guest'
  return <ResearchWorkspace key={owner} owner={owner} />
}

function ResearchWorkspace({owner}: {owner: string}) {
  const { run, loading, result, error, reports, setSelected } = useResearch(owner)
  const [inputSymbol, setInputSymbol] = useState(result?.symbol ?? '')
  const symbol = inputSymbol.trim().toUpperCase()
  const valid = /^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(symbol)

  function research(ticker: string) {
    setInputSymbol(ticker)
    void run(ticker)
  }

  return <div className="research-workspace">
    <header className="research-heading">
      <div><p><FlaskConical size={15} /> Equity analysis</p><h1>Stock research</h1></div>
      <form role="search" onSubmit={event => { event.preventDefault(); if (valid && !loading) research(symbol) }}>
        <Search size={17} aria-hidden="true" />
        <input aria-label="Stock symbol" placeholder="Enter a stock symbol" value={inputSymbol} disabled={loading} onChange={event => setInputSymbol(event.target.value)} />
        <button type="submit" disabled={loading || !valid}>Research</button>
      </form>
    </header>
    {reports.length > 0 && <label className="research-archive">Saved reports
      <select disabled={loading} value={result?.symbol} onChange={event => { setSelected(event.target.value); setInputSymbol(event.target.value) }}>
        {reports.map(report => <option key={report.symbol} value={report.symbol}>{report.symbol} · {new Date(report.created_at).toLocaleDateString()}</option>)}
      </select>
    </label>}
    {loading && <div className="research-status flex items-center gap-3">
      <ResearchCompanyLogo key={symbol} symbol={symbol} />
      <p role="status">Preparing the {symbol} research report…</p>
    </div>}
    {error && !loading && <div className="research-error">
      <p role="alert">{error.symbol} · {error.message}</p>
      <button type="button" className="market-filter mt-3" onClick={() => research(error.symbol)}>Retry {error.symbol}</button>
    </div>}
    {loading ? <div aria-hidden="true"><ResearchReportSkeleton /></div>
      : result ? <ResearchReport result={result} /> : !error && <section className="research-empty" aria-labelledby="research-empty-title">
        <h2 id="research-empty-title" className="text-lg font-semibold">Research a stock</h2>
        <p className="mt-2 text-sm text-slate-400">Search by ticker or choose a symbol below. Your last five reports are saved here.</p>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Example stock symbols">
          {['AAPL', 'MSFT', 'NVDA'].map(ticker => <button type="button" key={ticker} className="market-filter" onClick={() => research(ticker)}>{ticker}</button>)}
        </div>
      </section>}
  </div>
}
