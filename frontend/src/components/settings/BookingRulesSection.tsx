import type { SalonSettings } from '../../services/api'
import { formatDateTime } from '../../pages/shared'
import type { SalonDraft } from './SalonProfileSection'
import '../../styles/settings.css'

interface Props {
  draft: SalonDraft
  settings: SalonSettings
  errors: Record<string, string>
  readOnly: boolean
  onChange: (patch: Partial<SalonDraft>) => void
}

const LEAD_PRESETS = [0, 30, 60, 120, 240, 720, 1440]

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function localIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `T${pad(date.getHours())}:${pad(date.getMinutes())}:00`
}

function leadLabel(minutes: number): string {
  if (minutes === 0) return 'без ограничения'
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} мин`
  if (rest === 0) return `${hours} ч`
  return `${hours} ч ${rest} мин`
}

/** Booking grid step and the minimum lead before a visit. */
export default function BookingRulesSection({ draft, settings, errors, readOnly, onChange }: Props) {
  const step = Number(draft.slotStepMinutes)
  const lead = Number(draft.minBookingLeadMinutes)
  const safeStep = settings.allowedSlotSteps.includes(step) ? step : settings.slotStepMinutes
  const safeLead = Number.isFinite(lead) && lead >= 0 && lead <= 1440 ? Math.floor(lead) : 0

  const gridExample = ['09:00', '09:00', '09:00'].map((_, index) => {
    const total = 9 * 60 + index * safeStep
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
  }).join(', ')

  const earliest = formatDateTime(localIso(new Date(Date.now() + safeLead * 60000)))

  return (
    <div className="st-columns">
      <section className="st-card">
        <header className="st-card-head">
          <h3 className="st-card-title">Правила записи</h3>
          <p className="st-card-sub">
            Оба параметра применяются и к предлагаемым слотам, и к проверке при сохранении записи.
          </p>
        </header>

        <div className="st-field">
          <label className="st-label" htmlFor="salon-step">Шаг сетки записи</label>
          <select
            id="salon-step"
            className="st-input"
            value={draft.slotStepMinutes}
            disabled={readOnly}
            onChange={(event) => onChange({ slotStepMinutes: event.target.value })}
          >
            {settings.allowedSlotSteps.map((value) => (
              <option key={value} value={value}>{value} минут</option>
            ))}
          </select>
          <p className="st-hint">
            Список значений задан ограничением базы данных. Пример сетки: {gridExample}…
          </p>
          {errors.slotStepMinutes && <p className="st-field-error" role="alert">{errors.slotStepMinutes}</p>}
        </div>

        <div className="st-field">
          <label className="st-label" htmlFor="salon-lead">Минимальное время до записи, мин</label>
          <input
            id="salon-lead"
            className="st-input"
            type="number"
            min={0}
            max={1440}
            step={5}
            value={draft.minBookingLeadMinutes}
            disabled={readOnly}
            onChange={(event) => onChange({ minBookingLeadMinutes: event.target.value })}
          />
          <div className="st-presets" role="group" aria-label="Быстрый выбор минимального времени">
            {LEAD_PRESETS.map((value) => (
              <button
                key={value}
                type="button"
                className={`st-preset ${safeLead === value ? 'st-preset-on' : ''}`}
                disabled={readOnly}
                onClick={() => onChange({ minBookingLeadMinutes: String(value) })}
              >
                {leadLabel(value)}
              </button>
            ))}
          </div>
          <p className="st-hint">
            Сейчас {leadLabel(safeLead)}. Ближайшее время, которое можно предложить:{' '}
            <strong>{earliest}</strong>. От 0 до 1440 минут.
          </p>
          {errors.minBookingLeadMinutes && (
            <p className="st-field-error" role="alert">{errors.minBookingLeadMinutes}</p>
          )}
        </div>

        <div className="st-note">
          <p className="st-note-title">Как правило применяется к существующим записям</p>
          <ul className="st-note-list">
            <li>При создании записи — всегда.</li>
            <li>При переносе даты или времени — тоже всегда.</li>
            <li>
              Если дата и время не меняются, можно исправить клиента, услугу, мастера или примечание,
              даже когда запись уже внутри минимального интервала.
            </li>
          </ul>
        </div>
      </section>

      <div className="st-stack">
        <section className="st-card">
          <header className="st-card-head">
            <h3 className="st-card-title">Правила, которые нельзя отключить</h3>
            <p className="st-card-sub">Так работает backend — это факты, а не переключатели.</p>
          </header>
          <ul className="st-rules">
            <li className="st-rule">
              <span className="st-rule-mark st-rule-lock" aria-hidden="true">●</span>
              <div>
                <p className="st-rule-title">Запись на прошедшее время запрещена</p>
                <p className="st-rule-text">
                  Исключений нет ни для одной роли. Перенос на прошедшее время отклоняется.
                </p>
              </div>
            </li>
            <li className="st-rule">
              <span className="st-rule-mark st-rule-lock" aria-hidden="true">●</span>
              <div>
                <p className="st-rule-title">Завершённые, отменённые и «не пришёл» неизменяемы</p>
                <p className="st-rule-text">
                  Редактирование таких записей отклоняется сервером.
                </p>
              </div>
            </li>
            <li className="st-rule">
              <span className="st-rule-mark st-rule-lock" aria-hidden="true">●</span>
              <div>
                <p className="st-rule-title">Точность до минуты и одно пересечение на мастера</p>
                <p className="st-rule-text">
                  Проверка занятости исключает саму редактируемую запись, поэтому ложного конфликта нет.
                </p>
              </div>
            </li>
            <li className="st-rule">
              <span className="st-rule-mark st-rule-idle" aria-hidden="true">○</span>
              <div>
                <p className="st-rule-title">Онлайн-отмена клиентом не реализована</p>
                <p className="st-rule-text">
                  Значение «{settings.minCancelHours} ч» хранится в базе как задел на будущее и сейчас
                  ни на что не влияет. Переключателя нет намеренно.
                </p>
              </div>
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}