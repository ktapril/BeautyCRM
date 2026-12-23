import type { FormErrors } from '../../utils/validation'
import { formatRussianPhone } from '../../utils/phone'

interface MasterFormState {
  fullName: string
  specialization: string
  phone: string
  email: string
}

interface Props {
  editingMasterId: number | null
  form: MasterFormState
  setForm: (form: MasterFormState) => void
  fieldErrors: FormErrors
  /** Общая ошибка мастеров из useCrmData: её показывает и страница, и форма. */
  error: string
  onClose: () => void
  onSave: () => void
}

/**
 * Форма мастера. Сохранение осталось в useMasterActions и после обновления
 * карточки перечитывает список сотрудников — порядок вызовов не меняется.
 */
export default function MasterFormModal({
  editingMasterId,
  form,
  setForm,
  fieldErrors,
  error,
  onClose,
  onSave,
}: Props) {
  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2 className="modal-title">
          {editingMasterId !== null ? 'Редактировать мастера' : 'Новый мастер'}
        </h2>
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
          <button className="btn btn-primary" onClick={onSave}>
            Сохранить
          </button>
        </div>
      </div>
    </div>
  )
}