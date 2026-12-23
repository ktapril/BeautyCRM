import { API_URL, apiFetch, sendJson } from './http'

export interface WorkingHoursItem {
  id: number
  weekday: number // 1 = понедельник ... 7 = воскресенье
  startTime: string // "HH:mm"
  endTime: string
}

export interface TimeOffItem {
  id: number
  startAt: string // "YYYY-MM-DDTHH:mm:ss"
  endAt: string
  type: 'DAY_OFF' | 'VACATION' | 'SICK_LEAVE' | 'BREAK' | 'OTHER'
  reason: string | null
}

export interface TimeOffInput {
  startAt: string
  endAt: string
  type: TimeOffItem['type']
  reason?: string
}

export interface MasterSchedule {
  masterId: number
  workingHours: WorkingHoursItem[]
  timeOff: TimeOffItem[]
}

export interface Availability {
  masterId: number
  serviceId: number
  date: string
  durationMinutes: number
  stepMinutes: number
  slots: { start: string; end: string }[]
}

export async function getMasterSchedule(masterId: number, from?: string): Promise<MasterSchedule> {
  const query = from ? `?from=${encodeURIComponent(from)}` : ''
  return (await apiFetch(`${API_URL}/masters/${masterId}/schedule${query}`)).json()
}

export async function addWorkingHours(
  masterId: number,
  data: { weekday: number; startTime: string; endTime: string }
): Promise<WorkingHoursItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/working-hours`, 'POST', data)).json()
}

export async function updateWorkingHours(
  masterId: number,
  id: number,
  data: { weekday: number; startTime: string; endTime: string }
): Promise<WorkingHoursItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/working-hours/${id}`, 'PUT', data)).json()
}

export async function deleteWorkingHours(masterId: number, id: number) {
  await apiFetch(`${API_URL}/masters/${masterId}/working-hours/${id}`, { method: 'DELETE' })
}

export async function addTimeOff(masterId: number, data: TimeOffInput): Promise<TimeOffItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/time-off`, 'POST', data)).json()
}

export async function updateTimeOff(masterId: number, id: number, data: TimeOffInput): Promise<TimeOffItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/time-off/${id}`, 'PUT', data)).json()
}

export async function deleteTimeOff(masterId: number, id: number) {
  await apiFetch(`${API_URL}/masters/${masterId}/time-off/${id}`, { method: 'DELETE' })
}

/** Свободные слоты: их считает backend, фронт только показывает предложенное. */
export async function getAvailability(masterId: number, serviceId: number, date: string): Promise<Availability> {
  const query = `serviceId=${serviceId}&date=${encodeURIComponent(date)}`
  return (await apiFetch(`${API_URL}/masters/${masterId}/availability?${query}`)).json()
}