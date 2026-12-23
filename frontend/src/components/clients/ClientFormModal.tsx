import type { FormErrors } from '../../utils/validation'

interface ClientFormState {
  fullName: string
  phone: string
  email: string
  notes: string
}

interface Props {
  /** null — создание, число — редактирование существующего клиента. */
  editingClientId: number | null
  form: ClientFormState
  setForm: (form: ClientFormState) => void
  fieldErrors: FormErrors
  error: string
  saving: boolean
  onClose: () => void
  onSave: () => void
}

/**
 * Форма клиента. Валидация и сохранение остались в useClientActions,
 * компонент только показывает поля и ошибки под ними.
 */
export default function ClientFormModal({
  editingClientId,
  form,
  setForm,
  fieldErrors,
  error,
  saving,
  onClose,
  onSave,
}: Props) {
  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2 className="modal-title">
          {editingClientId !== null ? 'Редактировать клиента' : 'Новый клиент'}
        </h2>
        <div className="form-group">
          <label className="form-label">Имя клиента *</label>
          <input
            className="form-input"
            placeholder="Например, Анна Иванова"
            value={form.fullName}
            onChange={(event) => setForm({ ...form, fullName: event.target.value })}
          />
          {fieldErrors.fullName && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.fullName}</p>}
        </div>
        <div className="form-group">
          <label className="form-label">Телефон *</label>
          <input
            className="form-input"
            placeholder="+7 (999) 123-45-67"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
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
        <div className="form-group">
          <label className="form-label">Заметки</label>
          <textarea
            className="form-input"
            rows={3}
            placeholder="Дополнительная информация"
            value={form.notes}
            onChange={(event) => setForm({ ...form, notes: event.target.value })}
          />
          {fieldErrors.notes && <p style={{ color: '#B54545', fontSize: 12, marginTop: 5 }}>{fieldErrors.notes}</p>}
        </div>
        {error && (
          <p style={{ color: '#B54545', fontSize: 13 }}>{error}</p>
        )}
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose} disabled={saving}>
            Отмена
          </button>
          <button className="btn btn-primary" onClick={onSave} disabled={saving}>
            {saving ? 'Сохранение...' : 'Сохранить'}
          </button>
        </div>
      </div>
    </div>
  )
}