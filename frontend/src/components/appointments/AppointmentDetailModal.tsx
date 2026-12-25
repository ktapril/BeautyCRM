import { useState } from 'react'
import { X } from 'lucide-react'
import { updateAppointmentStatus } from '../../services/api'
import { getAvailableTransitions, getStatusLabel } from '../../utils/appointmentStatusUtils'

export interface DetailAppointment {
  id: number
  clientId: number
  masterId: number
  serviceId?: number | null
  serviceName: string
  startTime: string
  endTime: string
  status: string
  notes?: string | null
  clientName?: string
  clientPhone?: string
}

interface Props {
  appointment: DetailAppointment
  masterName: string
  onClose: () => void
  onStatusUpdated: (newStatus: string) => void
}

export default function AppointmentDetailModal({
  appointment,
  masterName,
  onClose,
  onStatusUpdated,
}: Props) {
  const [targetStatus, setTargetStatus] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const [error, setError] = useState('')

  const availableTransitions = getAvailableTransitions(
    appointment.status,
    appointment.startTime,
    appointment.endTime
  )

  const handleStatusChange = async () => {
    if (!targetStatus || targetStatus === appointment.status) return

    setIsUpdating(true)
    setError('')
    try {
      await updateAppointmentStatus(appointment.id, targetStatus)
      // Мгновенно уведомляем родителя — он обновит и список, и карточку
      onStatusUpdated(targetStatus)
      // Сбрасываем выбор, чтобы select показывал "Выберите новый статус..."
      // и не позволял повторно отправить тот же переход
      setTargetStatus('')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка при обновлении статуса'
      setError(message)
      setTargetStatus('')
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 className="modal-title">Детали записи</h2>
          <button className="icon-btn" onClick={onClose} style={{ padding: 4 }} aria-label="Закрыть">
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Клиент:</span>
            <div>{appointment.clientName || `Клиент №${appointment.clientId}`}</div>
            {appointment.clientPhone && (
              <div style={{ fontSize: 13, color: 'var(--text-light)' }}>{appointment.clientPhone}</div>
            )}
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Мастер:</span>
            <div>{masterName || `Мастер №${appointment.masterId}`}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Услуга:</span>
            <div>{appointment.serviceName}</div>
          </div>
          <div>
            <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Дата и время:</span>
            <div>
              {new Date(appointment.startTime).toLocaleDateString('ru-RU')}, {appointment.startTime.slice(11, 16)} – {appointment.endTime.slice(11, 16)}
            </div>
          </div>
          {appointment.notes && (
            <div>
              <span style={{ fontWeight: 600, color: 'var(--text-light)' }}>Примечание:</span>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 14 }}>{appointment.notes}</div>
            </div>
          )}
        </div>

        <div style={{ borderTop: '1px solid var(--border-color, #ddd)', paddingTop: 16 }}>
          <label className="form-label" htmlFor="detail-status">Изменить статус</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={`af-status af-status-${appointment.status}`} style={{ fontSize: 12, padding: '4px 8px', whiteSpace: 'nowrap' }}>
              {getStatusLabel(appointment.status)}
            </span>
            <select
              id="detail-status"
              className="form-input"
              value={targetStatus}
              onChange={(e) => setTargetStatus(e.target.value)}
              disabled={isUpdating || availableTransitions.length === 0}
              style={{ flex: 1 }}
            >
              <option value="">Выберите новый статус...</option>
              {availableTransitions.map((status) => (
                <option key={status} value={status}>
                  {getStatusLabel(status)}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleStatusChange}
              disabled={isUpdating || !targetStatus || targetStatus === appointment.status}
              style={{ whiteSpace: 'nowrap' }}
            >
              {isUpdating ? 'Сохранение...' : 'Обновить'}
            </button>
          </div>
          {error && <p style={{ color: '#B54545', fontSize: 13, marginTop: 8, marginBottom: 0 }} role="alert">{error}</p>}
          {availableTransitions.length === 0 && (
            <p style={{ color: 'var(--text-light)', fontSize: 12, marginTop: 8, marginBottom: 0 }}>
              Для текущего статуса переходы не доступны (запись завершена или отменена).
            </p>
          )}
        </div>

        <div className="modal-actions" style={{ marginTop: 20 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Закрыть</button>
        </div>
      </div>
    </div>
  )
}