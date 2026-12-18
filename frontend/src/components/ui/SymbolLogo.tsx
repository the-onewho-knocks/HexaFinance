import { useState } from 'react'

export function SymbolLogo({
  symbol, companyName, className = 'size-12 rounded-xl', decorative = false,
}: { symbol: string; companyName?: string; className?: string; decorative?: boolean }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>('loading')
  const logoUrl = `https://images.financialmodelingprep.com/symbol/${encodeURIComponent(symbol)}.png`

  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden bg-border text-sm font-bold text-slate-300 ${className}`} aria-hidden={decorative || undefined}>
      {status !== 'ready' && <span aria-hidden="true">{symbol.slice(0, 2)}</span>}
      {status !== 'missing' && (
        <img
          src={logoUrl}
          alt={!decorative && status === 'ready' ? `${companyName || symbol} logo` : ''}
          referrerPolicy="no-referrer"
          width={48}
          height={48}
          className={`absolute inset-0 size-full bg-white object-contain p-[12.5%] ${status === 'ready' ? '' : 'opacity-0'}`}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('missing')}
        />
      )}
    </span>
  )
}
