import type { FormErrors } from '../../utils/validation'
import { formatRussianPhone } from '../../utils/phone'
import { Camera, Trash2 } from 'lucide-react'

interface MasterFormState {
  fullName: string
  specialization: string
  phone: string
  email: string
}

interface Props {
  editingMasterId: number | null
  masterPhotoUrl: string | null
  form: MasterFormState
  setForm: (form: MasterFormState) => void
  fieldErrors: FormErrors
  error: string
  onClose: () => void
  onSave: () => void
  onPickPhoto: (file: File) => void
  onDeletePhoto: () => void
  uploadingPhoto: boolean
}

export default function MasterFormModal({
  editingMasterId,
  masterPhotoUrl,
  form,
  setForm,
  fieldErrors,
  error,
  onClose,
  onSave,
  onPickPhoto,
  onDeletePhoto,
  uploadingPhoto,
}: Props) {
  const getInitials = () => {
    const words = form.fullName.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return 'М'
    if (words.length === 1) return words[0][0].toUpperCase()
    return (words[0][0] + words[1][0]).toUpperCase()
  }

  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2 className="modal-title">
          {editingMasterId !== null ? 'Редактировать мастера' : 'Новый мастер'}
        </h2>
        
        {editingMasterId !== null && (
          <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
            <div style={{
              width: 60, height: 60, borderRadius: '50%', overflow: 'hidden',
              background: 'var(--primary-light, #eadde2)', color: 'var(--primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 20, fontWeight: 600, flexShrink: 0
            }}>
              {masterPhotoUrl ? (
                <img src={masterPhotoUrl} alt="Фото" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                getInitials()
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label className="btn btn-outline" style={{ cursor: 'pointer', fontSize: 13, padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Camera size={14} />
                {masterPhotoUrl ? 'Заменить фото' : 'Добавить фото'}
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) onPickPhoto(file)
                    e.target.value = ''
                  }}
                  disabled={uploadingPhoto}
                />
              </label>
              {masterPhotoUrl && (
                <button 
                  className="btn btn-outline" 
                  style={{ fontSize: 13, padding: '4px 8px', color: '#B54545', display: 'inline-flex', alignItems: 'center', gap: 4 }} 
                  onClick={onDeletePhoto}
                  disabled={uploadingPhoto}
                >
                  <Trash2 size={14} />
                  Удалить фото
                </button>
              )}
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label">Имя мастера *</label>
          <input
            className="form-input"
            placeholder="Например, Анна Иванова"
            value={form.fullName}
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          />
          {fieldErrors.fullName && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.fullName}</p>}
        </div>
        <div className="form-group">
          <label className="form-label">Специализация</label>
          <input
            className="form-input"
            placeholder="Например, косметолог"
            value={form.specialization}
            onChange={(event) => setForm({ ...form, specialization: event.target.value })}
          />
          {fieldErrors.specialization && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.specialization}</p>}
        </div>
        <div className="form-group">
          <label className="form-label">Телефон</label>
          <input
            className="form-input"
            placeholder="+7 (999) 123-45-67"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: formatRussianPhone(event.target.value) })}
          />
          {fieldErrors.phone && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.phone}</p>}
        </div>
        <div className="form-group">
          <label className="form-label">Email</label>
          <input
            className="form-input"
            type="email"
            placeholder="example@mail.ru"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          {fieldErrors.email && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.email}</p>}
        </div>
        {error && (
          <p style={{ color: '#B54545', fontSize: 13 }}>{error}</p>
        )}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose}>
            Отмена
          </button>
          <button className="btn btn-primary" onClick={onSave} disabled={uploadingPhoto}>
            {uploadingPhoto ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}