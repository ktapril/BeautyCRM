import type { SessionUser, UserRole } from '../../types/models'
import { API_URL, apiFetch } from './http'

/** Ответ входа: данные сессии плюс токен. Форма ответа сервера не менялась. */
export interface AuthResponse extends SessionUser {
  token: string
}

export async function register(data: {
  fullName: string
  email: string
  phone: string
  password: string
}): Promise<string> {
  const response = await apiFetch(`${API_URL}/auth/register`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return response.text()
}

export async function login(data: { email: string; password: string }): Promise<AuthResponse> {
  const response = await apiFetch(`${API_URL}/auth/login`, {
    method: 'POST',
    body: JSON.stringify(data),
  })
  const result: AuthResponse = await response.json()
  const session: SessionUser = {
    id: result.id,
    fullName: result.fullName,
    email: result.email,
    role: result.role,
    masterId: result.masterId ?? null,
    avatarUrl: result.avatarUrl ?? null,
  }
  sessionStorage.setItem('authToken', result.token)
  sessionStorage.setItem('authUser', JSON.stringify(session))
  return result
}

export async function verifyEmail(token: string): Promise<string> {
  const response = await apiFetch(
    `${API_URL}/auth/verify-email?token=${encodeURIComponent(token)}`
  )
  return response.text()
}

export function logout(): void {
  sessionStorage.removeItem('authToken')
  sessionStorage.removeItem('authUser')
}

const USER_ROLES: readonly UserRole[] = ['OWNER', 'ADMIN', 'MASTER', 'CLIENT']

/**
 * Проверяет объект из хранилища перед тем, как считать его пользователем.
 * Значения полей не нормализуются: либо объект уже соответствует SessionUser,
 * либо сессия считается некорректной.
 * 
 * Поле avatarUrl опциональное — старые сессии без него остаются валидными.
 */
function isSessionUser(value: unknown): value is SessionUser {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  const { id, fullName, email, role, masterId } = candidate
  return (
    typeof id === 'number' && Number.isFinite(id) &&
    typeof fullName === 'string' && fullName.trim().length > 0 &&
    typeof email === 'string' &&
    typeof role === 'string' && USER_ROLES.some((allowed) => allowed === role) &&
    (masterId === null || (typeof masterId === 'number' && Number.isFinite(masterId)))
  )
}

/**
 * Текущий пользователь из sessionStorage. Битый JSON, посторонний объект или
 * неполный набор полей дают null — приложение покажет форму входа вместо падения.
 * Хранилище здесь не изменяется: очистка сессии — это logout() и обработка 401.
 */
export function getCurrentUser(): SessionUser | null {
  const raw = sessionStorage.getItem('authUser')
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  return isSessionUser(parsed) ? parsed : null
}