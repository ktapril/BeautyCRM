import { useEffect, useState } from 'react'
import {
  getMasters, getClients, getAppointments, getMasterSchedule, getMasterServices,
  getAvailability, createAppointment,
} from '../services/api'
import type { Availability, MasterSchedule, MasterServiceItem } from '../services/api'
import type { AppointmentLite, ClientLite, MasterLite } from '../types'
import { STATUS_LABELS, TIME_OFF_LABELS, errorText, isoWeekday, todayIso, timeOf } from './shared'

/**
 * Day view of one master (working time, time off, appointments) and booking:
 * client -> service -> free time slot -> appointment. Only times that the
 * backend offers can be chosen; the backend checks everything again on create.
 */
export default function CalendarPage() {
  const [masters, setMasters] = useState<MasterLite[]>([])
  const [clients, setClients] = useState<ClientLite[]>([])
  const [masterId, setMasterId] = useState('')
  const [date, setDate] = useState(todayIso())

  const [schedule, setSchedule] = useState<MasterSchedule | null>(null)
  const [services, setServices] = useState<MasterServiceItem[]>([])
  const [appointments, setAppointments] = useState<AppointmentLite[]>([])

  const [clientId, setClientId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [notes, setNotes] = useState('')
  const [availability, setAvailability] = useState<Availability | null>(null)
  const [slot, setSlot] = useState('')

  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    Promise.all([getMasters(), getClients()])
      .then(([m, c]: [MasterLite[], ClientLite[]]) => {
        setMasters(m.filter((x) => !x.deleted))
        setClients(c.filter((x) => !x.deleted))
      })
      .catch((e) => setError(errorText(e)))
  }, [])

  // bump to reload the day and the free slots from the server
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    if (!masterId) return
    let active = true
    Promise.all([
      getMasterSchedule(Number(masterId), date),
      getMasterServices(Number(masterId)),
      getAppointments(),
    ])
      .then(([loadedSchedule, offered, all]) => {
        if (!active) return
        setSchedule(loadedSchedule)
        setServices(offered.filter((s: MasterServiceItem) => s.active))
        setAppointments((all as AppointmentLite[]).filter((a) => a.masterId === Number(masterId)))
        setError('')
      })
      .catch((e) => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [masterId, date, version])

  useEffect(() => {
    if (!masterId || !serviceId) return
    let active = true
    getAvailability(Number(masterId), Number(serviceId), date)
      .then((loaded) => {
        if (!active) return
        setAvailability(loaded)
        setError('')
      })
      .catch((e) => {
        if (!active) return
        setAvailability(null)
        setError(errorText(e))
      })
    return () => { active = false }
  }, [masterId, serviceId, date, version])

  // choosing another master, service or date invalidates the offered times
  function changeMaster(value: string) {
    setMasterId(value)
    setServiceId('')
    setSlot('')
    setAvailability(null)
    setSchedule(null)
  }

  function changeService(value: string) {
    setServiceId(value)
    setSlot('')
    setAvailability(null)
  }

  function changeDate(value: string) {
    setDate(value)
    setSlot('')
    setAvailability(null)
  }

  async function book() {
    if (!clientId) return setError('Выберите клиента')
    if (!serviceId) return setError('Выберите услугу')
    if (!slot) return setError('Выберите время')

    try {
      await createAppointment({
        clientId: Number(clientId),
        masterId: Number(masterId),
        serviceId: Number(serviceId),
        startTime: `${date}T${slot}:00`,
        notes: notes.trim() || undefined,
      })
      setMessage(`Запись создана на ${date}, ${slot}`)
      setError('')
      setNotes('')
      setSlot('')
      reload()
    } catch (e) {
      // 409: the time was just taken / outside working time / master does not perform the service
      setMessage('')
      setError(errorText(e))
      reload()
    }
  }

  const weekday = isoWeekday(date)
  const dayStart = `${date}T00:00:00`
  const dayEnd = `${date}T23:59:59`
  const working = schedule?.workingHours.filter((h) => h.weekday === weekday) ?? []
  const timeOff = schedule?.timeOff.filter((o) => o.startAt < dayEnd && o.endAt > dayStart) ?? []
  const dayAppointments = appointments
    .filter((a) => a.startTime.startsWith(date))
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
  const clientName = (id: number) => clients.find((c) => c.id === id)?.fullName ?? `Клиент №${id}`

  return (
    <>
      <p className="page-subtitle">День мастера и запись клиента на свободное время</p>

      <div className="form-group">
        <label className="form-label" htmlFor="calendar-master">Мастер</label>
        <select id="calendar-master" className="form-input" value={masterId} onChange={(e) => changeMaster(e.target.value)}>
          <option value="">Выберите мастера</option>
          {masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
        </select>
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor="calendar-date">Дата</label>
        <input id="calendar-date" type="date" className="form-input" value={date} onChange={(e) => changeDate(e.target.value)} />
      </div>

      {error && <p style={{ color: '#B54545' }} role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}

      {masterId && schedule && (
        <>
          <h3>Рабочее время в этот день</h3>
          <p>
            {working.length === 0
              ? 'Мастер в этот день не работает'
              : working.map((w) => `${w.startTime}–${w.endTime}`).join(', ')}
          </p>
          {timeOff.length > 0 && (
            <p>
              Нерабочие периоды:{' '}
              {timeOff.map((o) => `${TIME_OFF_LABELS[o.type] ?? o.type} (${timeOf(o.startAt)}–${timeOf(o.endAt)})`).join(', ')}
            </p>
          )}

          <h3>Записи на день</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Время</th><th>Клиент</th><th>Услуга</th><th>Статус</th></tr></thead>
              <tbody>
                {dayAppointments.map((a) => (
                  <tr key={a.id}>
                    <td>{timeOf(a.startTime)}–{timeOf(a.endTime)}</td>
                    <td>{clientName(a.clientId)}</td>
                    <td>{a.serviceName}</td>
                    <td>{STATUS_LABELS[a.status] ?? a.status}</td>
                  </tr>
                ))}
                {dayAppointments.length === 0 && <tr><td colSpan={4}>Записей на этот день нет</td></tr>}
              </tbody>
            </table>
          </div>

          <h3 style={{ marginTop: 24 }}>Новая запись</h3>
          <div className="form-group">
            <label className="form-label" htmlFor="booking-client">Клиент</label>
            <select id="booking-client" className="form-input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
              <option value="">Выберите клиента</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName}{c.phone ? `, ${c.phone}` : ''}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="booking-service">Услуга</label>
            <select id="booking-service" className="form-input" value={serviceId} onChange={(e) => changeService(e.target.value)}>
              <option value="">Выберите услугу</option>
              {services.map((s) => (
                <option key={s.serviceId} value={s.serviceId}>
                  {s.name} — {s.effectiveDurationMinutes} мин
                </option>
              ))}
            </select>
            {services.length === 0 && <p style={{ opacity: 0.7 }}>У мастера нет активных услуг (раздел «Услуги»).</p>}
          </div>

          {availability && (
            <div className="form-group">
              <span className="form-label">Свободное время на {date}</span>
              {availability.slots.length === 0 ? (
                <p>Свободного времени нет</p>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {availability.slots.map((s) => (
                    <button
                      key={s.start}
                      className={`btn ${slot === s.start ? 'btn-primary' : 'btn-outline'}`}
                      aria-pressed={slot === s.start}
                      onClick={() => setSlot(s.start)}
                    >
                      {s.start}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="booking-notes">Комментарий</label>
            <input id="booking-notes" className="form-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={book}>Записать</button>
        </>
      )}
    </>
  )
}
