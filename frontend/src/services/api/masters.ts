import { API_URL, apiFetch, sendJson } from './http'

export async function getMasters() {
  const response = await apiFetch(`${API_URL}/masters`)
  return response.json()
}

export async function createMaster(master: {
  fullName: string
  specialization: string
  phone: string
  email: string
}) {
  const response = await apiFetch(`${API_URL}/masters`, {
    method: 'POST',
    body: JSON.stringify(master),
  })
  return response.json()
}

export async function updateMaster(id: number, master: {
  fullName: string
  specialization: string
  phone: string
  email: string
}) {
  const response = await apiFetch(`${API_URL}/masters/${id}`, {
    method: 'PUT',
    body: JSON.stringify(master),
  })
  return response.json()
}

export async function deleteMaster(id: number) {
  await apiFetch(`${API_URL}/masters/${id}`, { method: 'DELETE' })
}

// --- какие услуги оказывает мастер (запросы идут от masterId)

/** Услуга мастера: значения каталога, личные и итоговые. */
export interface MasterServiceItem {
  serviceId: number
  name: string
  description: string | null
  active: boolean
  price: number
  durationMinutes: number
  customPrice: number | null
  customDurationMinutes: number | null
  effectivePrice: number
  effectiveDurationMinutes: number
}

export async function getMasterServices(masterId: number): Promise<MasterServiceItem[]> {
  return (await apiFetch(`${API_URL}/masters/${masterId}/services`)).json()
}

export async function addMasterService(
  masterId: number,
  data: { serviceId: number; customPrice?: number; customDurationMinutes?: number }
): Promise<MasterServiceItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/services`, 'POST', data)).json()
}

export async function updateMasterService(
  masterId: number,
  serviceId: number,
  data: { customPrice?: number | null; customDurationMinutes?: number | null }
): Promise<MasterServiceItem> {
  return (await sendJson(`${API_URL}/masters/${masterId}/services/${serviceId}`, 'PUT', data)).json()
}

export async function removeMasterService(masterId: number, serviceId: number) {
  await apiFetch(`${API_URL}/masters/${masterId}/services/${serviceId}`, { method: 'DELETE' })
}

export async function uploadMasterPhoto(id: number, file: File) {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiFetch(`${API_URL}/masters/${id}/photo`, {
    method: 'POST',
    body: formData,
  })
  return response.json()
}

export async function deleteMasterPhoto(id: number) {
  const response = await apiFetch(`${API_URL}/masters/${id}/photo`, {
    method: 'DELETE',
  })
  return response.json()
}