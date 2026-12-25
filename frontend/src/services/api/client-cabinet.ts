import { API_URL, apiFetch, sendJson } from './http'
import type {
  ClientProfile,
  ClientAppointment,
  ClientAppointmentCreateRequest,
  ClientAppointmentUpdateRequest,
  ClientProfileUpdateRequest,
} from '../../types/models'

/**
 * API клиентского кабинета.
 *
 * Все endpoints требуют роль CLIENT (проверка на backend через @PreAuthorize).
 * clientId определяется на backend из авторизованного пользователя —
 * frontend никогда не передаёт clientId в запросах.
 *
 * Имена функций используют префикс "my", чтобы не конфликтовать
 * с административными функциями из clients.ts (uploadClientPhoto и т.д.).
 */

// ---------------------------------------------------------------------------
// Профиль
// ---------------------------------------------------------------------------

/** Получить профиль текущего клиента. */
export async function getMyClientProfile(): Promise<ClientProfile> {
  const response = await apiFetch(`${API_URL}/client-cabinet/profile`)
  return response.json()
}

/** Обновить профиль текущего клиента (имя, телефон, email). */
export async function updateMyClientProfile(
  data: ClientProfileUpdateRequest
): Promise<ClientProfile> {
  const response = await sendJson(
    `${API_URL}/client-cabinet/profile`,
    'PUT',
    data
  )
  return response.json()
}

/** Загрузить или заменить фотографию профиля. */
export async function uploadMyClientPhoto(file: File): Promise<ClientProfile> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiFetch(`${API_URL}/client-cabinet/photo`, {
    method: 'POST',
    body: formData,
  })
  return response.json()
}

/** Удалить фотографию профиля. */
export async function deleteMyClientPhoto(): Promise<ClientProfile> {
  const response = await apiFetch(`${API_URL}/client-cabinet/photo`, {
    method: 'DELETE',
  })
  return response.json()
}

// ---------------------------------------------------------------------------
// Записи
// ---------------------------------------------------------------------------

/** Получить все записи текущего клиента. */
export async function getMyClientAppointments(): Promise<ClientAppointment[]> {
  const response = await apiFetch(`${API_URL}/client-cabinet/appointments`)
  return response.json()
}

/** Создать новую запись. clientId определяется на backend. */
export async function createMyClientAppointment(
  data: ClientAppointmentCreateRequest
): Promise<ClientAppointment> {
  const response = await sendJson(
    `${API_URL}/client-cabinet/appointments`,
    'POST',
    data
  )
  return response.json()
}

/** Перенести запись (изменить услугу/мастера/время). clientId определяется на backend. */
export async function updateMyClientAppointment(
  id: number,
  data: ClientAppointmentUpdateRequest
): Promise<ClientAppointment> {
  const response = await sendJson(
    `${API_URL}/client-cabinet/appointments/${id}`,
    'PUT',
    data
  )
  return response.json()
}

/** Отменить запись. clientId определяется на backend. */
export async function cancelMyClientAppointment(id: number): Promise<void> {
  await apiFetch(`${API_URL}/client-cabinet/appointments/${id}/cancel`, {
    method: 'PATCH',
  })
}