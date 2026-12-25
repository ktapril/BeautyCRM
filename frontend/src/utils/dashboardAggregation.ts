import type { Appointment, Master } from '../types/models'

/**
 * Период для статистики.
 *
 * Все вычисления работают со строковыми датами YYYY-MM-DD в часовом поясе
 * Europe/Moscow (через Intl.DateTimeFormat), чтобы не было расхождений
 * с backend, который хранит startTime как LocalDateTime в Moscow time.
 */
export type Period = 'today' | 'week' | 'month'

export interface PeriodRange {
  from: string // YYYY-MM-DD
  to: string   // YYYY-MM-DD
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

function dateStr(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * Возвращает части даты (год, месяц, день) в часовом поясе Europe/Moscow.
 * Используется вместо локального времени браузера, чтобы «сегодня» на фронте
 * совпадало с «сегодня» на backend.
 */
function getMoscowParts(date: Date): { y: number; m: number; d: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Moscow',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = formatter.formatToParts(date)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  return { y: get('year'), m: get('month'), d: get('day') }
}

/** Текущая дата в Europe/Moscow в формате YYYY-MM-DD. */
export function getMoscowToday(now: Date = new Date()): string {
  const { y, m, d } = getMoscowParts(now)
  return dateStr(y, m, d)
}

/**
 * Возвращает диапазон дат для выбранного периода.
 * Все расчёты ведутся в Europe/Moscow, чтобы не зависеть от локали браузера.
 */
export function getPeriodRange(period: Period, now: Date = new Date()): PeriodRange {
  const { y, m, d } = getMoscowParts(now)

  if (period === 'today') {
    const todayStr = dateStr(y, m, d)
    return { from: todayStr, to: todayStr }
  }

  if (period === 'week') {
    const jsDate = new Date(y, m - 1, d)
    const dayOfWeek = jsDate.getDay() // 0=Sun, 1=Mon...6=Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const monday = new Date(y, m - 1, d + mondayOffset)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    return {
      from: dateStr(monday.getFullYear(), monday.getMonth() + 1, monday.getDate()),
      to: dateStr(sunday.getFullYear(), sunday.getMonth() + 1, sunday.getDate()),
    }
  }

  // month
  const firstDay = dateStr(y, m, 1)
  const lastDayDate = new Date(y, m, 0)
  const lastDay = dateStr(y, m, lastDayDate.getDate())
  return { from: firstDay, to: lastDay }
}

/**
 * Проверяет, попадает ли запись в период.
 * Сравнивает только дату (первые 10 символов startTime), игнорируя время и timezone.
 */
export function isInPeriod(startTime: string, from: string, to: string): boolean {
  const datePart = startTime.slice(0, 10)
  return datePart >= from && datePart <= to
}

/** Фильтрует записи по периоду. */
export function filterByPeriod<T extends { startTime: string }>(
  items: T[],
  from: string,
  to: string
): T[] {
  return items.filter((item) => isInPeriod(item.startTime, from, to))
}

/** Подсчитывает количество записей по статусам. */
export function countByStatus(appointments: Appointment[]): Record<string, number> {
  const counts: Record<string, number> = {
    SCHEDULED: 0,
    CONFIRMED: 0,
    COMPLETED: 0,
    CANCELED: 0,
    NO_SHOW: 0,
  }
  for (const a of appointments) {
    if (a.status in counts) {
      counts[a.status]++
    }
  }
  return counts
}

/**
 * Рассчитывает выручку за период.
 * Учитывает только записи со статусом COMPLETED и price != null.
 */
export function calculateRevenue(appointments: Appointment[]): number {
  return appointments
    .filter((a) => a.status === 'COMPLETED' && a.price != null)
    .reduce((sum, a) => sum + (a.price ?? 0), 0)
}

/**
 * Рассчитывает средний чек за период.
 * Учитывает только завершённые записи с известной ценой.
 * Если таких записей нет, возвращает 0.
 */
export function calculateAverageCheck(appointments: Appointment[]): number {
  const completed = appointments.filter(
    (a) => a.status === 'COMPLETED' && a.price != null
  )
  if (completed.length === 0) return 0
  const revenue = completed.reduce((sum, a) => sum + (a.price ?? 0), 0)
  return revenue / completed.length
}

export interface PopularService {
  serviceName: string
  count: number
  completedCount: number
  revenue: number
}

/**
 * Возвращает топ-N услуг по количеству записей.
 * completedCount считает все COMPLETED (даже с price = null),
 * revenue — только COMPLETED с известной ценой.
 */
export function getPopularServices(
  appointments: Appointment[],
  limit = 5
): PopularService[] {
  const map = new Map<string, PopularService>()

  for (const a of appointments) {
    const key = a.serviceName
    let entry = map.get(key)
    if (!entry) {
      entry = { serviceName: key, count: 0, completedCount: 0, revenue: 0 }
      map.set(key, entry)
    }
    entry.count++
    if (a.status === 'COMPLETED') {
      entry.completedCount++
      if (a.price != null) {
        entry.revenue += a.price
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

export interface MasterLoadItem {
  masterId: number
  masterName: string
  total: number
  completed: number
  canceled: number
  noShow: number
  revenue: number
}

/** Рассчитывает загруженность мастеров за период. */
export function getMasterLoad(
  appointments: Appointment[],
  masters: Master[]
): MasterLoadItem[] {
  const map = new Map<number, MasterLoadItem>()

  for (const m of masters) {
    map.set(m.id, {
      masterId: m.id,
      masterName: m.fullName,
      total: 0,
      completed: 0,
      canceled: 0,
      noShow: 0,
      revenue: 0,
    })
  }

  for (const a of appointments) {
    let item = map.get(a.masterId)
    if (!item) {
      item = {
        masterId: a.masterId,
        masterName: `Мастер №${a.masterId}`,
        total: 0,
        completed: 0,
        canceled: 0,
        noShow: 0,
        revenue: 0,
      }
      map.set(a.masterId, item)
    }
    item.total++
    if (a.status === 'COMPLETED') {
      item.completed++
      if (a.price != null) item.revenue += a.price
    } else if (a.status === 'CANCELED') {
      item.canceled++
    } else if (a.status === 'NO_SHOW') {
      item.noShow++
    }
  }

  return Array.from(map.values()).sort((a, b) => b.total - a.total)
}