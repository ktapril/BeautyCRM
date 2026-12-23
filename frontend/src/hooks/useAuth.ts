import { useEffect, useState } from 'react'
import { getCurrentUser, login, logout, register, verifyEmail } from '../services/api'
import type { SessionUser } from '../types/models'

/**
 * Сессия и вход в приложение.
 *
 * Перенесено из App.tsx без изменений: то же ленивое чтение сессии из
 * sessionStorage, тот же эффект verify-email (один раз при монтировании),
 * тот же порядок вызовов API и те же тексты ошибок.
 *
 * Вызывать ровно один раз, в App: у эффекта verify-email и у состояния сессии
 * один владелец. Сами экраны авторизации живут в components/auth.
 *
 * Тип SessionUser нужен потому, что getCurrentUser() возвращает any:
 * аннотация состояния возвращает проверку ролей и полей компилятору,
 * не меняя ни одного условия в коде.
 */
export function useAuth() {
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(() => getCurrentUser())
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authForm, setAuthForm] = useState({ fullName: '', phone: '', email: '', password: '' })
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    if (window.location.pathname === '/verify-email' && token) {
      verifyEmail(token)
        .then(setAuthMessage)
        .catch((error) => setAuthError(error.message))
        .finally(() => window.history.replaceState({}, '', '/'))
    }
  }, [])

  const handleAuth = async () => {
    setAuthError('')
    setAuthMessage('')
    setAuthLoading(true)
    try {
      if (authMode === 'register') {
        const message = await register(authForm)
        setAuthMessage(message)
        setAuthMode('login')
      } else {
        const user = await login({
          email: authForm.email,
          password: authForm.password,
        })
        setCurrentUser(user)
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Ошибка авторизации')
    } finally {
      setAuthLoading(false)
    }
  }

  function handleLogout() {
    logout()
    setCurrentUser(null)
  }

  return {
    currentUser,
    authMode,
    setAuthMode,
    authForm,
    setAuthForm,
    authError,
    setAuthError,
    authMessage,
    setAuthMessage,
    authLoading,
    handleAuth,
    handleLogout,
  }
}