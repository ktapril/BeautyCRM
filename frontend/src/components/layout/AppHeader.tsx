import { useState, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'

interface Props {
  salonName: string
  fullName: string
  avatarUrl?: string | null
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
}

/**
 * Извлекает инициалы из полного имени.
 * Берёт первые буквы первых двух слов, приводит к верхнему регистру.
 */
function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0][0].toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/**
 * Шапка оболочки OWNER/ADMIN: логотип, название салона, переключатель темы,
 * аватар пользователя (или инициалы) и выход.
 */
export default function AppHeader({
  salonName,
  fullName,
  avatarUrl,
  dark,
  onToggleTheme,
  onLogout,
}: Props) {
  const [imgError, setImgError] = useState(false)

  // Сбрасываем ошибку при изменении avatarUrl, чтобы новое изображение могло загрузиться
  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  const showImage = Boolean(avatarUrl) && !imgError
  const initials = getInitials(fullName)

  return (
    <header className="header">
      <div className="logo">
        <img className="brand-logo" src="/angel-face-logo.png" alt="" />
        <span>{salonName}</span>
      </div>
      <div className="header-actions">
        <button className="icon-btn" onClick={onToggleTheme}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{dark ? 'Светлая тема' : 'Тёмная тема'}</span>
        </button>
        
        {/* Блок аватара */}
        <div className="af-avatar" style={{ width: 36, height: 36, marginRight: 8, flexShrink: 0 }}>
          {showImage ? (
            <img
              src={avatarUrl ?? undefined}
              alt={fullName}
              onError={() => setImgError(true)}
              style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
            />
          ) : (
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--primary)' }}>{initials}</span>
          )}
        </div>
        
        <span className="header-user">{fullName}</span>
        <button className="icon-btn" onClick={onLogout}>Выйти</button>
      </div>
    </header>
  )
}