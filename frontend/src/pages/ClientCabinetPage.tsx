import { useState, useRef } from 'react'
import { Camera } from 'lucide-react'
import { useClientCabinet } from '../hooks/useClientCabinet'
import type { CrmUser } from '../hooks/useCrmData'

interface Props {
  fullName: string
  avatarUrl?: string | null
  salonName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  onUpdateAvatar: (newAvatarUrl: string | null) => void
}

export default function ClientCabinetPage({
  fullName,
  avatarUrl,
  salonName,
  dark,
  onToggleTheme,
  onLogout,
  onUpdateAvatar,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [imgError, setImgError] = useState(false)
  const [uploading, setUploading] = useState(false)

  const {
    profile,
    appointments,
    loading,
    error,
    handleUploadPhoto,
    handleDeletePhoto,
  } = useClientCabinet({ role: 'CLIENT' } as CrmUser, onUpdateAvatar)

  const showImage = Boolean(avatarUrl) && !imgError

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await handleUploadPhoto(file)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка загрузки фото')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Удалить фотографию профиля?')) return
    try {
      await handleDeletePhoto()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Ошибка удаления фото')
    }
  }

  if (loading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p>Загрузка...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-error">{error}</p>
          <button className="btn btn-outline" onClick={onLogout}>
            Выйти
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-screen">
      <div className="auth-card" style={{ width: 'min(900px, 95vw)', maxWidth: 'none' }}>
        <header className="header">
          <div className="logo">
            <img className="brand-logo" src="/angel-face-logo.png" alt="" />
            <span>{salonName}</span>
          </div>
          <div className="header-actions">
            <button className="icon-btn" onClick={onToggleTheme}>
              {dark ? '☀️' : '🌙'}
            </button>
            
            {/* Аватар клиента: фото или полное имя */}
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <div className="af-avatar" style={{ 
                width: 36, 
                height: 36, 
                marginRight: 8, 
                flexShrink: 0,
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
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', textAlign: 'center', lineHeight: '36px', padding: '0 4px' }}>
                    {fullName}
                  </span>
                )}
              </div>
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
                  disabled={uploading}
                />
              </label>
            </div>
            {avatarUrl && (
              <button
                className="icon-btn"
                style={{ fontSize: 11, padding: '0 4px', marginRight: 4 }}
                onClick={handleDelete}
                title="Удалить фото"
              >
                Удалить
              </button>
            )}
            
            <span className="header-user">{fullName}</span>
            <button className="icon-btn" onClick={onLogout}>
              Выйти
            </button>
          </div>
        </header>

        <h1>Здравствуйте, {fullName}!</h1>

        {profile && (
          <div style={{ marginBottom: 24 }}>
            <h2>Мой профиль</h2>
            <p>Email: {profile.email}{profile.pendingEmail ? ` (ожидает подтверждения: ${profile.pendingEmail})` : ''}</p>
            <p>Телефон: {profile.phone}</p>
          </div>
        )}

        <h2>Мои записи</h2>
        {appointments.length === 0 ? (
          <p>У вас пока нет записей.</p>
        ) : (
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Услуга</th>
                  <th>Мастер</th>
                  <th>Дата и время</th>
                  <th>Статус</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td>{appointment.serviceName}</td>
                    <td>{appointment.masterName}</td>
                    <td>
                      {new Date(appointment.startTime).toLocaleString('ru-RU')}
                    </td>
                    <td>{appointment.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}