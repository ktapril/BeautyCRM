import { API_URL, apiFetch, sendJson } from './http'

export interface SalonSettings {
  id: number
  name: string
  address: string | null
  phone: string | null
  email: string | null
  description: string | null
  /** Хранится, но правилами пока не читается — показывается только для чтения. */
  timezone: string
  slotStepMinutes: number
  minBookingLeadMinutes: number
  /** Задел под онлайн-отмену — показывается только для чтения. */
  minCancelHours: number
  /** Не редактируется: SalonContext требует активный салон. */
  active: boolean
  createdAt: string | null
  /** Ровно те значения, которые принимает chk_salons_slot_step. */
  allowedSlotSteps: number[]
}

export interface SalonSettingsInput {
  name: string
  address?: string | null
  phone?: string | null
  email?: string | null
  description?: string | null
  slotStepMinutes: number
  minBookingLeadMinutes: number
}

export async function getSalonSettings(): Promise<SalonSettings> {
  return (await apiFetch(`${API_URL}/salon/settings`)).json()
}

export async function updateSalonSettings(data: SalonSettingsInput): Promise<SalonSettings> {
  return (await sendJson(`${API_URL}/salon/settings`, 'PUT', data)).json()
}