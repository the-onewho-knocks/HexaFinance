import { Button } from '../../../components/ui/Button'

interface RecalculateButtonProps {
  onClick: () => void
  loading?: boolean
  disabled?: boolean
}

export function RecalculateButton({ onClick, loading, disabled }: RecalculateButtonProps) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={loading || disabled}>
      {loading ? 'Recalculating...' : 'Recalculate Net Worth'}
    </Button>
  )
}
