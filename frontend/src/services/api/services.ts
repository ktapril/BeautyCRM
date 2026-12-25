import { API_URL, apiFetch, sendJson } from './http'

/** Услуга каталога: текущие цена и длительность. */
export interface CatalogService {
  id: number
  name: string
  description: string | null
  price: number
  durationMinutes: number
  active: boolean
}

export interface ServiceInput {
  name: string
  description?: string
  price: number
  durationMinutes: number
  active?: boolean
}

/** Мастер, оказывающий услугу; контактные данные намеренно не включены. */
export interface ServiceMaster {
  masterId: number
  fullName: string
  specialization: string | null
  photoUrl: string | null
  customPrice: number | null
  customDurationMinutes: number | null
  effectivePrice: number
  effectiveDurationMinutes: number
}

export async function getServices(includeInactive = false): Promise<CatalogService[]> {
  return (await apiFetch(`${API_URL}/services?includeInactive=${includeInactive}`)).json()
}

export async function getService(id: number): Promise<CatalogService> {
  return (await apiFetch(`${API_URL}/services/${id}`)).json()
}

export async function createService(data: ServiceInput): Promise<CatalogService> {
  return (await sendJson(`${API_URL}/services`, 'POST', data)).json()
}

export async function updateService(id: number, data: ServiceInput): Promise<CatalogService> {
  return (await sendJson(`${API_URL}/services/${id}`, 'PUT', data)).json()
}

export async function setServiceActive(id: number, active: boolean): Promise<CatalogService> {
  return (await sendJson(`${API_URL}/services/${id}/status`, 'PATCH', { active })).json()
}

export async function deleteService(id: number) {
  await apiFetch(`${API_URL}/services/${id}`, { method: 'DELETE' })
}

/** Мастера услуги — запрос идёт от serviceId, поэтому живёт в каталоге. */
export async function getServiceMasters(serviceId: number): Promise<ServiceMaster[]> {
  return (await apiFetch(`${API_URL}/services/${serviceId}/masters`)).json()
}