import { useState, useEffect, useRef } from 'react'
import { Sun, Moon, Camera } from 'lucide-react'
import { uploadUserPhoto, deleteUserPhoto } from '../../services/api/users'

interface Props {
  salonName: string
  fullName: string
  role: string
  avatarUrl?: string | null
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  onAvatarUpdate: (newUrl: string | null) => void
}

export default function AppHeader({
  salonName,
  fullName,
  role,
  avatarUrl,
  dark,
  onToggleTheme,
  onLogout,
  onAvatarUpdate,
}: Props) {
  const [imgError, setImgError] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  const showImage = Boolean(avatarUrl) && !imgError
  const isStaff = role === 'OWNER' || role === 'ADMIN'

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    try {
      const updatedUser = await uploadUserPhoto(file)
      onAvatarUpdate(updatedUser.photoUrl ?? null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка загрузки фото')
    } finally {
      setIsUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Удалить фотографию профиля?')) return
    try {
      await deleteUserPhoto()
      onAvatarUpdate(null)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка удаления фото')
    }
  }

  const getInitials = () => {
    const words = fullName.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return '?'
    if (words.length === 1) return words[0][0].toUpperCase()
    return (words[0][0] + words[1][0]).toUpperCase()
  }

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
        
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <div className="af-avatar" style={{ 
            width: 36, 
            height: 36, 
            marginRight: 8, 
            flexShrink: 0, 
            position: 'relative',
            borderRadius: '50%',
            overflow: 'hidden'
          }}>
            {showImage ? (
              <img
                src={avatarUrl ?? undefined}
                alt={fullName}
                onError={() => setImgError(true)}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', textAlign: 'center', lineHeight: '36px' }}>
                {getInitials()}
              </span>
            )}
            {isStaff && (
              <label
                style={{
                  position: 'absolute', bottom: 0, right: 0,
                  background: 'var(--primary)', color: '#fff',
                  borderRadius: '50%', width: 18, height: 18,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', border: '2px solid var(--bg-color, #fff)'
                }}
                title={avatarUrl ? 'Заменить фото' : 'Добавить фото'}
              >
                <Camera size={10} />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png"
                  style={{ display: 'none' }}
                  onChange={handleFileChange}
                  disabled={isUploading}
                />
              </label>
            )}
          </div>
          {isStaff && avatarUrl && (
            <button
              className="icon-btn"
              style={{ fontSize: 11, padding: '0 4px', marginRight: 4 }}
              onClick={handleDelete}
              title="Удалить фото"
            >
              Удалить
            </button>
          )}
        </div>
        
        <span className="header-user">{fullName}</span>
        <button className="icon-btn" onClick={onLogout}>Выйти</button>
      </div>
    </header>
  )
}