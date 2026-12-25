import { API_URL, apiFetch, sendJson } from './http'

export interface MasterAppointment {
  id: number
  clientName: string
  clientPhone: string
  serviceName: string
  startTime: string
  endTime: string
  status: string
  notes: string | null
}

export interface AppointmentInput {
  clientId: number
  masterId: number
  serviceId: number
  startTime: string // "YYYY-MM-DDTHH:mm:ss"
}

export async function getAppointments() {
  const response = await apiFetch(`${API_URL}/appointments`)
  return response.json()
}

/** Записи текущего мастера; доступ только у роли MASTER. */
export async function getMyAppointments(): Promise<MasterAppointment[]> {
  const response = await apiFetch(`${API_URL}/appointments/my`)
  return response.json()
}

export async function createAppointment(data: AppointmentInput) {
  return (await sendJson(`${API_URL}/appointments`, 'POST', data)).json()
}

export async function updateAppointment(id: number, data: AppointmentInput) {
  return (await sendJson(`${API_URL}/appointments/${id}`, 'PUT', data)).json()
}

/** Смена статуса записи через отдельный endpoint. */
export async function updateAppointmentStatus(id: number, status: string) {
  return (await sendJson(`${API_URL}/appointments/${id}/status`, 'PATCH', { status })).json()
}