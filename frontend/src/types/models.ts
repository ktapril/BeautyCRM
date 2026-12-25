/**
 * Полные доменные модели приложения.
 *
 * Лежат отдельно от src/types.ts, где описаны *Lite-формы для страниц.
 * Модуль чистых типов: ничего не импортирует, поэтому его можно использовать
 * из любого слоя без риска циклических зависимостей.
 */

export interface Client {
  id: number
  fullName: string
  phone: string
  email: string
  notes: string
  photoUrl: string | null
  deleted: boolean
}

export interface Master {
  id: number
  fullName: string
  specialization: string
  phone: string
  email: string
  deleted: boolean
  photoUrl: string | null
}

export interface Appointment {
  id: number
  clientId: number
  masterId: number
  serviceId: number | null
  serviceName: string
  startTime: string
  endTime: string
  status: string
  notes: string
  price: number | null
}

/** С чем открыта общая форма записи (создание или редактирование). */
export interface AppointmentEditorState {
  appointmentId: number | null
  client: { id: number; fullName: string; phone: string } | null
  masterId: number | null
  serviceId: number | null
  date: string
  time: string
  notes: string
}

export type UserRole = 'OWNER' | 'ADMIN' | 'MASTER' | 'CLIENT'

/**
 * Пользователь в сессии: то, что login() кладёт в sessionStorage под authUser
 * и что возвращает getCurrentUser(). Описан отдельно, а не через
 * Omit<AuthResponse, 'token'>, чтобы модуль типов не зависел от services/api.
 *
 * Поле masterId заполнено только у MASTER и может быть null, если карточка
 * мастера к аккаунту не привязана.
 * 
 * Поле avatarUrl заполняется из photoUrl связанной карточки мастера/клиента.
 * Для OWNER и ADMIN всегда null (фронтенд показывает инициалы).
 */
export interface SessionUser {
  id: number
  fullName: string
  email: string
  role: UserRole
  masterId: number | null
  avatarUrl?: string | null
}

// ============================================================================
// DTO клиентского кабинета (backend: ClientProfileResponse, ClientAppointmentResponse)
// ============================================================================

/** Профиль текущего клиента. */
export interface ClientProfile {
  id: number
  fullName: string
  email: string
  phone: string
  photoUrl: string | null
  emailVerified: boolean
  pendingEmail: string | null
}

/** Запись в клиентском кабинете. */
export interface ClientAppointment {
  id: number
  serviceName: string
  masterId: number
  masterName: string
  masterPhotoUrl: string | null
  startTime: string
  endTime: string
  price: number | null
  durationMinutes: number
  status: string
  notes: string | null
}

/** Запрос на создание записи клиентом. clientId НЕ передаётся. */
export interface ClientAppointmentCreateRequest {
  serviceId: number
  masterId: number
  startTime: string
  notes?: string
}

/** Запрос на перенос записи клиентом. Все поля опциональны. clientId НЕ передаётся. */
export interface ClientAppointmentUpdateRequest {
  serviceId?: number | null
  masterId?: number | null
  startTime?: string | null
  notes?: string | null
}

/** Запрос на обновление профиля клиента. */
export interface ClientProfileUpdateRequest {
  fullName?: string
  phone?: string
  email?: string
}