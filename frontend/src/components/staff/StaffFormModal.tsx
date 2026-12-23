import type { StaffRequest } from '../../services/api'
import type { Master } from '../../types/models'
import { formatRussianPhone } from '../../utils/phone'

interface Props {
  editingStaffId: number | null
  form: StaffRequest
  setForm: (form: StaffRequest) => void
  /** Для выбора карточки мастера; удалённые отфильтрованы здесь же, как раньше. */
  masters: Master[]
  error: string
  onClose: () => void
  onSave: () => void
}

/**
 * Форма сотрудника. Поля ФИО/email/телефон показываются только для ADMIN:
 * у аккаунта MASTER они берутся из связанной карточки мастера.
 * Все проверки и сохранение остались в useStaffActions.
 */
export default function StaffFormModal({
  editingStaffId,
  form,
  setForm,
  masters,
  error,
  onClose,
  onSave,
}: Props) {
  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2 className="modal-title">
          {editingStaffId !== null ? 'Редактировать сотрудника' : 'Новый сотрудник'}
        </h2>
        {form.role === 'ADMIN' && (
          <>
            <div className="form-group">
              <label className="form-label">ФИО *</label>
              <input
                className="form-input"
                placeholder="Например, Анна Иванова"
                value={form.fullName || ''}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input
                className="form-input"
                type="email"
                placeholder="example@mail.ru"
                value={form.email || ''}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Телефон *</label>
              <input
                className="form-input"
                placeholder="+7 (999) 123-45-67"
                value={form.phone || ''}
                onChange={(event) => setForm({ ...form, phone: formatRussianPhone(event.target.value) })}
              />
            </div>
          </>
        )}
        <div className="form-group">
          <label className="form-label">Роль *</label>
          <select
            className="form-input"
            value={form.role}
            onChange={(event) => setForm({
              ...form,
              role: event.target.value as 'ADMIN' | 'MASTER',
              masterId: null,
            })}
          >
            <option value="MASTER">Мастер</option>
            <option value="ADMIN">Администратор</option>
          </select>
        </div>
        {form.role === 'MASTER' && (
          <div className="form-group">
            <label className="form-label">Карточка мастера *</label>
            <select
              className="form-input"
              value={form.masterId ?? ''}
              onChange={(event) => setForm({
                ...form,
                masterId: event.target.value ? Number(event.target.value) : null,
              })}
            >
              <option value="">Выберите карточку мастера</option>
              {masters
                .filter((master) => !master.deleted)
                .map((master) => (
                  <option key={master.id} value={master.id}>
                    {master.fullName}
                  </option>
                ))}
            </select>
            <p className="page-subtitle">
              Сначала создайте карточку мастера в разделе «Мастера», если её ещё нет.
            </p>
          </div>
        )}
        <div className="form-group">
          <label className="form-label">
            Пароль {editingStaffId === null ? '*' : '(оставьте пустым, чтобы не менять)'}
          </label>
          <input
            className="form-input"
            type="password"
            autoComplete="new-password"
            placeholder="Минимум 12 символов"
            value={form.password || ''}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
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