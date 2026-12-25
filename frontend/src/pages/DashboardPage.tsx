import { useMemo, useState } from 'react'
import type { Appointment, Client, Master } from '../types/models'
import { STATUS_LABELS, money } from './shared'
import {
  getPeriodRange,
  getMoscowToday,
  filterByPeriod,
  countByStatus,
  calculateRevenue,
  calculateAverageCheck,
  getPopularServices,
  getMasterLoad,
  type Period,
} from '../utils/dashboardAggregation'
import PeriodFilter from '../components/dashboard/PeriodFilter'
import StatusStats from '../components/dashboard/StatusStats'
import PopularServices from '../components/dashboard/PopularServices'
import MasterLoad from '../components/dashboard/MasterLoad'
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
 * Дашборд: показатели салона, статистика за период, популярные услуги,
 * загруженность мастеров и панель "Сегодня в центре".
 *
 * Все расчёты дат ведутся в Europe/Moscow через getMoscowToday/getPeriodRange,
 * чтобы не было расхождений с backend, который хранит startTime в Moscow time.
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
  const [period, setPeriod] = useState<Period>('month')
  const today = getMoscowToday()

  const stats = useMemo(() => {
    const range = getPeriodRange(period)
    const periodAppointments = filterByPeriod(appointments, range.from, range.to)
    return {
      periodAppointments,
      statusCounts: countByStatus(periodAppointments),
      revenue: calculateRevenue(periodAppointments),
      averageCheck: calculateAverageCheck(periodAppointments),
      popular: getPopularServices(periodAppointments),
      masterLoad: getMasterLoad(periodAppointments, masters),
    }
  }, [period, appointments, masters])

  // Записи на сегодня (по Moscow time, не по локальному времени браузера)
  const todayActive = useMemo(
    () =>
      appointments
        .filter((a) => a.startTime.startsWith(today) && a.status !== 'CANCELED')
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, today]
  )

  const isLoading = appointmentsLoading || clientsLoading || mastersLoading
  const hasError = appointmentsError || clientsError || mastersError

  const periodLabel =
    period === 'today' ? 'сегодня' : period === 'week' ? 'на этой неделе' : 'в этом месяце'

  return (
    <div className="af-scope">
      <p className="page-subtitle">
        {salonName} — обзор работы на {today.split('-').reverse().join('.')}
      </p>

      {hasError && <p className="af-alert af-alert-error">{hasError}</p>}

      <PeriodFilter period={period} onChange={setPeriod} />

      {isLoading ? (
        <div className="af-skeleton" style={{ height: 180, marginBottom: 16 }} />
      ) : (
        <>
          <div className="af-stats">
            <div className="af-stat af-stat-info">
              <div className="af-stat-label">Мастера</div>
              <div className="af-stat-value">{masters.length}</div>
              <div className="af-stat-note">активные карточки</div>
            </div>
            <div className="af-stat af-stat-sage">
              <div className="af-stat-label">Клиенты</div>
              <div className="af-stat-value">{clients.length}</div>
              <div className="af-stat-note">в базе центра</div>
            </div>
            <div className="af-stat">
              <div className="af-stat-label">Записи {periodLabel}</div>
              <div className="af-stat-value">{stats.periodAppointments.length}</div>
              <div className="af-stat-note">всего за период</div>
            </div>
            <div className="af-stat af-stat-gold">
              <div className="af-stat-label">Выручка {periodLabel}</div>
              <div className="af-stat-value">{money(stats.revenue)}</div>
              <div className="af-stat-note">только завершённые</div>
            </div>
            <div className="af-stat af-stat-gold">
              <div className="af-stat-label">Средний чек</div>
              <div className="af-stat-value">{money(stats.averageCheck)}</div>
              <div className="af-stat-note">по завершённым</div>
            </div>
          </div>

          <StatusStats counts={stats.statusCounts} />
        </>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 16, marginTop: 16 }}>
        <PopularServices services={stats.popular} loading={isLoading} />
        <MasterLoad masters={stats.masterLoad} loading={isLoading} />
      </div>

      <h3 className="af-panel-title" style={{ marginTop: 24 }}>Сегодня в центре</h3>
      {isLoading ? (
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
              {todayActive.map((appointment) => {
                const client = clients.find((item) => item.id === appointment.clientId)
                const master = masters.find((item) => item.id === appointment.masterId)
                return (
                  <tr key={appointment.id}>
                    <td className="af-time">
                      {appointment.startTime.slice(11, 16)}–{appointment.endTime.slice(11, 16)}
                    </td>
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
              {todayActive.length === 0 && (
                <tr>
                  <td colSpan={6}>На сегодня записей нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}