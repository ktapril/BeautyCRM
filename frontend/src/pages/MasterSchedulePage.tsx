import { useEffect, useMemo, useState } from 'react'
import {
  getMasters,
  getMasterSchedule,
  getMasterServices,
  addWorkingHours,
  updateWorkingHours,
  deleteWorkingHours,
} from '../services/api'
import type { MasterSchedule, MasterServiceItem } from '../services/api'
import type { MasterLite } from '../types'
import { WEEKDAYS, errorText, money } from './shared'
import WeekScheduleEditor from '../components/schedule/WeekScheduleEditor'
import CopyScheduleDialog from '../components/schedule/CopyScheduleDialog'
import TimeOffPanel from '../components/schedule/TimeOffPanel'
import {
  WEEKDAY_NUMBERS,
  breaksOf,
  buildDraft,
  cloneDraft,
  dayMinutes,
  formatDuration,
  nextKey,
  planDay,
  sameDay,
  validateDay,
} from '../components/schedule/scheduleDraft'
import type { WeekDraft } from '../components/schedule/scheduleDraft'
import '../styles/schedule-editor.css'

interface Props {
  /** Fixed master (master's own cabinet). Without it, staff choose a master. */
  masterId?: number | null
  /** Master's cabinet: look only, no editing. */
  readOnly?: boolean
  /** Optional parent refresh hook (calendar / dashboard). */
  onChanged?: () => void
}

interface Message {
  kind: 'success' | 'warning' | 'info'
  text: string
}

