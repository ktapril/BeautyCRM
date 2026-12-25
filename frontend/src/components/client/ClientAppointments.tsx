import { useState } from 'react'
import type { ClientAppointment } from '../../types/models'

interface Props {
  appointments: ClientAppointment[]
  onCancel: (id: number) => Promise<void>
  onReschedule: (appointment: ClientAppointment) => void
}

export function ClientAppointments({ appointments, onCancel, onReschedule }: Props) {
  const [cancelingId, setCancelingId] = useState<number | null>(null)

  const now = new Date()

  const upcoming = appointments
    .filter((a) => 
      (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') && 
      new Date(a.startTime) > now
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

  const history = appointments
    .filter((a) => 
      a.status === 'COMPLETED' || 
      a.status === 'CANCELED' || 
      a.status === 'NO_SHOW' || 
      new Date(a.startTime) <= now
    )
    .sort((a, b) => b.startTime.localeCompare(a.startTime))

  const handleCancel = async (id: number) => {
    if (!window.confirm('Вы уверены, что хотите отменить запись?')) return
    setCancelingId(id)
    try {
      await onCancel(id)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка отмены')
    } finally {
      setCancelingId(null)
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'SCHEDULED': return 'Запланирована'
      case 'CONFIRMED': return 'Подтверждена'
      case 'COMPLETED': return 'Завершена'
      case 'CANCELED': return 'Отменена'
      case 'NO_SHOW': return 'Неявка'
      default: return status
    }
  }

  const renderAppointment = (a: ClientAppointment, isUpcoming: boolean) => (
    <tr key={a.id}>
      <td>{a.serviceName}</td>
      <td>{a.masterName}</td>
      <td>{new Date(a.startTime).toLocaleString('ru-RU')}</td>
      <td>
        <span className={`af-status af-status-${a.status}`}>
          {getStatusLabel(a.status)}
        </span>
      </td>
      <td>
        {isUpcoming && (
          <>
            <button
              className="btn btn-outline"
              style={{ marginRight: 8 }}
              onClick={() => onReschedule(a)}
            >
              Перенести
            </button>
            <button
              className="btn btn-outline"
              style={{ color: '#B54545' }}
              onClick={() => handleCancel(a.id)}
              disabled={cancelingId === a.id}
            >
              {cancelingId === a.id ? 'Отмена...' : 'Отменить'}
            </button>
          </>
        )}
      </td>
    </tr>
  )

  return (
    <div>
      <h2>Предстоящие записи</h2>
      {upcoming.length === 0 ? (
        <p>Нет предстоящих записей.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Услуга</th>
                <th>Мастер</th>
                <th>Дата и время</th>
                <th>Статус</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.map((a) => renderAppointment(a, true))}
            </tbody>
          </table>
        </div>
      )}

      <h2 style={{ marginTop: 32 }}>История</h2>
      {history.length === 0 ? (
        <p>История пуста.</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Услуга</th>
                <th>Мастер</th>
                <th>Дата и время</th>
                <th>Статус</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {history.map((a) => renderAppointment(a, false))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}