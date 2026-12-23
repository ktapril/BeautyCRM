import type { SalonSettings } from '../../services/api'
import { formatDateTime } from '../../pages/shared'
import '../../styles/settings.css'

export interface SalonDraft {
  name: string
  address: string
  phone: string
  email: string
  description: string
  slotStepMinutes: string
  minBookingLeadMinutes: string
}

interface Props {
  draft: SalonDraft
  settings: SalonSettings
  errors: Record<string, string>
  readOnly: boolean
  onChange: (patch: Partial<SalonDraft>) => void
}

/** Editable salon profile + a live preview of how the profile block reads. */
export default function SalonProfileSection({ draft, settings, errors, readOnly, onChange }: Props) {
  return (
    <div className="st-columns">
      <section className="st-card">
        <header className="st-card-head">
          <h3 className="st-card-title">Профиль салона</h3>
          <p className="st-card-sub">
            Название попадает в шапку CRM и на дашборд. Контакты и описание видны в блоке профиля.
          </p>
        </header>

        <div className="st-field">
          <label className="st-label" htmlFor="salon-name">Название салона *</label>
          <input
            id="salon-name"
            className="st-input"
            value={draft.name}
            maxLength={150}
            disabled={readOnly}
            placeholder="Например, Angel Face"
            onChange={(event) => onChange({ name: event.target.value })}
          />
          <span className="st-counter">{draft.name.trim().length} / 150</span>
          {errors.name && <p className="st-field-error" role="alert">{errors.name}</p>}
        </div>

        <div className="st-row">
          <div className="st-field">
            <label className="st-label" htmlFor="salon-phone">Контактный телефон</label>
            <input
              id="salon-phone"
              className="st-input"
              value={draft.phone}
              maxLength={30}
              disabled={readOnly}
              placeholder="+7 (999) 123-45-67"
              onChange={(event) => onChange({ phone: event.target.value })}
            />
            {errors.phone && <p className="st-field-error" role="alert">{errors.phone}</p>}
          </div>
          <div className="st-field">
            <label className="st-label" htmlFor="salon-email">Email салона</label>
            <input
              id="salon-email"
              className="st-input"
              value={draft.email}
              maxLength={150}
              disabled={readOnly}
              placeholder="hello@angelface.ru"
              onChange={(event) => onChange({ email: event.target.value })}
            />
            {errors.email && <p className="st-field-error" role="alert">{errors.email}</p>}
          </div>
        </div>

        <div className="st-field">
          <label className="st-label" htmlFor="salon-address">Адрес</label>
          <input
            id="salon-address"
            className="st-input"
            value={draft.address}
            maxLength={255}
            disabled={readOnly}
            placeholder="Город, улица, дом"
            onChange={(event) => onChange({ address: event.target.value })}
          />
          {errors.address && <p className="st-field-error" role="alert">{errors.address}</p>}
        </div>

        <div className="st-field">
          <label className="st-label" htmlFor="salon-description">Описание салона</label>
          <textarea
            id="salon-description"
            className="st-input st-textarea"
            rows={5}
            value={draft.description}
            maxLength={1000}
            disabled={readOnly}
            placeholder="Косметологический центр: уход за лицом, аппаратные процедуры, консультация специалиста…"
            onChange={(event) => onChange({ description: event.target.value })}
          />
          <span className="st-counter">{draft.description.trim().length} / 1000</span>
          {errors.description && <p className="st-field-error" role="alert">{errors.description}</p>}
        </div>
      </section>

      <div className="st-stack">
        <section className="st-card st-preview" aria-label="Предпросмотр профиля салона">
          <header className="st-card-head">
            <h3 className="st-card-title">Так выглядит профиль</h3>
            <p className="st-card-sub">Обновляется по мере ввода, до сохранения.</p>
          </header>
          <div className="st-profile">
            <div className="st-profile-mark" aria-hidden="true">
              {(draft.name.trim() || 'A F').split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="st-profile-body">
              <p className="st-profile-name">{draft.name.trim() || 'Название не указано'}</p>
              <p className="st-profile-line">
                {draft.phone.trim() || 'Телефон не указан'}
                {draft.email.trim() ? ` · ${draft.email.trim()}` : ''}
              </p>
              <p className="st-profile-line">{draft.address.trim() || 'Адрес не указан'}</p>
              <p className="st-profile-about">
                {draft.description.trim() || 'Описание не заполнено — блок «О салоне» будет пустым.'}
              </p>
            </div>
          </div>
        </section>

        <section className="st-card">
          <header className="st-card-head">
            <h3 className="st-card-title">Системные параметры</h3>
            <p className="st-card-sub">Только чтение: менять их из интерфейса нельзя.</p>
          </header>
          <dl className="st-facts">
            <div className="st-fact">
              <dt>Часовой пояс</dt>
              <dd>
                {settings.timezone}
                <span className="st-fact-note">Хранится в БД, правила используют серверные часы</span>
              </dd>
            </div>
            <div className="st-fact">
              <dt>Салон активен</dt>
              <dd>
                {settings.active ? 'Да' : 'Нет'}
                <span className="st-fact-note">
                  Отключение лишает приложение рабочего салона, поэтому переключателя нет
                </span>
              </dd>
            </div>
            <div className="st-fact">
              <dt>Создан</dt>
              <dd>{settings.createdAt ? formatDateTime(settings.createdAt) : '—'}</dd>
            </div>
            <div className="st-fact">
              <dt>Идентификатор</dt>
              <dd>№{settings.id}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}