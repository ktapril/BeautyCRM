import type { MasterSchedule } from '../../services/api'

export interface DraftInterval {
  key: string
  id: number | null
  startTime: string
  endTime: string
}

export type WeekDraft = Record<number, DraftInterval[]>

export const WEEKDAY_NUMBERS = [1, 2, 3, 4, 5, 6, 7]

let keyCounter = 0
export function nextKey(): string {
  keyCounter += 1
  return `draft-${keyCounter}`
}

export const toMin = (value: string): number =>
  Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))

export const toHHMM = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

export function sortIntervals(list: DraftInterval[]): DraftInterval[] {
  return [...list].sort((a, b) => toMin(a.startTime) - toMin(b.startTime))
}

export function buildDraft(schedule: MasterSchedule | null): WeekDraft {
  const draft: WeekDraft = {}
  for (const day of WEEKDAY_NUMBERS) draft[day] = []
  if (!schedule) return draft
  for (const row of schedule.workingHours) {
    if (!draft[row.weekday]) draft[row.weekday] = []
    draft[row.weekday].push({
      key: `saved-${row.id}`,
      id: row.id,
      startTime: row.startTime,
      endTime: row.endTime,
    })
  }
  for (const day of WEEKDAY_NUMBERS) draft[day] = sortIntervals(draft[day])
  return draft
}

export function cloneDraft(draft: WeekDraft): WeekDraft {
  const copy: WeekDraft = {}
  for (const day of WEEKDAY_NUMBERS) copy[day] = draft[day].map((interval) => ({ ...interval }))
  return copy
}

export function validateDay(intervals: DraftInterval[]): string | null {
  for (const interval of intervals) {
    if (!interval.startTime || !interval.endTime) {
      return 'Укажите время начала и окончания каждого интервала'
    }
    if (toMin(interval.endTime) <= toMin(interval.startTime)) {
      return `Время окончания должно быть позже времени начала (${interval.startTime}–${interval.endTime})`
    }
  }
  const sorted = sortIntervals(intervals)
  for (let i = 1; i < sorted.length; i++) {
    if (toMin(sorted[i].startTime) < toMin(sorted[i - 1].endTime)) {
      return 'Интервалы одного дня не должны пересекаться'
    }
  }
  return null
}

export interface BreakGap {
  start: string
  end: string
  leftKey: string
  rightKey: string
}

export function breaksOf(intervals: DraftInterval[]): BreakGap[] {
  const sorted = sortIntervals(intervals)
  const gaps: BreakGap[] = []
  for (let i = 1; i < sorted.length; i++) {
    if (toMin(sorted[i].startTime) > toMin(sorted[i - 1].endTime)) {
      gaps.push({
        start: sorted[i - 1].endTime,
        end: sorted[i].startTime,
        leftKey: sorted[i - 1].key,
        rightKey: sorted[i].key,
      })
    }
  }
  return gaps
}

export function dayMinutes(intervals: DraftInterval[]): number {
  return intervals.reduce(
    (sum, interval) => sum + Math.max(0, toMin(interval.endTime) - toMin(interval.startTime)),
    0
  )
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} мин`
  if (rest === 0) return `${hours} ч`
  return `${hours} ч ${rest} мин`
}

export function sameDay(a: DraftInterval[], b: DraftInterval[]): boolean {
  const norm = (list: DraftInterval[]) =>
    sortIntervals(list).map((i) => `${i.id ?? 'new'}|${i.startTime}|${i.endTime}`).join(',')
  return norm(a) === norm(b)
}

export interface DayPlan {
  weekday: number
  deletes: number[]
  updates: { id: number; startTime: string; endTime: string }[]
  adds: { startTime: string; endTime: string }[]
}

export function planDay(
  weekday: number,
  original: DraftInterval[],
  draft: DraftInterval[]
): DayPlan | null {
  const originalById = new Map<number, DraftInterval>()
  for (const interval of original) {
    if (interval.id !== null) originalById.set(interval.id, interval)
  }
  const keptIds = new Set<number>()
  const updates: DayPlan['updates'] = []
  const adds: DayPlan['adds'] = []
  for (const interval of draft) {
    if (interval.id !== null && originalById.has(interval.id)) {
      keptIds.add(interval.id)
      const before = originalById.get(interval.id)!
      if (before.startTime !== interval.startTime || before.endTime !== interval.endTime) {
        updates.push({ id: interval.id, startTime: interval.startTime, endTime: interval.endTime })
      }
    } else {
      adds.push({ startTime: interval.startTime, endTime: interval.endTime })
    }
  }
  const deletes: number[] = []
  for (const [id] of originalById) {
    if (!keptIds.has(id)) deletes.push(id)
  }
  if (deletes.length === 0 && updates.length === 0 && adds.length === 0) return null
  // сначала сжимаем интервалы, потом расширяем — меньше временных пересечений
  updates.sort((a, b) => {
    const beforeA = originalById.get(a.id)!
    const beforeB = originalById.get(b.id)!
    const growA =
      toMin(a.endTime) - toMin(a.startTime) - (toMin(beforeA.endTime) - toMin(beforeA.startTime))
    const growB =
      toMin(b.endTime) - toMin(b.startTime) - (toMin(beforeB.endTime) - toMin(beforeB.startTime))
    return growA - growB
  })
  return { weekday, deletes, updates, adds }
}