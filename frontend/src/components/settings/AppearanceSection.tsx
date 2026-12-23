import {
  DEFAULT_PREFERENCES,
  resetPreferences,
  setPreferences,
  usePreferences,
} from '../../preferences'
import type { DateFormat, ThemePreference, TimeFormat } from '../../preferences'
import { formatDateTime, timeOf } from '../../pages/shared'
import '../../styles/settings.css'

const SAMPLE = '2030-03-04T14:05:00'

const THEMES: { value: ThemePreference; label: string; hint: string }[] = [
  { value: 'light', label: 'Светлая', hint: 'Тёплая палитра Angel Face' },
  { value: 'dark', label: 'Тёмная', hint: 'Для вечерней смены' },
  { value: 'system', label: 'Системная', hint: 'Как в настройках устройства' },
]

const TIME_FORMATS: { value: TimeFormat; label: string }[] = [
  { value: '24h', label: '24 часа' },
  { value: '12h', label: '12 часов (AM/PM)' },
]

const DATE_FORMATS: { value: DateFormat; label: string }[] = [
  { value: 'dd.MM.yyyy', label: '04.03.2030' },
  { value: 'yyyy-MM-dd', label: '2030-03-04' },
]

/** Device-local preferences. Applied immediately, stored in this browser. */
export default function AppearanceSection() {
  const prefs = usePreferences()

  return (
    <div className="st-columns">
      <section className="st-card">
        <header className="st-card-head">
          <h3 className="st-card-title">Интерфейс</h3>
          <p className="st-card-sub">
            Настройки этого устройства. Применяются сразу и сохраняются в браузере —
            общая база салона не меняется.
          </p>
        </header>

        <div className="st-field">
          <span className="st-label">Тема оформления</span>
          <div className="st-segmented" role="group" aria-label="Тема оформления">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                type="button"
                className={`st-segment ${prefs.theme === theme.value ? 'st-segment-on' : ''}`}
                aria-pressed={prefs.theme === theme.value}
                onClick={() => setPreferences({ theme: theme.value })}
              >
                {theme.label}
              </button>
            ))}
          </div>
          <p className="st-hint">{THEMES.find((theme) => theme.value === prefs.theme)?.hint}</p>
        </div>

        <div className="st-field">
          <span className="st-label">Формат времени</span>
          <div className="st-segmented" role="group" aria-label="Формат времени">
            {TIME_FORMATS.map((format) => (
              <button
                key={format.value}
                type="button"
                className={`st-segment ${prefs.timeFormat === format.value ? 'st-segment-on' : ''}`}
                aria-pressed={prefs.timeFormat === format.value}
                onClick={() => setPreferences({ timeFormat: format.value })}
              >
                {format.label}
              </button>
            ))}
          </div>
        </div>

        <div className="st-field">
          <span className="st-label">Формат даты</span>
          <div className="st-segmented" role="group" aria-label="Формат даты">
            {DATE_FORMATS.map((format) => (
              <button
                key={format.value}
                type="button"
                className={`st-segment ${prefs.dateFormat === format.value ? 'st-segment-on' : ''}`}
                aria-pressed={prefs.dateFormat === format.value}
                onClick={() => setPreferences({ dateFormat: format.value })}
              >
                {format.label}
              </button>
            ))}
          </div>
        </div>

        <div className="st-field">
          <span className="st-label">Календарь</span>
          <label className="st-switch-row">
            <input
              type="checkbox"
              checked={prefs.calendarShowCanceled}
              onChange={(event) => setPreferences({ calendarShowCanceled: event.target.checked })}
            />
            <span>
              Показывать отменённые записи в дне мастера
              <span className="st-switch-hint">На дашборд не влияет: там отменённые не учитываются</span>
            </span>
          </label>
          <label className="st-switch-row">
            <input
              type="checkbox"
              checked={prefs.calendarShowPrice}
              onChange={(event) => setPreferences({ calendarShowPrice: event.target.checked })}
            />
            <span>
              Показывать стоимость в календаре
              <span className="st-switch-hint">Столбец «Стоимость» в записях на день</span>
            </span>
          </label>
        </div>

        <div className="st-actions">
          <button type="button" className="st-btn st-btn-ghost" onClick={() => resetPreferences()}>
            Вернуть значения по умолчанию
          </button>
        </div>
      </section>

      <div className="st-stack">
        <section className="st-card st-preview" aria-label="Предпросмотр форматов">
          <header className="st-card-head">
            <h3 className="st-card-title">Предпросмотр</h3>
            <p className="st-card-sub">Так дата и время выглядят в календаре, записях и графике.</p>
          </header>
          <dl className="st-facts">
            <div className="st-fact">
              <dt>Дата и время</dt>
              <dd>{formatDateTime(SAMPLE)}</dd>
            </div>
            <div className="st-fact">
              <dt>Время визита</dt>
              <dd>{timeOf(SAMPLE)}</dd>
            </div>
            <div className="st-fact">
              <dt>Интервал</dt>
              <dd>{timeOf(SAMPLE)}–{timeOf('2030-03-04T15:00:00')}</dd>
            </div>
          </dl>
        </section>

        <section className="st-card">
          <header className="st-card-head">
            <h3 className="st-card-title">Что где хранится</h3>
          </header>
          <dl className="st-facts">
            <div className="st-fact">
              <dt>Профиль и правила записи</dt>
              <dd>
                База данных, таблица salons
                <span className="st-fact-note">Общие для всех сотрудников, меняет владелец</span>
              </dd>
            </div>
            <div className="st-fact">
              <dt>Настройки интерфейса</dt>
              <dd>
                Этот браузер
                <span className="st-fact-note">
                  Ключ beautycrm.prefs.v1. На другом устройстве настраиваются отдельно.
                </span>
              </dd>
            </div>
            <div className="st-fact">
              <dt>Значения по умолчанию</dt>
              <dd>
                {DEFAULT_PREFERENCES.timeFormat}, {DEFAULT_PREFERENCES.dateFormat}, светлая тема
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  )
}