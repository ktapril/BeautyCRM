import { useMemo } from 'react'
import { STATUS_LABELS, money, todayIso } from './shared'
import type { Appointment, Client, Master } from '../types/models'
import '../styles/angel-face.css'

interface Props {
  salonName: string
  appointments: Appointment[]
  appointmentsLoading: boolean
  appointmentsError: string
  clients: Client[]
  clientsLoading: boolean
  clientsError: string
  masters: Master[]
  mastersLoading: boolean
  mastersError: string
  onEditAppointment: (appointment: Appointment) => void
}

/**
 * Дашборд: показатели дня и панель «Сегодня в центре».
 *
 * Метрики выводятся из живых списков, а не хранятся отдельно, поэтому любое
 * обновление (опрос раз в 10 с, возврат на вкладку, сохранение записи) меняет
 * цифры без перезагрузки страницы. Отменённые записи в показатель дня не входят,
 * выручка считается по снимкам цены завершённых записей за сегодня.
 */
export default function DashboardPage({
  salonName,
  appointments,
  appointmentsLoading,
  appointmentsError,
  clients,
  clientsLoading,
  clientsError,
  masters,
  mastersLoading,
  mastersError,
  onEditAppointment,
}: Props) {
  const today = todayIso()

  const dashboard = useMemo(() => {
    const todayActive = appointments
      .filter((a) => a.startTime.startsWith(today) && a.status !== 'CANCELED')
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    const revenueToday = appointments
      .filter((a) => a.startTime.startsWith(today) && a.status === 'COMPLETED')
      .reduce((sum, a) => sum + (a.price ?? 0), 0)
    return { todayActive, revenueToday }
  }, [appointments, today])

  return (
    <div className="af-scope">
      <p className="page-subtitle">
        {salonName} — обзор работы на {today.split('-').reverse().join('.')}
      </p>
      <div className="af-stats">
        <div className="af-stat">
          <div className="af-stat-label">Записи сегодня</div>
          <div className="af-stat-value">
            {appointmentsLoading ? '…' : appointmentsError ? '!' : dashboard.todayActive.length}
          </div>
          <div className="af-stat-note">без отменённых</div>
        </div>
        <div className="af-stat af-stat-info">
          <div className="af-stat-label">Мастера</div>
          <div className="af-stat-value">
            {mastersLoading ? '…' : mastersError ? '!' : masters.length}
          </div>
          <div className="af-stat-note">активные карточки</div>
        </div>
        <div className="af-stat af-stat-sage">
          <div className="af-stat-label">Клиенты</div>
          <div className="af-stat-value">
            {clientsLoading ? '…' : clientsError ? '!' : clients.length}
          </div>
          <div className="af-stat-note">в базе центра</div>
        </div>
        <div className="af-stat af-stat-gold">
          <div className="af-stat-label">Выручка сегодня</div>
          <div className="af-stat-value">
            {appointmentsLoading ? '…' : appointmentsError ? '!' : money(dashboard.revenueToday)}
          </div>
          <div className="af-stat-note">по завершённым записям за сегодня</div>
        </div>
      </div>
      {clientsError && <p className="af-alert af-alert-error">{clientsError}</p>}
      {appointmentsError && <p className="af-alert af-alert-error">{appointmentsError}</p>}
      <h3 className="af-panel-title">Сегодня в центре</h3>
      {appointmentsLoading ? (
        <div className="af-skeleton" />
      ) : (
        <div className="af-table-wrap">
          <table className="af-table">
            <thead>
              <tr>
                <th>Время</th>
                <th>Клиент</th>
                <th>Мастер</th>
                <th>Услуга</th>
                <th>Статус</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.todayActive.map((appointment) => {
                const client = clients.find((item) => item.id === appointment.clientId)
                const master = masters.find((item) => item.id === appointment.masterId)
                return (
                  <tr key={appointment.id}>
                    <td className="af-time">{appointment.startTime.slice(11, 16)}–{appointment.endTime.slice(11, 16)}</td>
                    <td>{client?.fullName ?? `Клиент №${appointment.clientId}`}</td>
                    <td>{master?.fullName ?? `Мастер №${appointment.masterId}`}</td>
                    <td>{appointment.serviceName}</td>
                    <td>
                      <span className={`af-status af-status-${appointment.status}`}>
                        {STATUS_LABELS[appointment.status] ?? appointment.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="af-btn af-btn-soft af-btn-sm"
                        onClick={() => onEditAppointment(appointment)}
                      >
                        Изменить
                      </button>
                    </td>
                  </tr>
                )
              })}
              {dashboard.todayActive.length === 0 && (
                <tr><td colSpan={6}>На сегодня записей нет</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}