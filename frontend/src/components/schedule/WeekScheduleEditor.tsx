import { useMemo, useState } from 'react'
import { WEEKDAYS } from '../../pages/shared'
import {
  WEEKDAY_NUMBERS,
  breaksOf,
  cloneDraft,
  dayMinutes,
  formatDuration,
  nextKey,
  sameDay,
  sortIntervals,
  toHHMM,
  toMin,
  validateDay,
} from './scheduleDraft'
import type { BreakGap, DraftInterval, WeekDraft } from './scheduleDraft'
import '../../styles/schedule-editor.css'

interface Props {
  draft: WeekDraft
  original: WeekDraft
  dayErrors: Record<number, string>
  readOnly?: boolean
  saving?: boolean
  onChange: (next: WeekDraft) => void
  onCopy: (source: number) => void
}

type BreakForm =
  | { day: number; mode: 'split'; intervalKey: string; start: string; end: string }
  | { day: number; mode: 'gap'; leftKey: string; rightKey: string; start: string; end: string }

interface Range {
  from: number
  to: number
}

function Timeline({
  intervals,
  gaps,
  range,
  off,
}: {
  intervals: DraftInterval[]
  gaps: BreakGap[]
  range: Range
  off: boolean
}) {
  const span = range.to - range.from
  const pct = (minutes: number) => ((minutes - range.from) / span) * 100
  if (off) {
    return (
      <div className="se-track se-track-off" role="img" aria-label="Выходной">
        <span className="se-track-off-label">Выходной</span>
      </div>
    )
  }
  return (
    <div
      className="se-track"
      role="img"
      aria-label={intervals.map((i) => `${i.startTime}–${i.endTime}`).join(', ')}
    >
      {intervals.map((interval) => {
        const left = pct(toMin(interval.startTime))
        const width = pct(toMin(interval.endTime)) - left
        return (
          <span
            key={interval.key}
            className="se-block"
            style={{ left: `${left}%`, width: `${width}%` }}
            title={`${interval.startTime}–${interval.endTime}`}
          >
            {width >= 14 ? `${interval.startTime}–${interval.endTime}` : ''}
          </span>
        )
      })}
      {gaps.map((gap) => {
        const left = pct(toMin(gap.start))
        const width = pct(toMin(gap.end)) - left
        return (
          <span
            key={gap.leftKey}
            className="se-block-break"
            style={{ left: `${left}%`, width: `${width}%` }}
            title={`Перерыв ${gap.start}–${gap.end}`}
          />
        )
      })}
    </div>
  )
}

