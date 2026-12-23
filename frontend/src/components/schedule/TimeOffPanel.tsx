import { useState } from 'react'
import { addTimeOff, deleteTimeOff, updateTimeOff } from '../../services/api'
import type { TimeOffInput, TimeOffItem } from '../../services/api'
import { TIME_OFF_LABELS, errorText, formatDateTime } from '../../pages/shared'
import '../../styles/schedule-editor.css'

interface Props {
  masterId: number
  items: TimeOffItem[]
  readOnly?: boolean
  onChanged: () => void
}

type OffType = TimeOffInput['type']

interface FormState {
  mode: 'period' | 'day'
  type: OffType
  start: string
  end: string
  date: string
  reason: string
}

const emptyForm: FormState = {
  mode: 'period',
  type: 'VACATION',
  start: '',
  end: '',
  date: '',
  reason: '',
}

function nextDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const value = new Date(year, month - 1, day + 1)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(
    value.getDate()
  ).padStart(2, '0')}`
}

function isWholeDay(item: TimeOffItem): boolean {
  return (
    item.type === 'DAY_OFF' &&
    item.startAt.endsWith('T00:00:00') &&
    item.endAt === `${nextDay(item.startAt.slice(0, 10))}T00:00:00`
  )
}

export default function TimeOffPanel({ masterId, items, readOnly = false, onChanged }: Props) {
  const [form, setForm] = useState<FormState>(emptyForm)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const sorted = [...items].sort((a, b) => a.startAt.localeCompare(b.startAt))

  function reset() {
    setForm(emptyForm)
    setEditingId(null)
    setError('')
  }

  function startEdit(item: TimeOffItem) {
    setError('')
    setEditingId(item.id)
    if (isWholeDay(item)) {
      setForm({ mode: 'day', type: 'DAY_OFF', start: '', end: '', date: item.startAt.slice(0, 10), reason: item.reason ?? '' })
    } else {
      setForm({
        mode: 'period',
        type: item.type,
        start: item.startAt.slice(0, 16),
        end: item.endAt.slice(0, 16),
        date: '',
        reason: item.reason ?? '',
      })
    }
  }

  async function submit() {
    if (busy) return
    let payload: TimeOffInput
    if (form.mode === 'day') {
      if (!form.date) {
        setError('Укажите дату выходного')
        return
      }
      payload = {
        startAt: `${form.date}T00:00:00`,
        endAt: `${nextDay(form.date)}T00:00:00`,
        type: 'DAY_OFF',
        reason: form.reason.trim() || undefined,
      }
    } else {
      if (!form.start || !form.end) {
        setError('Укажите начало и окончание периода отсутствия')
        return
      }
      if (form.end <= form.start) {
        setError('Окончание должно быть позже начала')
        return
      }
      payload = {
        startAt: form.start.length === 16 ? `${form.start}:00` : form.start,
        endAt: form.end.length === 16 ? `${form.end}:00` : form.end,
        type: form.type,
        reason: form.reason.trim() || undefined,
      }
    }
    setBusy(true)
    setError('')
    try {
      if (editingId !== null) await updateTimeOff(masterId, editingId, payload)
      else await addTimeOff(masterId, payload)
      reset()
      onChanged()
    } catch (event) {
      setError(errorText(event))
    } finally {
      setBusy(false)
    }
  }

  async function remove(item: TimeOffItem) {
    if (!window.confirm(`Удалить отсутствие «${TIME_OFF_LABELS[item.type] ?? item.type}» (${formatDateTime(item.startAt)})?`)) {
      return
    }
    setError('')
    try {
      await deleteTimeOff(masterId, item.id)
      if (editingId === item.id) reset()
      onChanged()
    } catch (event) {
      setError(errorText(event))
    }
  }

  return (
    <section className="se-card">
      <div className="se-card-head">
        <h3 className="se-card-title">Отсутствия и выходные на даты</h3>
        <p className="se-card-sub">
          Разовые периоды: отпуск, больничный, выходной на конкретную дату. Не путать с еженедельным выходным выше.
        </p>
      </div>

      {error && (
        <p className="se-alert se-alert-error" role="alert">
          {error}
        </p>
      )}

      {sorted.length === 0 ? (
        <div className="se-empty">Запланированных отсутствий нет.</div>
      ) : (
        <div className="se-timeoff-list">
          {sorted.map((item) => (
            <div key={item.id} className="se-timeoff-item">
              <span className={`se-badge se-badge-${item.type}`}>
                {TIME_OFF_LABELS[item.type] ?? item.type}
              </span>
              <span className="se-timeoff-range">
                {isWholeDay(item)
                  ? item.startAt.slice(0, 10).split('-').reverse().join('.')
                  : `${formatDateTime(item.startAt)} — ${formatDateTime(item.endAt)}`}
              </span>
              <span className="se-timeoff-reason">{item.reason ?? ''}</span>
              {!readOnly && (
                <span className="se-timeoff-actions">
                  <button
                    type="button"
                    className="se-btn se-btn-ghost se-btn-sm"
                    aria-label={`Изменить отсутствие ${formatDateTime(item.startAt)}`}
                    onClick={() => startEdit(item)}
                  >
                    Изменить
                  </button>
                  <button
                    type="button"
                    className="se-btn se-btn-danger se-btn-sm"
                    aria-label={`Удалить отсутствие ${formatDateTime(item.startAt)}`}
                    onClick={() => remove(item)}
                  >
                    Удалить
                  </button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {!readOnly && (
        <div className="se-timeoff-form">
          <div className="se-segmented" role="group" aria-label="Тип отсутствия">
            <button
              type="button"
              className={`se-segment ${form.mode === 'period' ? 'se-segment-on' : ''}`}
              onClick={() => setForm({ ...form, mode: 'period' })}
            >
              Период
            </button>
            <button
              type="button"
              className={`se-segment ${form.mode === 'day' ? 'se-segment-on' : ''}`}
              onClick={() => setForm({ ...form, mode: 'day', type: 'DAY_OFF' })}
            >
              Выходной на дату
            </button>
          </div>

          {form.mode === 'period' ? (
            <div className="se-timeoff-grid">
              <label className="se-field">
                <span className="se-label">Тип</span>
                <select
                  className="se-input"
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as OffType })}
                >
                  {Object.entries(TIME_OFF_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="se-field">
                <span className="se-label">Начало</span>
                <input
                  type="datetime-local"
                  className="se-input"
                  value={form.start}
                  onChange={(event) => setForm({ ...form, start: event.target.value })}
                />
              </label>
              <label className="se-field">
                <span className="se-label">Окончание</span>
                <input
                  type="datetime-local"
                  className="se-input"
                  value={form.end}
                  onChange={(event) => setForm({ ...form, end: event.target.value })}
                />
              </label>
              <label className="se-field">
                <span className="se-label">Причина (необязательно)</span>
                <input
                  className="se-input"
                  value={form.reason}
                  maxLength={255}
                  onChange={(event) => setForm({ ...form, reason: event.target.value })}
                />
              </label>
            </div>
          ) : (
            <div className="se-timeoff-grid">
              <label className="se-field">
                <span className="se-label">Дата выходного</span>
                <input
                  type="date"
                  className="se-input"
                  value={form.date}
                  onChange={(event) => setForm({ ...form, date: event.target.value })}
                />
              </label>
              <label className="se-field">
                <span className="se-label">Причина (необязательно)</span>
                <input
                  className="se-input"
                  value={form.reason}
                  maxLength={255}
                  onChange={(event) => setForm({ ...form, reason: event.target.value })}
                />
              </label>
            </div>
          )}

          <div className="se-editor-actions">
            <button type="button" className="se-btn se-btn-primary" onClick={submit} disabled={busy}>
              {busy ? 'Сохраняем…' : editingId !== null ? 'Сохранить отсутствие' : 'Добавить отсутствие'}
            </button>
            {editingId !== null && (
              <button type="button" className="se-btn se-btn-ghost" onClick={reset}>
                Отмена
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}