/**
 * Общий транспорт API-слоя: базовый префикс, обёртка над fetch и отправка JSON.
 *
 * Модуль внутренний: через index.ts наружу не реэкспортируется, поэтому
 * публичная поверхность API осталась ровно той же, что у прежнего api.ts.
 */

/** Базовый префикс всех запросов к backend. */
export const API_URL = '/api'

/** Backend отвечает ошибкой вида {"message": "..."} — показываем текст, а не сырой JSON. */
async function readErrorMessage(response: Response): Promise<string> {
  const text = await response.text()
  try {
    const data = JSON.parse(text)
    if (data && typeof data.message === 'string' && data.message) {
      return data.message
    }
  } catch {
    // не JSON: обычный текст
  }
  if (response.status === 401) return 'Сессия истекла. Войдите снова.'
  if (response.status === 403) return 'Недостаточно прав для этого действия.'
  return text || 'Ошибка запроса'
}

export async function apiFetch(url: string, options: RequestInit = {}) {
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
      // токен истёк или аккаунт отключён: сбрасываем сессию, показываем форму входа
      sessionStorage.removeItem('authToken')
      sessionStorage.removeItem('authUser')
      window.location.reload()
    }
    throw new Error(await readErrorMessage(response))
  }
  return response
}

export async function sendJson(url: string, method: string, body?: unknown) {
  return apiFetch(url, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}