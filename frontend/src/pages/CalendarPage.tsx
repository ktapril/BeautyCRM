import { useEffect, useState } from 'react'
import { getMasters, getClients, getAppointments, getMasterSchedule } from '../services/api'
import type { MasterSchedule } from '../services/api'
import type { AppointmentLite, ClientLite, MasterLite } from '../types'
import AppointmentFormModal from '../components/AppointmentFormModal'
import { STATUS_LABELS, TIME_OFF_LABELS, errorText, isoWeekday, money, todayIso, timeOf } from './shared'
import { usePreferences } from '../preferences'
import '../styles/angel-face.css'

/** Backend Appointment JSON carries more fields than the lite type declares. */
type DayAppointment = AppointmentLite & {
  serviceId?: number | null
  notes?: string | null
  price?: number | null
}

interface EditorState {
  appointmentId: number | null
  client: { id: number; fullName: string; phone: string } | null
  masterId: number | null
  serviceId: number | null
  date: string
  time: string
  notes: string
}

interface Props {
  /** Lets the parent (dashboard, lists) refresh right after a save. */
  onDataChanged?: () => void
}

/**
 * Day view of one master: working time, time off, appointments.
 * Creating and editing both go through the shared AppointmentFormModal;
 * the backend re-checks the schedule on every save.
 * Two device preferences apply here: showing cancelled rows and the price column.
 */