export default function WeekScheduleEditor({
  draft,
  original,
  dayErrors,
  readOnly = false,
  saving = false,
  onChange,
  onCopy,
}: Props) {
  const [expanded, setExpanded] = useState<number | null>(null)
  const [breakForm, setBreakForm] = useState<BreakForm | null>(null)
  const [breakError, setBreakError] = useState('')

  const range = useMemo<Range>(() => {
    let from = 8 * 60
    let to = 22 * 60
    for (const day of WEEKDAY_NUMBERS) {
      for (const interval of draft[day]) {
        from = Math.min(from, Math.floor(toMin(interval.startTime) / 60) * 60)
        to = Math.max(to, Math.ceil(toMin(interval.endTime) / 60) * 60)
      }
    }
    from = Math.max(0, from)
    to = Math.min(24 * 60, to)
    if (to <= from) {
      from = 8 * 60
      to = 22 * 60
    }
    return { from, to }
  }, [draft])

  const ticks = useMemo(() => {
    const step = range.to - range.from > 16 * 60 ? 120 : 60
    const result: number[] = []
    for (let m = range.from; m <= range.to; m += step) result.push(m)
    return result
  }, [range])

  const span = range.to - range.from
  const tickPct = (minutes: number) => ((minutes - range.from) / span) * 100

  function updateInterval(day: number, key: string, patch: Partial<DraftInterval>) {
    const next = cloneDraft(draft)
    next[day] = next[day].map((interval) =>
      interval.key === key ? { ...interval, ...patch } : interval
    )
    onChange(next)
  }

  function removeInterval(day: number, interval: DraftInterval) {
    if (
      interval.id !== null &&
      !window.confirm(`Удалить интервал ${interval.startTime}–${interval.endTime} из дня «${WEEKDAYS[day - 1]}»?`)
    ) {
      return
    }
    const next = cloneDraft(draft)
    next[day] = next[day].filter((item) => item.key !== interval.key)
    onChange(next)
  }

  function addInterval(day: number) {
    const next = cloneDraft(draft)
    const sorted = sortIntervals(next[day])
    let start: number
    let end: number
    if (sorted.length === 0) {
      start = 9 * 60
      end = 18 * 60
    } else {
      const last = sorted[sorted.length - 1]
      start = toMin(last.endTime)
      end = Math.min(start + 120, 23 * 60 + 59)
      if (end <= start) {
        const first = sorted[0]
        end = toMin(first.startTime)
        start = Math.max(0, end - 120)
      }
    }
    if (end <= start) return
    next[day] = sortIntervals([
      ...next[day],
      { key: nextKey(), id: null, startTime: toHHMM(start), endTime: toHHMM(end) },
    ])
    onChange(next)
  }

  function toggleDay(day: number) {
    const next = cloneDraft(draft)
    if (next[day].length > 0) {
      next[day] = []
    } else {
      next[day] = [{ key: nextKey(), id: null, startTime: '09:00', endTime: '18:00' }]
    }
    onChange(next)
  }

  function openSplit(day: number, interval: DraftInterval) {
    const start = toMin(interval.startTime)
    const end = toMin(interval.endTime)
    const mid = Math.floor((start + end) / 2)
    const breakStart = Math.max(start + 1, mid - 30)
    const breakEnd = Math.min(end - 1, mid + 30)
    setBreakForm({
      day,
      mode: 'split',
      intervalKey: interval.key,
      start: toHHMM(breakStart),
      end: toHHMM(Math.max(breakStart + 1, breakEnd)),
    })
    setBreakError('')
  }

  function openGap(day: number, gap: BreakGap) {
    setBreakForm({ day, mode: 'gap', leftKey: gap.leftKey, rightKey: gap.rightKey, start: gap.start, end: gap.end })
    setBreakError('')
  }

  function mergeBreak(day: number, gap: BreakGap) {
    const right = draft[day].find((interval) => interval.key === gap.rightKey)
    if (
      right &&
      right.id !== null &&
      !window.confirm(`Убрать перерыв ${gap.start}–${gap.end}? Интервалы объединятся.`)
    ) {
      return
    }
    const next = cloneDraft(draft)
    const rightInterval = next[day].find((interval) => interval.key === gap.rightKey)
    if (!rightInterval) return
    next[day] = next[day]
      .filter((interval) => interval.key !== gap.rightKey)
      .map((interval) =>
        interval.key === gap.leftKey ? { ...interval, endTime: rightInterval.endTime } : interval
      )
    onChange(next)
  }

  function applyBreak() {
    if (!breakForm) return
    const day = breakForm.day
    const breakStart = toMin(breakForm.start)
    const breakEnd = toMin(breakForm.end)
    if (breakEnd <= breakStart) {
      setBreakError('Окончание перерыва должно быть позже его начала')
      return
    }
    const next = cloneDraft(draft)
    if (breakForm.mode === 'split') {
      const target = next[day].find((interval) => interval.key === breakForm.intervalKey)
      if (!target) return
      if (breakStart <= toMin(target.startTime) || breakEnd >= toMin(target.endTime)) {
        setBreakError('Перерыв должен находиться внутри интервала')
        return
      }
      const first: DraftInterval = { ...target, endTime: breakForm.start }
      const second: DraftInterval = {
        key: nextKey(),
        id: null,
        startTime: breakForm.end,
        endTime: target.endTime,
      }
      next[day] = next[day].flatMap((interval) =>
        interval.key === target.key ? [first, second] : [interval]
      )
    } else {
      const left = next[day].find((interval) => interval.key === breakForm.leftKey)
      const right = next[day].find((interval) => interval.key === breakForm.rightKey)
      if (!left || !right) return
      if (breakStart <= toMin(left.startTime) || breakEnd >= toMin(right.endTime)) {
        setBreakError('Перерыв выходит за границы смены')
        return
      }
      left.endTime = breakForm.start
      right.startTime = breakForm.end
    }
    next[day] = sortIntervals(next[day])
    const error = validateDay(next[day])
    if (error) {
      setBreakError(error)
      return
    }
    onChange(next)
    setBreakForm(null)
    setBreakError('')
  }

  return (
    <div className="se-week">
      <div className="se-row-main se-axis-row" aria-hidden="true">
        <div className="se-day-cell" />
        <div className="se-axis">
          {ticks.map((tick) => (
            <span key={tick} className="se-axis-tick" style={{ left: `${tickPct(tick)}%` }}>
              {toHHMM(tick)}
            </span>
          ))}
        </div>
        <div className="se-side-cell" />
      </div>

      {WEEKDAY_NUMBERS.map((day) => {
        const name = WEEKDAYS[day - 1]
        const intervals = sortIntervals(draft[day])
        const working = intervals.length > 0
        const gaps = breaksOf(intervals)
        const dirty = !sameDay(original[day], draft[day])
        const validation = validateDay(intervals)
        const serverError = dayErrors[day]
        const isExpanded = expanded === day && !readOnly
        return (
          <div
            key={day}
            className={`se-row ${working ? '' : 'se-row-off'} ${dirty ? 'se-row-dirty' : ''}`}
          >
            <div className="se-row-main">
              <div className="se-day-cell">
                <button
                  type="button"
                  className="se-day-name"
                  onClick={() => setExpanded(isExpanded ? null : day)}
                  disabled={readOnly}
                  aria-expanded={isExpanded}
                >
                  {name}
                  {dirty && <span className="se-dirty-dot" title="Есть несохранённые изменения" />}
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={working}
                  aria-label={name}
                  className={`se-switch ${working ? 'se-switch-on' : ''}`}
                  disabled={readOnly || saving}
                  onClick={() => toggleDay(day)}
                >
                  <span className="se-switch-knob" />
                  <span className="se-switch-text">{working ? 'Рабочий' : 'Выходной'}</span>
                </button>
              </div>

              <div className="se-track-wrap">
                <Timeline intervals={intervals} gaps={gaps} range={range} off={!working} />
                <div className="se-chips">
                  {intervals.map((interval) => (
                    <span key={interval.key} className="se-chip">
                      {interval.startTime}–{interval.endTime}
                    </span>
                  ))}
                  {gaps.map((gap) => (
                    <span key={gap.leftKey} className="se-chip se-chip-break">
                      перерыв {gap.start}–{gap.end}
                    </span>
                  ))}
                  {!working && <span className="se-chip se-chip-off">Выходной</span>}
                </div>
              </div>

              <div className="se-side-cell">
                <span className="se-duration">
                  {working ? formatDuration(dayMinutes(intervals)) : '—'}
                </span>
                {!readOnly && (
                  <button
                    type="button"
                    className="se-btn se-btn-ghost se-btn-sm"
                    aria-label={`Настроить ${name}`}
                    onClick={() => setExpanded(isExpanded ? null : day)}
                  >
                    {isExpanded ? 'Свернуть' : 'Настроить'}
                  </button>
                )}
              </div>
            </div>

            {(validation || serverError) && (
              <p className="se-row-error" role="alert">
                {validation || serverError}
              </p>
            )}

            {isExpanded && (
              <div className="se-editor">
                {intervals.map((interval, index) => (
                  <div key={interval.key} className="se-interval">
                    <input
                      type="time"
                      className="se-input se-input-time"
                      value={interval.startTime}
                      aria-label={`${name} — начало ${index + 1}`}
                      onChange={(event) => updateInterval(day, interval.key, { startTime: event.target.value })}
                    />
                    <span className="se-interval-dash">–</span>
                    <input
                      type="time"
                      className="se-input se-input-time"
                      value={interval.endTime}
                      aria-label={`${name} — конец ${index + 1}`}
                      onChange={(event) => updateInterval(day, interval.key, { endTime: event.target.value })}
                    />
                    <button
                      type="button"
                      className="se-btn se-btn-ghost se-btn-sm"
                      aria-label={`Добавить перерыв в ${interval.startTime}–${interval.endTime}`}
                      onClick={() => openSplit(day, interval)}
                    >
                      Перерыв
                    </button>
                    <button
                      type="button"
                      className="se-btn se-btn-danger se-btn-sm"
                      aria-label={`Удалить интервал ${interval.startTime}–${interval.endTime} (${name})`}
                      onClick={() => removeInterval(day, interval)}
                    >
                      Удалить
                    </button>
                  </div>
                ))}

                {intervals.length === 0 && (
                  <p className="se-hint">
                    День отмечен как выходной. Добавьте интервал, чтобы сделать его рабочим.
                  </p>
                )}

                <div className="se-editor-actions">
                  <button type="button" className="se-btn se-btn-soft se-btn-sm" onClick={() => addInterval(day)}>
                    Добавить интервал
                  </button>
                  <button type="button" className="se-btn se-btn-ghost se-btn-sm" onClick={() => onCopy(day)}>
                    Скопировать этот день
                  </button>
                </div>

                {gaps.length > 0 && (
                  <div className="se-breaks">
                    {gaps.map((gap) => (
                      <div key={gap.leftKey} className="se-break-row">
                        <span className="se-break-label">
                          Перерыв {gap.start}–{gap.end}
                        </span>
                        <button
                          type="button"
                          className="se-btn se-btn-ghost se-btn-sm"
                          aria-label={`Изменить перерыв ${gap.start}–${gap.end}`}
                          onClick={() => openGap(day, gap)}
                        >
                          Изменить
                        </button>
                        <button
                          type="button"
                          className="se-btn se-btn-danger se-btn-sm"
                          aria-label={`Убрать перерыв ${gap.start}–${gap.end}`}
                          onClick={() => mergeBreak(day, gap)}
                        >
                          Убрать
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {breakForm && breakForm.day === day && (
                  <div className="se-break-form">
                    <label className="se-field">
                      <span className="se-label">Начало перерыва</span>
                      <input
                        type="time"
                        className="se-input se-input-time"
                        value={breakForm.start}
                        onChange={(event) => setBreakForm({ ...breakForm, start: event.target.value })}
                      />
                    </label>
                    <label className="se-field">
                      <span className="se-label">Конец перерыва</span>
                      <input
                        type="time"
                        className="se-input se-input-time"
                        value={breakForm.end}
                        onChange={(event) => setBreakForm({ ...breakForm, end: event.target.value })}
                      />
                    </label>
                    {breakError && (
                      <p className="se-alert se-alert-error" role="alert">
                        {breakError}
                      </p>
                    )}
                    <div className="se-editor-actions">
                      <button type="button" className="se-btn se-btn-primary se-btn-sm" onClick={applyBreak}>
                        Применить перерыв
                      </button>
                      <button
                        type="button"
                        className="se-btn se-btn-ghost se-btn-sm"
                        onClick={() => {
                          setBreakForm(null)
                          setBreakError('')
                        }}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}

                <p className="se-hint">
                  Перерыв — это промежуток между двумя интервалами. Все изменения применятся после
                  «Сохранить расписание».
                </p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}