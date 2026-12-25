import { useEffect, useState } from 'react'
import { getCurrentUser, login, logout, register, verifyEmail } from '../services/api'
import type { SessionUser } from '../types/models'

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

  function updateAvatar(newAvatarUrl: string | null) {
    setCurrentUser((prev) => {
      if (!prev) return null
      const updated = { ...prev, avatarUrl: newAvatarUrl }
      sessionStorage.setItem('authUser', JSON.stringify(updated))
      return updated
    })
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
    updateAvatar,
  }
}