import { STATUS_LABELS } from '../../pages/shared'

interface Props {
  counts: Record<string, number>
}

const STATUS_CONFIG: { status: string }[] = [
  { status: 'SCHEDULED' },
  { status: 'CONFIRMED' },
  { status: 'COMPLETED' },
  { status: 'CANCELED' },
  { status: 'NO_SHOW' },
]

/**
 * Компактный блок со счётчиками по статусам за выбранный период.
 * Использует существующие классы af-status-* из angel-face.css для цветовой кодировки.
 * Визуально отличается от основных карточек af-stat (меньше размер, inline-раскладка).
 */
export default function StatusStats({ counts }: Props) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
      {STATUS_CONFIG.map(({ status }) => (
        <span
          key={status}
          className={`af-status af-status-${status}`}
          style={{ padding: '6px 12px', fontSize: 13 }}
        >
          {STATUS_LABELS[status] || status}: <strong>{counts[status] || 0}</strong>
        </span>
      ))}
    </div>
  )
}