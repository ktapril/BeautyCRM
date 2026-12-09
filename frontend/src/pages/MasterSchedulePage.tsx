import { useEffect, useState } from 'react'
import {
  getMasters, getMasterSchedule, getMasterServices,
  addWorkingHours, updateWorkingHours, deleteWorkingHours,
  addTimeOff, deleteTimeOff,
} from '../services/api'
import type { MasterSchedule, MasterServiceItem, TimeOffInput } from '../services/api'
import type { MasterLite } from '../types'
import { WEEKDAYS, TIME_OFF_LABELS, errorText, formatDateTime, money, withSeconds } from './shared'

interface Props {
  /** Fixed master (master's own cabinet). Without it, staff choose a master from a list. */
  masterId?: number | null
  /** Master's cabinet: look only, no editing. */
  readOnly?: boolean
}

type TimeOffType = TimeOffInput['type']

/** Weekly working hours, time off and services of one master. */
export default function MasterSchedulePage({ masterId: fixedMasterId, readOnly = false }: Props) {
  const [masters, setMasters] = useState<MasterLite[]>([])
  const [masterId, setMasterId] = useState<number | null>(fixedMasterId ?? null)
  const [schedule, setSchedule] = useState<MasterSchedule | null>(null)
  const [services, setServices] = useState<MasterServiceItem[]>([])
  const [error, setError] = useState('')

  const [editingId, setEditingId] = useState<number | null>(null)
  const [weekday, setWeekday] = useState('1')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('18:00')

  const [offType, setOffType] = useState<TimeOffType>('DAY_OFF')
  const [offStart, setOffStart] = useState('')
  const [offEnd, setOffEnd] = useState('')
  const [offReason, setOffReason] = useState('')

  useEffect(() => {
    if (fixedMasterId !== undefined && fixedMasterId !== null) return
    getMasters()
      .then((list: MasterLite[]) => setMasters(list.filter((m) => !m.deleted)))
      .catch((e) => setError(errorText(e)))
  }, [fixedMasterId])

  // bump to reload the schedule from the server
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    if (masterId === null) return
    let active = true
    Promise.all([getMasterSchedule(masterId), getMasterServices(masterId)])
      .then(([loaded, offered]) => {
        if (!active) return
        setSchedule(loaded)
        setServices(offered)
        setError('')
      })
      .catch((e) => { if (active) setError(errorText(e)) })
    return () => { active = false }
  }, [masterId, version])

  function resetHoursForm() {
    setEditingId(null)
    setStartTime('09:00')
    setEndTime('18:00')
  }

  async function saveHours() {
    if (masterId === null) return
    if (!startTime || !endTime) return setError('Укажите время начала и окончания')
    if (endTime <= startTime) return setError('Время окончания должно быть позже времени начала')

    const data = { weekday: Number(weekday), startTime, endTime }
    try {
      if (editingId === null) await addWorkingHours(masterId, data)
      else await updateWorkingHours(masterId, editingId, data)
      resetHoursForm()
      reload()
    } catch (e) {
      // e.g. 409: overlaps another interval, or would strand an existing appointment
      setError(errorText(e))
    }
  }

  async function removeHours(id: number) {
    if (masterId === null) return
    try {
      await deleteWorkingHours(masterId, id)
      reload()
    } catch (e) {
      setError(errorText(e))
    }
  }

  async function saveTimeOff() {
    if (masterId === null) return
    if (!offStart || !offEnd) return setError('Укажите начало и окончание нерабочего периода')
    if (offEnd <= offStart) return setError('Окончание должно быть позже начала')

    try {
      await addTimeOff(masterId, {
        startAt: withSeconds(offStart),
        endAt: withSeconds(offEnd),
        type: offType,
        reason: offReason.trim() || undefined,
      })
      setOffStart('')
      setOffEnd('')
      setOffReason('')
      reload()
    } catch (e) {
      setError(errorText(e))
    }
  }

  async function removeTimeOff(id: number) {
    if (masterId === null) return
    try {
      await deleteTimeOff(masterId, id)
      reload()
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <div style={{ marginTop: readOnly ? 24 : 0 }}>
      {readOnly ? (
        <h3>Мой график и услуги</h3>
      ) : (
        <>
          <p className="page-subtitle">Недельный график, выходные и отпуска мастеров</p>
          <div className="form-group">
            <label className="form-label" htmlFor="schedule-master">Мастер</label>
            <select
              id="schedule-master"
              className="form-input"
              value={masterId ?? ''}
              onChange={(e) => { setSchedule(null); setMasterId(e.target.value ? Number(e.target.value) : null) }}
            >
              <option value="">Выберите мастера</option>
              {masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
            </select>
          </div>
        </>
      )}

      {error && <p style={{ color: '#B54545' }} role="alert">{error}</p>}

      {masterId !== null && schedule && (
        <>
          <h3>Рабочие часы</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>День недели</th><th>Рабочее время</th></tr></thead>
              <tbody>
                {WEEKDAYS.map((name, index) => {
                  const rows = schedule.workingHours.filter((h) => h.weekday === index + 1)
                  return (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>
                        {rows.length === 0 && <span style={{ opacity: 0.7 }}>Выходной</span>}
                        {rows.map((row) => (
                          <span key={row.id} style={{ marginRight: 12 }}>
                            {row.startTime}–{row.endTime}
                            {!readOnly && (
                              <>
                                {' '}
                                <button
                                  className="btn btn-outline"
                                  aria-label={`Изменить ${name} ${row.startTime}–${row.endTime}`}
                                  onClick={() => {
                                    setEditingId(row.id)
                                    setWeekday(String(row.weekday))
                                    setStartTime(row.startTime)
                                    setEndTime(row.endTime)
                                  }}
                                >
                                  Изменить
                                </button>{' '}
                                <button
                                  className="btn btn-outline"
                                  aria-label={`Удалить ${name} ${row.startTime}–${row.endTime}`}
                                  onClick={() => removeHours(row.id)}
                                >
                                  Удалить
                                </button>
                              </>
                            )}
                          </span>
                        ))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div style={{ marginTop: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="hours-weekday">День недели</label>
                <select id="hours-weekday" className="form-input" value={weekday} onChange={(e) => setWeekday(e.target.value)}>
                  {WEEKDAYS.map((name, index) => <option key={name} value={index + 1}>{name}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="hours-start">С</label>
                <input id="hours-start" type="time" className="form-input" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="hours-end">До</label>
                <input id="hours-end" type="time" className="form-input" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
              </div>
              <button className="btn btn-primary" onClick={saveHours}>
                {editingId === null ? 'Добавить интервал' : 'Сохранить интервал'}
              </button>{' '}
              {editingId !== null && <button className="btn btn-outline" onClick={resetHoursForm}>Отмена</button>}
              <p style={{ opacity: 0.7, fontSize: 12 }}>
                Перерыв задаётся двумя интервалами в один день (например 09:00–13:00 и 14:00–18:00).
              </p>
            </div>
          )}

          <h3 style={{ marginTop: 24 }}>Нерабочие периоды</h3>
          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>Тип</th><th>С</th><th>По</th><th>Причина</th>{!readOnly && <th>Действия</th>}</tr>
              </thead>
              <tbody>
                {schedule.timeOff.map((off) => (
                  <tr key={off.id}>
                    <td>{TIME_OFF_LABELS[off.type] ?? off.type}</td>
                    <td>{formatDateTime(off.startAt)}</td>
                    <td>{formatDateTime(off.endAt)}</td>
                    <td>{off.reason ?? ''}</td>
                    {!readOnly && (
                      <td>
                        <button className="btn btn-outline" aria-label={`Удалить период ${formatDateTime(off.startAt)}`} onClick={() => removeTimeOff(off.id)}>
                          Удалить
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {schedule.timeOff.length === 0 && (
                  <tr><td colSpan={readOnly ? 4 : 5}>Нерабочих периодов нет</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <div style={{ marginTop: 12 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="off-type">Тип</label>
                <select id="off-type" className="form-input" value={offType} onChange={(e) => setOffType(e.target.value as TimeOffType)}>
                  {Object.entries(TIME_OFF_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="off-start">Начало</label>
                <input id="off-start" type="datetime-local" className="form-input" value={offStart} onChange={(e) => setOffStart(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="off-end">Окончание</label>
                <input id="off-end" type="datetime-local" className="form-input" value={offEnd} onChange={(e) => setOffEnd(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="off-reason">Причина (необязательно)</label>
                <input id="off-reason" className="form-input" value={offReason} onChange={(e) => setOffReason(e.target.value)} />
              </div>
              <button className="btn btn-primary" onClick={saveTimeOff}>Добавить период</button>
              <p style={{ opacity: 0.7, fontSize: 12 }}>
                Выходной на весь день: с 00:00 этого дня до 00:00 следующего.
              </p>
            </div>
          )}

          <h3 style={{ marginTop: 24 }}>Услуги мастера</h3>
          <div className="table-wrapper">
            <table>
              <thead><tr><th>Услуга</th><th>Стоимость</th><th>Длительность</th><th>Статус</th></tr></thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.serviceId}>
                    <td>{s.name}</td>
                    <td>{money(s.effectivePrice)}</td>
                    <td>{s.effectiveDurationMinutes} мин</td>
                    <td>{s.active ? 'Активна' : 'Отключена'}</td>
                  </tr>
                ))}
                {services.length === 0 && (
                  <tr><td colSpan={4}>Услуги не назначены{readOnly ? '' : ' (раздел «Услуги»)'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
