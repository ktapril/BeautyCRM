import { X } from 'lucide-react'
import type { MasterAppointment } from '../../services/api'

interface Props {
  appointment: MasterAppointment
  onClose: () => void
}

export default function MasterAppointmentDetailModal({ appointment, onClose }: Props) {
  const formatDate = (iso: string) => iso.replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3.$2.$1, $4:$5')
  
  const statusLabels: Record<string, string> = {
    SCHEDULED: 'Запланирована',
    COMPLETED: 'Завершена',
    CONFIRMED: 'Подтверждена',
    CANCELED: 'Отменена',
    NO_SHOW: 'Не пришёл',
  }

  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 450 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 className="modal-title">Детали записи</h2>
          <button className="icon-btn" onClick={onClose} style={{ padding: 4 }} aria-label="Закрыть">
            <X size={20} />
          </button>
        </div>
        
        <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Клиент:</span>
            <div>{appointment.clientName}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Телефон:</span>
            <div>{appointment.clientPhone || 'Не указан'}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Услуга:</span>
            <div>{appointment.serviceName}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Дата и время:</span>
            <div>{formatDate(appointment.startTime)} – {formatDate(appointment.endTime)}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Статус:</span>
            <div>
              <span className={`af-status af-status-${appointment.status}`} style={{ fontSize: 13, padding: '4px 8px' }}>
                {statusLabels[appointment.status] || appointment.status}
              </span>
            </div>
          </div>
          {appointment.notes && (
            <div>
              <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Комментарий:</span>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{appointment.notes}</div>
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  )
}