import { getPreferences } from '../preferences'

export const WEEKDAYS = [
  'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье',
]

export const STATUS_LABELS: Record<string, string> = {
  SCHEDULED: 'Запланирована',
  CONFIRMED: 'Подтверждена',
  COMPLETED: 'Завершена',
  CANCELED: 'Отменена',
  NO_SHOW: 'Не пришёл',
}

export const TIME_OFF_LABELS: Record<string, string> = {
  DAY_OFF: 'Выходной',
  VACATION: 'Отпуск',
  SICK_LEAVE: 'Больничный',
  BREAK: 'Перерыв',
  OTHER: 'Другое',
}

export function errorText(error: unknown): string {
  return error instanceof Error && error.message ? error.message : 'Не удалось выполнить запрос'
}

export function money(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return `${Number(value).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ₽`
}

/** Today as YYYY-MM-DD in the browser's local time. */
export function todayIso(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a YYYY-MM-DD date, without time-zone surprises. */
export function isoWeekday(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  const js = new Date(year, month - 1, day).getDay() // 0 = Sunday
  return js === 0 ? 7 : js
}

/**
 * Display-only time formatting honouring the device preference.
 * Never use this for <input type="time"> values or slot keys - those must stay
 * "HH:mm"; use value.slice(11, 16) for machine-readable time.
 */
function displayTime(hours: string, minutes: string): string {
  if (getPreferences().timeFormat === '12h') {
    const hour = Number(hours)
    const suffix = hour < 12 ? 'AM' : 'PM'
    const hour12 = hour % 12 === 0 ? 12 : hour % 12
    return `${hour12}:${minutes} ${suffix}`
  }
  return `${hours}:${minutes}`
}

/** 2030-03-04T10:00:00 -> 04.03.2030, 10:00 (or the chosen date/time format). */
export function formatDateTime(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return value
  const date = getPreferences().dateFormat === 'yyyy-MM-dd'
    ? `${match[1]}-${match[2]}-${match[3]}`
    : `${match[3]}.${match[2]}.${match[1]}`
  return `${date}, ${displayTime(match[4], match[5])}`
}

/** Display time of an ISO date-time. Defaults to the previous "HH:mm" output. */
export function timeOf(value: string): string {
  const hours = value.slice(11, 13)
  const minutes = value.slice(14, 16)
  if (!/^\d{2}$/.test(hours) || !/^\d{2}$/.test(minutes)) return value.slice(11, 16)
  return displayTime(hours, minutes)
}

/** Value of <input type="datetime-local"> ("2030-03-04T10:00") -> backend format. */
export function withSeconds(local: string): string {
  return local.length === 16 ? `${local}:00` : local
}