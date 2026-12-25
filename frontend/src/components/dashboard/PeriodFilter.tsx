import type { Period } from '../../utils/dashboardAggregation'

interface Props {
  period: Period
  onChange: (period: Period) => void
}

const OPTIONS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Сегодня' },
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
]

/**
 * Сегментированный контрол для выбора периода статистики.
 */
export default function PeriodFilter({ period, onChange }: Props) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`af-btn ${period === opt.value ? 'af-btn-primary' : 'af-btn-ghost'}`}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  )
}