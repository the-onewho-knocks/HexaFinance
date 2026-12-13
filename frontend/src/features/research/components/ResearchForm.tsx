import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'

interface ResearchFormProps {
  onSubmit: (symbol: string) => void
  loading: boolean
}

export function ResearchForm({ onSubmit, loading }: ResearchFormProps) {
  const [symbol, setSymbol] = useState('')

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (symbol.trim()) onSubmit(symbol.trim().toUpperCase())
  }

  return (
    <form onSubmit={handleSubmit} className="flex items-end gap-3">
      <div className="flex-1">
        <Input
          label="Stock Symbol"
          placeholder="e.g. AAPL, TSLA, MSFT"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={loading || !symbol.trim()}>
        {loading ? 'Researching...' : 'Research'}
      </Button>
    </form>
  )
}
