import type { MasterAppointment } from '../../services/api'

interface Props {
  appointments: MasterAppointment[]
}

/**
 * Три показателя кабинета мастера: всего записей, предстоящие и завершённые.
 *
 * Счётчики считаются прямо при отрисовке, без useMemo — так же, как в исходной
 * разметке App.tsx. «Предстоящие» зависят не только от списка, но и от текущего
 * момента времени, поэтому мемоизация по списку изменила бы поведение.
 */
export default function MasterStatsCards({ appointments }: Props) {
  return (
    <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', margin: '24px 0' }}>
      <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
        <div>Всего записей</div>
        <strong style={{ fontSize: '28px' }}>{appointments.length}</strong>
      </div>
      <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
        <div>Предстоящие</div>
        <strong style={{ fontSize: '28px' }}>{appointments.filter((item) => item.status === 'SCHEDULED' && new Date(item.startTime) >= new Date()).length}</strong>
      </div>
      <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
        <div>Завершённые</div>
        <strong style={{ fontSize: '28px' }}>{appointments.filter((item) => item.status === 'COMPLETED').length}</strong>
      </div>
    </div>
  )
}