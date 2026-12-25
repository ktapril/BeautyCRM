import { useState, useRef, useEffect } from 'react'
import { Camera } from 'lucide-react'
import type { ClientProfile, ClientProfileUpdateRequest } from '../../types/models'

interface Props {
  profile: ClientProfile
  avatarUrl?: string | null
  onUpdate: (data: ClientProfileUpdateRequest) => Promise<void>
  onUploadPhoto: (file: File) => Promise<void>
  onDeletePhoto: () => Promise<void>
}

export function ClientProfileForm({ profile, avatarUrl, onUpdate, onUploadPhoto, onDeletePhoto }: Props) {
  const [fullName, setFullName] = useState(profile.fullName)
  const [phone, setPhone] = useState(profile.phone)
  const [email, setEmail] = useState(profile.email)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [uploading, setUploading] = useState(false)
  const [imgError, setImgError] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Сброс ошибки изображения при смене avatarUrl (после загрузки нового фото)
  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  const showImage = Boolean(avatarUrl) && !imgError

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (uploading) return // защита от параллельных операций
    setError('')
    setSuccess('')
    setSaving(true)

    const data: ClientProfileUpdateRequest = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim(),
    }

    try {
      await onUpdate(data)
      setSuccess(
        data.email !== profile.email
          ? 'Профиль обновлён. Проверьте новый email для подтверждения.'
          : 'Профиль обновлён'
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка обновления')
    } finally {
      setSaving(false)
    }
  }

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (saving) return // защита от параллельных операций
    setUploading(true)
    setError('')
    setSuccess('')
    try {
      await onUploadPhoto(file)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка загрузки фото')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDelete = async () => {
    if (!window.confirm('Удалить фотографию профиля?')) return
    if (saving) return // защита от параллельных операций
    setUploading(true)
    setError('')
    setSuccess('')
    try {
      await onDeletePhoto()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка удаления фото')
    } finally {
      setUploading(false)
    }
  }

  // Взаимная блокировка: пока идёт одна операция, другая недоступна
  const isBusy = saving || uploading

  return (
    <div>
      <h2>Мой профиль</h2>

      {profile.pendingEmail && (
        <div style={{ padding: 12, background: '#fff3cd', border: '1px solid #ffc107', borderRadius: 8, marginBottom: 16 }}>
          <strong>Внимание:</strong> Вы запросили смену email на <strong>{profile.pendingEmail}</strong>.
          Проверьте почту и подтвердите новый адрес.
        </div>
      )}

      {/* Фотография */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            overflow: 'hidden',
            flex: '0 0 auto',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--primary-light, #eadde2)',
            color: 'var(--primary, #9b716b)',
            border: '1px solid var(--border-color, #e5dedb)',
          }}
        >
          {showImage ? (
            <img
              src={avatarUrl ?? undefined}
              alt={profile.fullName}
              onError={() => setImgError(true)}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <span style={{ fontSize: 24, fontWeight: 600 }}>
              {profile.fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}
            </span>
          )}
        </div>
        <div>
          <label
            className="btn btn-outline"
            style={{
              cursor: isBusy ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              opacity: isBusy ? 0.6 : 1,
            }}
          >
            <Camera size={14} />
            {avatarUrl ? 'Заменить фото' : 'Добавить фото'}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png"
              style={{ display: 'none' }}
              onChange={handleFileChange}
              disabled={isBusy}
            />
          </label>
          {avatarUrl && (
            <button
              className="btn btn-outline"
              style={{ marginLeft: 8, color: '#B54545' }}
              onClick={handleDelete}
              disabled={isBusy}
            >
              Удалить фото
            </button>
          )}
          {uploading && <p style={{ marginTop: 8 }}>Загрузка...</p>}
        </div>
      </div>

      {/* Форма */}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Имя</label>
          <input
            className="form-input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            disabled={isBusy}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Телефон</label>
          <input
            className="form-input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+7 (999) 123-45-67"
            disabled={isBusy}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Email</label>
          <input
            className="form-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            disabled={isBusy}
          />
          {email !== profile.email && (
            <p className="af-hint">После сохранения потребуется подтверждение нового email.</p>
          )}
        </div>

        {error && <p style={{ color: '#B54545' }}>{error}</p>}
        {success && <p style={{ color: '#39845b' }}>{success}</p>}

        <button className="btn btn-primary" type="submit" disabled={isBusy}>
          {saving ? 'Сохранение...' : 'Сохранить'}
        </button>
      </form>
    </div>
  )
}