export default function MasterSchedulePage({
  masterId: fixedMasterId,
  readOnly = false,
  onChanged,
}: Props) {
  const [masters, setMasters] = useState<MasterLite[]>([])
  const [masterId, setMasterId] = useState<number | null>(fixedMasterId ?? null)
  const [schedule, setSchedule] = useState<MasterSchedule | null>(null)
  const [services, setServices] = useState<MasterServiceItem[]>([])
  const [draft, setDraft] = useState<WeekDraft>(() => buildDraft(null))
  const [original, setOriginal] = useState<WeekDraft>(() => buildDraft(null))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<Message | null>(null)
  const [dayErrors, setDayErrors] = useState<Record<number, string>>({})
  const [copySource, setCopySource] = useState<number | null>(null)

  const isFixed = fixedMasterId !== undefined && fixedMasterId !== null

  useEffect(() => {
    if (isFixed) return
    let active = true
    getMasters()
      .then((list: MasterLite[]) => {
        if (active) setMasters(list.filter((master) => !master.deleted))
      })
      .catch((event) => {
        if (active) setError(errorText(event))
      })
    return () => {
      active = false
    }
  }, [isFixed])

  useEffect(() => {
    if (masterId === null) return
    let active = true
    setLoading(true)
    setError('')
    Promise.all([getMasterSchedule(masterId), getMasterServices(masterId)])
      .then(([loaded, offered]) => {
        if (!active) return
        setSchedule(loaded)
        setServices(offered)
        const fresh = buildDraft(loaded)
        setDraft(fresh)
        setOriginal(cloneDraft(fresh))
        setDayErrors({})
        setMessage(null)
      })
      .catch((event) => {
        if (active) setError(errorText(event))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [masterId])

  async function refreshTimeOff() {
    if (masterId === null) return
    try {
      const fresh = await getMasterSchedule(masterId)
      setSchedule(fresh)
      onChanged?.()
    } catch (event) {
      setError(errorText(event))
    }
  }

  const dirtyDays = useMemo(
    () => WEEKDAY_NUMBERS.filter((day) => !sameDay(original[day], draft[day])),
    [original, draft]
  )
  const dirty = dirtyDays.length > 0
  const validationErrors = useMemo(() => {
    const result: Record<number, string> = {}
    for (const day of WEEKDAY_NUMBERS) {
      const problem = validateDay(draft[day])
      if (problem) result[day] = problem
    }
    return result
  }, [draft])
  const hasValidation = Object.keys(validationErrors).length > 0

  const stats = useMemo(() => {
    let minutes = 0
    let workingDays = 0
    let breaks = 0
    for (const day of WEEKDAY_NUMBERS) {
      minutes += dayMinutes(draft[day])
      if (draft[day].length > 0) workingDays += 1
      breaks += breaksOf(draft[day]).length
    }
    return { minutes, workingDays, breaks }
  }, [draft])

  function changeMaster(value: string) {
    setMasterId(value ? Number(value) : null)
    setSchedule(null)
    setMessage(null)
    setDayErrors({})
  }

  function resetChanges() {
    setDraft(cloneDraft(original))
    setDayErrors({})
    setMessage(null)
  }

  function applyCopy(source: number, targets: number[]) {
    const next = cloneDraft(draft)
    for (const day of targets) {
      next[day] = draft[source].map((interval) => ({
        key: nextKey(),
        id: null,
        startTime: interval.startTime,
        endTime: interval.endTime,
      }))
    }
    setDraft(next)
    setCopySource(null)
    setMessage({
      kind: 'info',
      text: `Скопировано в дни: ${targets.map((day) => WEEKDAYS[day - 1]).join(', ')}. Нажмите «Сохранить расписание».`,
    })
  }

  async function saveWeek() {
    if (masterId === null || saving || !dirty) return
    if (hasValidation) {
      setMessage({ kind: 'warning', text: 'Исправьте ошибки в расписании перед сохранением.' })
      return
    }
    setSaving(true)
    setMessage(null)
    setDayErrors({})
    const failures: Record<number, string> = {}
    const succeeded: number[] = []
    for (const day of dirtyDays) {
      const plan = planDay(day, original[day], draft[day])
      if (!plan) continue
      try {
        for (const id of plan.deletes) {
          await deleteWorkingHours(masterId, id)
        }
        for (const update of plan.updates) {
          await updateWorkingHours(masterId, update.id, {
            weekday: day,
            startTime: update.startTime,
            endTime: update.endTime,
          })
        }
        for (const add of plan.adds) {
          await addWorkingHours(masterId, { weekday: day, startTime: add.startTime, endTime: add.endTime })
        }
        succeeded.push(day)
      } catch (event) {
        failures[day] = errorText(event)
      }
    }
    try {
      const fresh = await getMasterSchedule(masterId)
      setSchedule(fresh)
      const rebuilt = buildDraft(fresh)
      setDraft(rebuilt)
      setOriginal(cloneDraft(rebuilt))
    } catch (event) {
      setError(errorText(event))
    }
    setDayErrors(failures)
    const failedDays = Object.keys(failures).map(Number)
    if (failedDays.length === 0) {
      setMessage({ kind: 'success', text: 'Расписание сохранено.' })
      onChanged?.()
    } else {
      const details = failedDays.map((day) => `${WEEKDAYS[day - 1]}: ${failures[day]}`).join(' · ')
      setMessage({
        kind: 'warning',
        text:
          succeeded.length > 0
            ? `Сохранено частично (${succeeded.map((day) => WEEKDAYS[day - 1]).join(', ')}). Не применено: ${details}`
            : `Не удалось сохранить: ${details}`,
      })
      if (succeeded.length > 0) onChanged?.()
    }
    setSaving(false)
  }

  const selectedMaster = masters.find((master) => master.id === masterId)
  const masterName = isFixed
    ? 'Мой график'
    : selectedMaster?.fullName ?? (masterId !== null ? `Мастер №${masterId}` : '')

  return (
    <div className="se-scope">
      <div className="se-page-head">
        <div>
          <h2 className="se-page-title">Рабочий график</h2>
          <p className="se-page-sub">
            {readOnly
              ? 'Мой график и услуги'
              : 'Недельный график, перерывы и отсутствия мастера'}
          </p>
        </div>
        {masterId !== null && <span className="se-master-name">{masterName}</span>}
      </div>

      {!isFixed && (
        <div className="se-card se-master-picker">
          <label className="se-field">
            <span className="se-label">Мастер</span>
            <select
              id="schedule-master"
              className="se-input"
              value={masterId ?? ''}
              onChange={(event) => changeMaster(event.target.value)}
            >
              <option value="">Выберите мастера</option>
              {masters.map((master) => (
                <option key={master.id} value={master.id}>
                  {master.fullName}
                </option>
              ))}
            </select>
          </label>
          {!readOnly && masterId !== null && (
            <div className="se-page-actions">
              <button
                type="button"
                className="se-btn se-btn-ghost"
                onClick={() => setCopySource(WEEKDAY_NUMBERS.find((day) => draft[day].length > 0) ?? 1)}
                disabled={loading || !schedule}
              >
                Скопировать расписание
              </button>
              {dirty && (
                <button type="button" className="se-btn se-btn-ghost" onClick={resetChanges} disabled={saving}>
                  Сбросить изменения
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p className="se-alert se-alert-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p
          className={`se-alert ${message.kind === 'success' ? 'se-alert-success' : message.kind === 'info' ? 'se-alert-info' : 'se-alert-error'}`}
          role={message.kind === 'success' ? 'status' : 'alert'}
        >
          {message.text}
        </p>
      )}

      {masterId === null && !isFixed && (
        <div className="se-empty">Выберите мастера, чтобы настроить его график.</div>
      )}

      {masterId !== null && loading && <div className="se-skeleton" aria-label="Загружаем расписание" />}

      {masterId !== null && !loading && schedule && (
        <>
          <section className="se-card">
            <div className="se-stats">
              <span className="se-stat">
                <strong>{stats.workingDays}</strong> рабочих дней
              </span>
              <span className="se-stat">
                <strong>{formatDuration(stats.minutes)}</strong> в неделю
              </span>
              <span className="se-stat">
                <strong>{stats.breaks}</strong> перерывов
              </span>
              {dirty && !readOnly && (
                <span className="se-stat se-stat-dirty">
                  Несохранённые изменения: {dirtyDays.map((day) => WEEKDAYS[day - 1]).join(', ')}
                </span>
              )}
            </div>

            <WeekScheduleEditor
              draft={draft}
              original={original}
              dayErrors={{ ...dayErrors, ...validationErrors }}
              readOnly={readOnly}
              saving={saving}
              onChange={setDraft}
              onCopy={(source) => setCopySource(source)}
            />

            {!readOnly && (
              <div className="se-savebar">
                <span className="se-savebar-note">
                  {dirty
                    ? 'Изменения применяются к серверу по кнопке. Существующие записи защищены backend.'
                    : 'Расписание актуально.'}
                </span>
                {dirty && (
                  <button type="button" className="se-btn se-btn-ghost" onClick={resetChanges} disabled={saving}>
                    Сбросить изменения
                  </button>
                )}
                <button
                  type="button"
                  className="se-btn se-btn-primary"
                  onClick={saveWeek}
                  disabled={!dirty || saving || hasValidation}
                >
                  {saving ? 'Сохраняем…' : 'Сохранить расписание'}
                </button>
              </div>
            )}
          </section>

          <TimeOffPanel
            masterId={masterId}
            items={schedule.timeOff}
            readOnly={readOnly}
            onChanged={refreshTimeOff}
          />

          <section className="se-card">
            <div className="se-card-head">
              <h3 className="se-card-title">{readOnly ? 'Мои услуги' : 'Услуги мастера'}</h3>
            </div>
            <div className="se-table-wrap">
              <table className="se-table">
                <thead>
                  <tr>
                    <th>Услуга</th>
                    <th>Стоимость</th>
                    <th>Длительность</th>
                    <th>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((service) => (
                    <tr key={service.serviceId}>
                      <td>{service.name}</td>
                      <td>{money(service.effectivePrice)}</td>
                      <td>{service.effectiveDurationMinutes} мин</td>
                      <td>{service.active ? 'Активна' : 'Отключена'}</td>
                    </tr>
                  ))}
                  {services.length === 0 && (
                    <tr>
                      <td colSpan={4}>
                        Услуги не назначены{readOnly ? '' : ' (раздел «Услуги»)'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {copySource !== null && (
        <CopyScheduleDialog
          draft={draft}
          initialSource={copySource}
          onApply={applyCopy}
          onClose={() => setCopySource(null)}
        />
      )}
    </div>
  )
}