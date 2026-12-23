import { useMemo, useState } from 'react'
import { WEEKDAYS } from '../../pages/shared'
import { WEEKDAY_NUMBERS, dayMinutes, formatDuration, sortIntervals } from './scheduleDraft'
import type { WeekDraft } from './scheduleDraft'
import '../../styles/schedule-editor.css'

interface Props {
  draft: WeekDraft
  initialSource?: number | null
  onApply: (source: number, targets: number[]) => void
  onClose: () => void
}

function daySummary(draft: WeekDraft, day: number): string {
  const intervals = sortIntervals(draft[day])
  if (intervals.length === 0) return 'выходной'
  return intervals.map((interval) => `${interval.startTime}–${interval.endTime}`).join(', ')
}

export default function CopyScheduleDialog({ draft, initialSource, onApply, onClose }: Props) {
  const firstWorking = WEEKDAY_NUMBERS.find((day) => draft[day].length > 0) ?? 1
  const [source, setSource] = useState<number>(initialSource ?? firstWorking)
  const [targets, setTargets] = useState<Set<number>>(new Set())

  const otherDays = useMemo(() => WEEKDAY_NUMBERS.filter((day) => day !== source), [source])

  function toggle(day: number) {
    setTargets((previous) => {
      const next = new Set(previous)
      if (next.has(day)) next.delete(day)
      else next.add(day)
      return next
    })
  }

  function selectMany(days: number[]) {
    setTargets(new Set(days.filter((day) => day !== source)))
  }

  const workingDays = otherDays.filter((day) => draft[day].length > 0)
  const weekdays = otherDays.filter((day) => day <= 5)
  const selected = otherDays.filter((day) => targets.has(day))
  const sourceMinutes = dayMinutes(draft[source])

  return (
    <div className="se-overlay" onClick={onClose}>
      <div
        className="se-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Копирование расписания"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
        }}
      >
        <div className="se-modal-head">
          <div>
            <h2 className="se-modal-title">Скопировать расписание</h2>
            <p className="se-modal-sub">
              Интервалы выбранного дня заменят график в отмеченных днях. Применение — после «Сохранить расписание».
            </p>
          </div>
          <button type="button" className="se-close" aria-label="Закрыть" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="se-modal-body">
          <label className="se-field">
            <span className="se-label">Источник</span>
            <select
              className="se-input"
              value={source}
              autoFocus
              onChange={(event) => {
                setSource(Number(event.target.value))
                setTargets(new Set())
              }}
            >
              {WEEKDAY_NUMBERS.map((day) => (
                <option key={day} value={day}>
                  {WEEKDAYS[day - 1]} — {daySummary(draft, day)}
                </option>
              ))}
            </select>
          </label>

          <div className="se-copy-quick">
            <button type="button" className="se-btn se-btn-ghost se-btn-sm" onClick={() => selectMany(workingDays)}>
              Все рабочие дни
            </button>
            <button type="button" className="se-btn se-btn-ghost se-btn-sm" onClick={() => selectMany(weekdays)}>
              Будни
            </button>
            <button type="button" className="se-btn se-btn-ghost se-btn-sm" onClick={() => selectMany(otherDays)}>
              Вся неделя
            </button>
          </div>

          <div className="se-copy-days" role="group" aria-label="Дни назначения">
            {otherDays.map((day) => (
              <label key={day} className={`se-copy-day ${targets.has(day) ? 'se-copy-day-on' : ''}`}>
                <input
                  type="checkbox"
                  checked={targets.has(day)}
                  onChange={() => toggle(day)}
                />
                <span className="se-copy-day-name">{WEEKDAYS[day - 1]}</span>
                <span className="se-copy-day-current">{daySummary(draft, day)}</span>
              </label>
            ))}
          </div>

          {selected.length > 0 && (
            <div className="se-copy-preview">
              <p className="se-label">Будет изменено:</p>
              <ul>
                {selected.map((day) => (
                  <li key={day}>
                    <strong>{WEEKDAYS[day - 1]}</strong>: {daySummary(draft, day)} →{' '}
                    {draft[source].length > 0 ? daySummary(draft, source) : 'выходной'}
                  </li>
                ))}
              </ul>
              <p className="se-hint">
                {sourceMinutes > 0
                  ? `Каждый отмеченный день получит смену ${formatDuration(sourceMinutes)}. Текущие интервалы этих дней будут заменены.`
                  : 'Источник — выходной: отмеченные дни станут выходными.'}
              </p>
            </div>
          )}
        </div>

        <div className="se-modal-foot">
          <button type="button" className="se-btn se-btn-ghost" onClick={onClose}>
            Отмена
          </button>
          <button
            type="button"
            className="se-btn se-btn-primary"
            disabled={selected.length === 0}
            onClick={() => onApply(source, selected)}
          >
            Скопировать в {selected.length > 0 ? selected.length : '…'} дн.
          </button>
        </div>
      </div>
    </div>
  )
}