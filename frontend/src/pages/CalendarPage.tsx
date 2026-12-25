import { useEffect, useState } from 'react'
import { getMasters, getClients } from '../services/api'
import type { ClientLite, MasterLite } from '../types'
import AppointmentFormModal from '../components/AppointmentFormModal'
import AppointmentDetailModal, { type DetailAppointment } from '../components/appointments/AppointmentDetailModal'
import { useCalendarAppointments, type DayAppointment } from '../hooks/useCalendarAppointments'
import { STATUS_LABELS, TIME_OFF_LABELS, errorText, isoWeekday, money, todayIso, timeOf } from './shared'
import '../styles/angel-face.css'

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
  onDataChanged?: () => void
}

/**
 * День мастера: расписание, записи и работа с клиентами.
 * Создание и редактирование идут через общий AppointmentFormModal;
 * смена статуса — через AppointmentDetailModal.
 */
export default function CalendarPage({ onDataChanged }: Props) {
  const [masters, setMasters] = useState<MasterLite[]>([])
  const [clients, setClients] = useState<ClientLite[]>([])
  const [masterId, setMasterId] = useState('')
  const [date, setDate] = useState(todayIso())

  // Загрузка данных календаря вынесена в хук
  const { schedule, appointments, loading: apptLoading, error: apptError, reload, updateAppointmentLocally } =
    useCalendarAppointments(masterId, date)

  const [editor, setEditor] = useState<EditorState | null>(null)
  const [detailAppointment, setDetailAppointment] = useState<DetailAppointment | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([getMasters(), getClients()])
      .then(([m, c]: [MasterLite[], ClientLite[]]) => {
        if (!active) return
        setMasters(m.filter((x) => !x.deleted))
        setClients(c.filter((x) => !x.deleted))
      })
      .catch((e) => { if (active) console.error(errorText(e)) })
    return () => { active = false }
  }, [])

  function changeMaster(value: string) {
    setMasterId(value)
    setMessage('')
  }

  function changeDate(value: string) {
    setDate(value)
    setMessage('')
  }

  const clientOf = (id: number) => clients.find((c) => c.id === id)
  const masterOf = (id: number) => masters.find((m) => m.id === id)
  const clientName = (id: number) => clientOf(id)?.fullName ?? `Клиент №${id}`
  const masterName = (id: number) => masterOf(id)?.fullName ?? `Мастер №${id}`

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
      time: timeOf(appointment.startTime),
      notes: appointment.notes ?? '',
    })
    // Закрываем детальную модалку, если она открыта
    setDetailAppointment(null)
  }

  function openDetail(appointment: DayAppointment) {
    setDetailAppointment({
      ...appointment,
      clientName: clientName(appointment.clientId),
      clientPhone: clientOf(appointment.clientId)?.phone,
    })
  }

  function handleSaved() {
    reload()
    onDataChanged?.()
  }

  function handleStatusUpdated(newStatus: string) {
    if (!detailAppointment) return
    // Мгновенно обновляем и список, и открытую карточку через хук
    updateAppointmentLocally(detailAppointment.id, { status: newStatus })
    setDetailAppointment((prev) => (prev ? { ...prev, status: newStatus } : null))
    setMessage(`Статус записи изменен на: ${STATUS_LABELS[newStatus] || newStatus}`)
    // Уведомляем родителя о необходимости обновления общих списков
    onDataChanged?.()
  }

  const weekday = isoWeekday(date)
  const dayStart = `${date}T00:00:00`
  const dayEnd = `${date}T23:59:59`
  const working = schedule?.workingHours.filter((h) => h.weekday === weekday) ?? []
  const timeOff = schedule?.timeOff.filter((o) => o.startAt < dayEnd && o.endAt > dayStart) ?? []

  const dayAppointments = appointments
    .filter((a) => a.startTime.startsWith(date))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))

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

      {apptError && <p className="af-alert af-alert-error" role="alert">{apptError}</p>}
      {message && <p className="af-alert af-alert-success" role="status">{message}</p>}

      {masterId && schedule && !apptLoading && (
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
                  <th>Стоимость</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {dayAppointments.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => openDetail(a)}
                    style={{ cursor: 'pointer' }}
                    title="Нажмите для просмотра деталей и смены статуса"
                  >
                    <td className="af-time">{timeOf(a.startTime)}–{timeOf(a.endTime)}</td>
                    <td>{clientName(a.clientId)}</td>
                    <td>{a.serviceName}</td>
                    <td>{a.price === null || a.price === undefined ? '—' : money(a.price)}</td>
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
                        onClick={(e) => {
                          e.stopPropagation()
                          openEdit(a)
                        }}
                      >
                        Изменить
                      </button>
                    </td>
                  </tr>
                ))}
                {dayAppointments.length === 0 && (
                  <tr><td colSpan={6}>Записей на этот день нет</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {apptLoading && <p className="page-subtitle">Загрузка данных календаря...</p>}

      {!masterId && (
        <div className="af-empty">Выберите мастера, чтобы увидеть его день и записать клиента.</div>
      )}

      {/* Модалка деталей и смены статуса */}
      {detailAppointment && (
        <AppointmentDetailModal
          appointment={detailAppointment}
          masterName={masterName(detailAppointment.masterId)}
          onClose={() => setDetailAppointment(null)}
          onStatusUpdated={handleStatusUpdated}
        />
      )}

      {/* Модалка полноценного редактирования/создания */}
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