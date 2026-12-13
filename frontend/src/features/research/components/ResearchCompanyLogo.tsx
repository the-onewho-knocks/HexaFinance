import { useState } from 'react'

export function ResearchCompanyLogo({ symbol, companyName }: { symbol: string; companyName?: string }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')
  const logoUrl = `https://images.financialmodelingprep.com/symbol/${encodeURIComponent(symbol)}.png`

  return (
    <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-border text-sm font-bold text-slate-300">
      {status !== 'ready' && <span aria-hidden="true">{symbol.slice(0, 2)}</span>}
      {status !== 'missing' && (
        <img
          src={logoUrl}
          alt={status === 'ready' ? `${companyName || symbol} logo` : ''}
          referrerPolicy="no-referrer"
          width={48}
          height={48}
          className={`absolute inset-0 size-full rounded-xl bg-white object-contain p-1.5 ${status === 'ready' ? '' : 'opacity-0'}`}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('missing')}
        />
      )}
    </span>
  )
}
