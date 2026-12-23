import { CalendarDays, Pencil } from 'lucide-react'
import type { Appointment, Client, Master } from '../types/models'

interface Props {
  appointments: Appointment[]
  appointmentsLoading: boolean
  appointmentsError: string
  /** Нужны только чтобы показать имена в строках, свои копии не заводим. */
  clients: Client[]
  masters: Master[]
  onCreate: () => void
  onEdit: (appointment: Appointment) => void
}

/**
 * Раздел «Записи»: общий список визитов центра.
 * Имена клиента и мастера берутся из уже загруженных списков, поэтому
 * дополнительных запросов страница не делает.
 */
export default function AppointmentsPage({
  appointments,
  appointmentsLoading,
  appointmentsError,
  clients,
  masters,
  onCreate,
  onEdit,
}: Props) {
  return (
    <>
      <p className="page-subtitle">
        Все записи косметологического центра
      </p>
      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={onCreate}>
          <CalendarDays size={16} />
          Добавить запись
        </button>
      </div>
      {appointmentsError && (
        <p style={{ color: '#B54545' }}>{appointmentsError}</p>
      )}
      {appointmentsLoading ? (
        <p>Загружаем записи...</p>
      ) : appointmentsError ? null : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Клиент</th>
                <th>Мастер</th>
                <th>Услуга</th>
                <th>Дата и время</th>
                <th>Статус</th>
                <th>Примечание</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {[...appointments]
                .sort((a, b) => a.startTime.localeCompare(b.startTime))
                .map((appointment) => {
                  const client = clients.find(
                    (item) => item.id === appointment.clientId
                  )
                  const master = masters.find(
                    (item) => item.id === appointment.masterId
                  )
                  const date = appointment.startTime.replace(
                    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/,
                    '$3.$2.$1, $4:$5'
                  )
                  const statusLabels: Record<string, string> = {
                    SCHEDULED: 'Запланирована',
                    COMPLETED: 'Завершена',
                    CONFIRMED: 'Подтверждена',
                    CANCELED: 'Отменена',
                    NO_SHOW: 'Не пришёл',
                  }
                  return (
                    <tr key={appointment.id}>
                      <td>{client?.fullName || 'Клиент не найден'}</td>
                      <td>{master?.fullName || 'Мастер не найден'}</td>
                      <td>{appointment.serviceName}</td>
                      <td>{date}</td>
                      <td>{statusLabels[appointment.status] || appointment.status}</td>
                      <td>{appointment.notes || 'Нет'}</td>
                      <td>
                        <button
                          className="btn btn-outline"
                          title="Изменить запись"
                          onClick={() => onEdit(appointment)}
                        >
                          <Pencil size={16} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              {appointments.length === 0 && (
                <tr>
                  <td colSpan={7}>Записей пока нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="page-subtitle" style={{ marginTop: 16 }}>
        Всего записей: {appointments.length}
      </p>
    </>
  )
}