export default function CalendarPage({ onDataChanged }: Props) {
  const prefs = usePreferences()
  const [masters, setMasters] = useState<MasterLite[]>([])
  const [clients, setClients] = useState<ClientLite[]>([])
  const [masterId, setMasterId] = useState('')
  const [date, setDate] = useState(todayIso())
  const [schedule, setSchedule] = useState<MasterSchedule | null>(null)
  const [appointments, setAppointments] = useState<DayAppointment[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let active = true
    Promise.all([getMasters(), getClients()])
      .then(([m, c]: [MasterLite[], ClientLite[]]) => {
        if (!active) return
        setMasters(m.filter((x) => !x.deleted))
        setClients(c.filter((x) => !x.deleted))
      })
      .catch((e) => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!masterId) return
    let active = true
    Promise.all([getMasterSchedule(Number(masterId), date), getAppointments()])
      .then(([loadedSchedule, all]) => {
        if (!active) return
        setSchedule(loadedSchedule)
        setAppointments((all as DayAppointment[]).filter((a) => a.masterId === Number(masterId)))
        setError('')
      })
      .catch((e) => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [masterId, date, version])

  function changeMaster(value: string) {
    setMasterId(value)
    setSchedule(null)
    setMessage('')
  }

  function changeDate(value: string) {
    setDate(value)
    setMessage('')
  }

  const clientOf = (id: number) => clients.find((c) => c.id === id)
  const clientName = (id: number) => clientOf(id)?.fullName ?? `Клиент №${id}`

  function openCreate() {
    setMessage('')
    setEditor({
      appointmentId: null,
      client: null,
      masterId: Number(masterId),
      serviceId: null,
      date,
      time: '',
      notes: '',
    })
  }

  function openEdit(appointment: DayAppointment) {
    setMessage('')
    const client = clientOf(appointment.clientId)
    setEditor({
      appointmentId: appointment.id,
      client: {
        id: appointment.clientId,
        fullName: client?.fullName ?? `Клиент №${appointment.clientId}`,
        phone: client?.phone ?? '',
      },
      masterId: appointment.masterId,
      serviceId: appointment.serviceId ?? null,
      date: appointment.startTime.slice(0, 10),
      // machine-readable "HH:mm": timeOf() is display-only and may be 12-hour
      time: appointment.startTime.slice(11, 16),
      notes: appointment.notes ?? '',
    })
  }

  function handleSaved() {
    reload()
    onDataChanged?.()
  }

  const weekday = isoWeekday(date)
  const dayStart = `${date}T00:00:00`
  const dayEnd = `${date}T23:59:59`
  const working = schedule?.workingHours.filter((h) => h.weekday === weekday) ?? []
  const timeOff = schedule?.timeOff.filter((o) => o.startAt < dayEnd && o.endAt > dayStart) ?? []
  const dayAppointments = appointments
    .filter((a) => a.startTime.startsWith(date))
    .filter((a) => prefs.calendarShowCanceled || a.status !== 'CANCELED')
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const columns = prefs.calendarShowPrice ? 6 : 5

  return (
    <div className="af-scope">
      <p className="page-subtitle">День мастера: расписание, записи и работа с клиентами</p>

      <div className="af-cal-toolbar">
        <div className="af-field">
          <label className="af-label" htmlFor="calendar-master">Мастер</label>
          <select id="calendar-master" className="af-input" value={masterId} onChange={(e) => changeMaster(e.target.value)}>
            <option value="">Выберите мастера</option>
            {masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
          </select>
        </div>
        <div className="af-field">
          <label className="af-label" htmlFor="calendar-date">Дата</label>
          <input id="calendar-date" type="date" className="af-input" value={date} onChange={(e) => changeDate(e.target.value)} />
        </div>
        <button type="button" className="af-btn af-btn-primary" onClick={openCreate} disabled={!masterId}>
          Записать клиента
        </button>
      </div>

      {error && <p className="af-alert af-alert-error" role="alert">{error}</p>}
      {message && <p className="af-alert af-alert-success" role="status">{message}</p>}

      {masterId && schedule && (
        <>
          <div className="af-chips">
            <span className="af-chip af-chip-work">
              {working.length === 0
                ? 'Мастер в этот день не работает'
                : `Рабочее время: ${working.map((w) => `${w.startTime}–${w.endTime}`).join(', ')}`}
            </span>
            {timeOff.map((o) => (
              <span key={o.id} className="af-chip af-chip-off">
                {TIME_OFF_LABELS[o.type] ?? o.type}: {timeOf(o.startAt)}–{timeOf(o.endAt)}
              </span>
            ))}
            <span className="af-chip af-chip-count">Записей: {dayAppointments.length}</span>
          </div>

          <h3 className="af-panel-title">Записи на день</h3>
          <div className="af-table-wrap">
            <table className="af-table">
              <thead>
                <tr>
                  <th>Время</th>
                  <th>Клиент</th>
                  <th>Услуга</th>
                  {prefs.calendarShowPrice && <th>Стоимость</th>}
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {dayAppointments.map((a) => (
                  <tr key={a.id}>
                    <td className="af-time">{timeOf(a.startTime)}–{timeOf(a.endTime)}</td>
                    <td>{clientName(a.clientId)}</td>
                    <td>{a.serviceName}</td>
                    {prefs.calendarShowPrice && (
                      <td>{a.price === null || a.price === undefined ? '—' : money(a.price)}</td>
                    )}
                    <td>
                      <span className={`af-status af-status-${a.status}`}>
                        {STATUS_LABELS[a.status] ?? a.status}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="af-btn af-btn-soft af-btn-sm"
                        aria-label={`Изменить запись ${timeOf(a.startTime)}`}
                        onClick={() => openEdit(a)}
                      >
                        Изменить
                      </button>
                    </td>
                  </tr>
                ))}
                {dayAppointments.length === 0 && (
                  <tr><td colSpan={columns}>Записей на этот день нет</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!masterId && (
        <div className="af-empty">Выберите мастера, чтобы увидеть его день и записать клиента.</div>
      )}

      {editor && (
        <AppointmentFormModal
          appointmentId={editor.appointmentId}
          initialClient={editor.client}
          initialMasterId={editor.masterId}
          initialServiceId={editor.serviceId}
          initialDate={editor.date}
          initialTime={editor.time || undefined}
          initialNotes={editor.notes}
          onClose={() => setEditor(null)}
          onSaved={() => {
            handleSaved()
            setMessage(editor.appointmentId !== null ? 'Запись обновлена' : 'Запись создана')
          }}
        />
      )}
    </div>
  )
}