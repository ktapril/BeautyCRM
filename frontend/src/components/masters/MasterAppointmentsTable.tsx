import type { MasterAppointment } from '../../services/api'

interface Props {
  appointments: MasterAppointment[]
  loading: boolean
  error: string
}

/**
 * Подписи статусов свои, а не из pages/shared: значения и порядок ключей
 * сохранены ровно такими, какими они были в кабинете мастера внутри App.tsx.
 */
const statusLabels: Record<string, string> = {
  SCHEDULED: 'Запланирована',
  COMPLETED: 'Завершена',
  CONFIRMED: 'Подтверждена',
  CANCELED: 'Отменена',
  NO_SHOW: 'Не пришёл',
}

/**
 * Таблица «Мои записи» вместе с состояниями загрузки, ошибки и пустого списка.
 * Данные приходят извне: загрузку по-прежнему выполняет useMyAppointments,
 * вызванный один раз в App, поэтому своих запросов компонент не делает.
 */
export default function MasterAppointmentsTable({ appointments, loading, error }: Props) {
  return (
    <>
      {loading && <p>Загружаем записи...</p>}
      {error && <p className="auth-error">{error}</p>}
      {!loading && !error && (
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Клиент</th>
                <th>Телефон</th>
                <th>Услуга</th>
                <th>Начало</th>
                <th>Окончание</th>
                <th>Статус</th>
                <th>Комментарий</th>
              </tr>
            </thead>
            <tbody>
              {[...appointments]
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .map((appointment) => (
                  <tr key={appointment.id}>
                    <td>{appointment.clientName}</td>
                    <td>{appointment.clientPhone}</td>
                    <td>{appointment.serviceName}</td>
                    <td>{appointment.startTime.replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3.$2.$1, $4:$5')}</td>
                    <td>{appointment.endTime.replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3.$2.$1, $4:$5')}</td>
                    <td>{statusLabels[appointment.status] || appointment.status}</td>
                    <td>{appointment.notes || 'Нет'}</td>
                  </tr>
                ))}
              {appointments.length === 0 && (
                <tr>
                  <td colSpan={7}>Записей пока нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}