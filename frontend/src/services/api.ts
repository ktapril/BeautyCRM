const API_URL = '/api'

export interface AuthResponse {
  token: string
  id: number
  fullName: string
  email: string
  role: 'OWNER' | 'ADMIN' | 'MASTER' | 'CLIENT'
  masterId: number | null
}

// The backend answers errors as {"message": "..."}; show only the text, not the raw JSON.
async function readErrorMessage(response: Response): Promise<string> {
  const text = await response.text()

  try {
    const data = JSON.parse(text)
    if (data && typeof data.message === 'string' && data.message) {
      return data.message
    }
  } catch {
    // not JSON: plain text
  }

  if (response.status === 401) return 'Сессия истекла. Войдите снова.'
  if (response.status === 403) return 'Недостаточно прав для этого действия.'

  return text || 'Ошибка запроса'
}

async function apiFetch(url: string, options: RequestInit = {}) {
  const token = sessionStorage.getItem('authToken')

  const headers = new Headers(options.headers)

  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(url, { ...options, headers })

  if (!response.ok) {
    if (response.status === 401 && token) {
      // token expired, or the account was disabled: drop the session, show the login screen
      sessionStorage.removeItem('authToken')
      sessionStorage.removeItem('authUser')
      window.location.reload()
    }

    throw new Error(await readErrorMessage(response))
  }

  return response
}

export async function register(data: {
  fullName: string
  email: string
  phone: string
  password: string
}) {
  const response = await apiFetch(`${API_URL}/auth/register`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return response.text()
}

export async function login(data: { email: string; password: string }) {
  const response = await apiFetch(`${API_URL}/auth/login`, {
    method: 'POST',
    body: JSON.stringify(data),
  })

  const result: AuthResponse = await response.json()
  sessionStorage.setItem('authToken', result.token)
  sessionStorage.setItem('authUser', JSON.stringify({
    id: result.id,
    fullName: result.fullName,
    email: result.email,
    role: result.role,
    masterId: result.masterId ?? null,
  }))

  return result
}

export async function verifyEmail(token: string) {
  const response = await apiFetch(
    `${API_URL}/auth/verify-email?token=${encodeURIComponent(token)}`
  )
  return response.text()
}

export function logout() {
  sessionStorage.removeItem('authToken')
  sessionStorage.removeItem('authUser')
}

export function getCurrentUser() {
  const user = sessionStorage.getItem('authUser')
  return user ? JSON.parse(user) : null
}

export async function getClients() {
  const response = await apiFetch(`${API_URL}/clients`)
  return response.json()
}

export async function createClient(client: {
  fullName: string
  phone: string
  email: string
  notes: string
}) {
  const response = await apiFetch(`${API_URL}/clients`, {
    method: 'POST',
    body: JSON.stringify(client),
  })
  return response.json()
}

export async function updateClient(id: number, client: {
  fullName: string
  phone: string
  email: string
  notes: string
}) {
  const response = await apiFetch(`${API_URL}/clients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(client),
  })
  return response.json()
}

export async function deleteClient(id: number) {
  await apiFetch(`${API_URL}/clients/${id}`, { method: 'DELETE' })
}

export async function getAppointments() {
  const response = await apiFetch(`${API_URL}/appointments`)
  return response.json()
}

export async function uploadClientPhoto(id: number, file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiFetch(`${API_URL}/clients/${id}/photo`, {
    method: 'POST',
    body: formData,
  })

  return response.json()
}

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
export interface Staff {
  id: number
  fullName: string
  email: string
  phone: string
  role: 'ADMIN' | 'MASTER'
  enabled: boolean
  masterId: number | null
  createdAt: string
}

export interface StaffRequest {
  fullName?: string
  email?: string
  phone?: string
  password?: string
  role: 'ADMIN' | 'MASTER'
  masterId: number | null
}

export async function getStaff(): Promise<Staff[]> {
  const response = await apiFetch(`${API_URL}/staff`)
  return response.json()
}

export async function createStaff(staff: StaffRequest): Promise<Staff> {
  const response = await apiFetch(`${API_URL}/staff`, {
    method: 'POST',
    body: JSON.stringify(staff),
  })
  return response.json()
}

export async function updateStaff(id: number, staff: StaffRequest): Promise<Staff> {
  const response = await apiFetch(`${API_URL}/staff/${id}`, {
    method: 'PUT',
    body: JSON.stringify(staff),
  })
  return response.json()
}

export async function setStaffEnabled(id: number, enabled: boolean): Promise<Staff> {
  const response = await apiFetch(
    `${API_URL}/staff/${id}/status?enabled=${enabled}`,
    { method: 'PATCH' }
  )
  return response.json()
}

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

export async function getMyAppointments(): Promise<MasterAppointment[]> {
  const response = await apiFetch(`${API_URL}/appointments/my`)
  return response.json()
}

// ---------------------------------------------------------------------------
// Service catalog, master services, schedule, free slots, creating appointments
// (backend API only; screens for them are not built yet)
// ---------------------------------------------------------------------------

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

export interface ServiceMaster {
  masterId: number
  fullName: string
  specialization: string | null
  customPrice: number | null
  customDurationMinutes: number | null
  effectivePrice: number
  effectiveDurationMinutes: number
}

export interface WorkingHoursItem {
  id: number
  weekday: number // 1 = Monday ... 7 = Sunday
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

export interface AppointmentInput {
  clientId: number
  masterId: number
  serviceId: number
  startTime: string // "YYYY-MM-DDTHH:mm:ss"
  notes?: string
}

async function sendJson(url: string, method: string, body?: unknown) {
  return apiFetch(url, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

// --- catalog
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

// --- which master performs which service
export async function getMasterServices(masterId: number): Promise<MasterServiceItem[]> {
  return (await apiFetch(`${API_URL}/masters/${masterId}/services`)).json()
}

export async function getServiceMasters(serviceId: number): Promise<ServiceMaster[]> {
  return (await apiFetch(`${API_URL}/services/${serviceId}/masters`)).json()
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

// --- schedule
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

// --- free slots and booking
export async function getAvailability(masterId: number, serviceId: number, date: string): Promise<Availability> {
  const query = `serviceId=${serviceId}&date=${encodeURIComponent(date)}`
  return (await apiFetch(`${API_URL}/masters/${masterId}/availability?${query}`)).json()
}

export async function createAppointment(data: AppointmentInput) {
  return (await sendJson(`${API_URL}/appointments`, 'POST', data)).json()
}

