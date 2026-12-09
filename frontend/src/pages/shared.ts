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

/** 2030-03-04T10:00:00 -> 04.03.2030, 10:00 */
export function formatDateTime(value: string): string {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  return match ? `${match[3]}.${match[2]}.${match[1]}, ${match[4]}:${match[5]}` : value
}

export function timeOf(value: string): string {
  return value.slice(11, 16)
}

/** Value of <input type="datetime-local"> ("2030-03-04T10:00") -> backend format. */
export function withSeconds(local: string): string {
  return local.length === 16 ? `${local}:00` : local
}
