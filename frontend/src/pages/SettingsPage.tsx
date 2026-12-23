import { useEffect, useMemo, useState } from 'react'
import { getCurrentUser, getSalonSettings, updateSalonSettings } from '../services/api'
import type { SalonSettings } from '../services/api'
import { errorText } from './shared'
import SalonProfileSection from '../components/settings/SalonProfileSection'
import type { SalonDraft } from '../components/settings/SalonProfileSection'
import BookingRulesSection from '../components/settings/BookingRulesSection'
import AppearanceSection from '../components/settings/AppearanceSection'
import NotificationsStatusSection from '../components/settings/NotificationsStatusSection'
import '../styles/settings.css'

type SectionId = 'salon' | 'booking' | 'appearance' | 'notifications'

const SECTIONS: { id: SectionId; label: string; hint: string }[] = [
  { id: 'salon', label: 'Профиль салона', hint: 'Название, контакты, описание' },
  { id: 'booking', label: 'Правила записи', hint: 'Сетка слотов и минимальное время' },
  { id: 'appearance', label: 'Интерфейс', hint: 'Тема, форматы, календарь' },
  { id: 'notifications', label: 'Уведомления', hint: 'Что реализовано, что нет' },
]

interface Props {
  /** Lets the shell refresh the salon name in the header right after a save. */
  onSalonSaved?: (settings: SalonSettings) => void
}

function toDraft(settings: SalonSettings): SalonDraft {
  return {
    name: settings.name ?? '',
    address: settings.address ?? '',
    phone: settings.phone ?? '',
    email: settings.email ?? '',
    description: settings.description ?? '',
    slotStepMinutes: String(settings.slotStepMinutes),
    minBookingLeadMinutes: String(settings.minBookingLeadMinutes),
  }
}

function validate(draft: SalonDraft, allowedSteps: number[]): Record<string, string> {
  const errors: Record<string, string> = {}
  const name = draft.name.trim()
  if (!name) errors.name = 'Укажите название салона'
  else if (name.length > 150) errors.name = 'Не длиннее 150 символов'

  const phone = draft.phone.trim()
  if (phone.length > 30) errors.phone = 'Не длиннее 30 символов'
  else if (phone && !/^[+0-9()\s-]+$/.test(phone)) errors.phone = 'Допустимы цифры, пробелы, скобки, дефис и плюс'

  if (draft.address.trim().length > 255) errors.address = 'Не длиннее 255 символов'

  const email = draft.email.trim()
  if (email.length > 150) errors.email = 'Не длиннее 150 символов'
  else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Проверьте формат email'

  if (draft.description.trim().length > 1000) errors.description = 'Не длиннее 1000 символов'

  const step = Number(draft.slotStepMinutes)
  if (!allowedSteps.includes(step)) {
    errors.slotStepMinutes = `Допустимые значения: ${allowedSteps.join(', ')} минут`
  }

  const lead = Number(draft.minBookingLeadMinutes)
  if (draft.minBookingLeadMinutes.trim() === '' || !Number.isInteger(lead) || lead < 0 || lead > 1440) {
    errors.minBookingLeadMinutes = 'Целое число минут от 0 до 1440'
  }
  return errors
}

/** Settings: salon profile and booking rules in the database, interface locally. */
export default function SettingsPage({ onSalonSaved }: Props) {
  const [settings, setSettings] = useState<SalonSettings | null>(null)
  const [draft, setDraft] = useState<SalonDraft | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [section, setSection] = useState<SectionId>('salon')
  const [attempt, setAttempt] = useState(0)

  const readOnly = getCurrentUser()?.role !== 'OWNER'

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError('')
    getSalonSettings()
      .then((loaded) => {
        if (!active) return
        setSettings(loaded)
        setDraft(toDraft(loaded))
        setErrors({})
        setSaveError('')
      })
      .catch((event) => {
        if (active) setLoadError(errorText(event))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [attempt])

  const dirty = useMemo(() => {
    if (!settings || !draft) return false
    return JSON.stringify(draft) !== JSON.stringify(toDraft(settings))
  }, [settings, draft])

  // do not lose an unsaved salon draft on a page reload / tab close
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  function change(patch: Partial<SalonDraft>) {
    setDraft((previous) => (previous ? { ...previous, ...patch } : previous))
    setMessage('')
    setSaveError('')
    setErrors({})
  }

  function resetChanges() {
    if (!settings) return
    setDraft(toDraft(settings))
    setErrors({})
    setSaveError('')
    setMessage('')
  }

  async function save() {
    if (!settings || !draft || saving || readOnly || !dirty) return
    const problems = validate(draft, settings.allowedSlotSteps)
    setErrors(problems)
    if (Object.keys(problems).length > 0) {
      setSaveError('Исправьте ошибки в полях перед сохранением.')
      setMessage('')
      return
    }
    setSaving(true)
    setSaveError('')
    setMessage('')
    try {
      const saved = await updateSalonSettings({
        name: draft.name.trim(),
        address: draft.address.trim() || null,
        phone: draft.phone.trim() || null,
        email: draft.email.trim() || null,
        description: draft.description.trim() || null,
        slotStepMinutes: Number(draft.slotStepMinutes),
        minBookingLeadMinutes: Number(draft.minBookingLeadMinutes),
      })
      // show the canonical server state; if the re-read fails, the PUT answer is still true
      let canonical = saved
      try {
        canonical = await getSalonSettings()
      } catch {
        canonical = saved
      }
      setSettings(canonical)
      setDraft(toDraft(canonical))
      setErrors({})
      setMessage('Настройки сохранены.')
      onSalonSaved?.(canonical)
    } catch (event) {
      setSaveError(errorText(event))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="st-scope">
      <div className="st-head">
        <div>
          <p className="st-head-sub">
            Профиль салона и правила записи хранятся в базе. Настройки интерфейса — в этом браузере.
          </p>
        </div>
        {settings && <span className="st-head-badge">{settings.name}</span>}
      </div>

      {readOnly && (
        <p className="st-alert st-alert-info">
          Настройки салона может менять только владелец. Вам доступно чтение;
          раздел «Интерфейс» настраивается свободно.
        </p>
      )}

      {loadError && (
        <div className="st-alert st-alert-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="st-btn st-btn-ghost st-btn-sm" onClick={() => setAttempt((value) => value + 1)}>
            Повторить
          </button>
        </div>
      )}

      {loading && <div className="st-skeleton" aria-label="Загружаем настройки" />}

      {!loading && settings && draft && (
        <div className="st-layout">
          <nav className="st-nav" role="tablist" aria-label="Подразделы настроек">
            {SECTIONS.map((item) => {
              const active = section === item.id
              const showDot = dirty && (item.id === 'salon' || item.id === 'booking')
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`st-panel-${item.id}`}
                  id={`st-tab-${item.id}`}
                  className={`st-nav-item ${active ? 'st-nav-item-on' : ''}`}
                  onClick={() => setSection(item.id)}
                >
                  <span className="st-nav-label">
                    {item.label}
                    {showDot && <i className="st-dot" title="Есть несохранённые изменения" />}
                  </span>
                  <span className="st-nav-hint">{item.hint}</span>
                </button>
              )
            })}
          </nav>

          <div className="st-panel" role="tabpanel" id={`st-panel-${section}`} aria-labelledby={`st-tab-${section}`}>
            {saveError && <p className="st-alert st-alert-error" role="alert">{saveError}</p>}
            {message && <p className="st-alert st-alert-success" role="status">{message}</p>}

            {section === 'salon' && (
              <SalonProfileSection
                draft={draft}
                settings={settings}
                errors={errors}
                readOnly={readOnly}
                onChange={change}
              />
            )}
            {section === 'booking' && (
              <BookingRulesSection
                draft={draft}
                settings={settings}
                errors={errors}
                readOnly={readOnly}
                onChange={change}
              />
            )}
            {section === 'appearance' && <AppearanceSection />}
            {section === 'notifications' && <NotificationsStatusSection settings={settings} />}

            {!readOnly && (
              <div className="st-savebar">
                <span className="st-savebar-note">
                  {dirty
                    ? 'Есть несохранённые изменения профиля или правил записи'
                    : 'Профиль и правила записи актуальны'}
                </span>
                {dirty && (
                  <button type="button" className="st-btn st-btn-ghost" onClick={resetChanges} disabled={saving}>
                    Отменить изменения
                  </button>
                )}
                <button
                  type="button"
                  className="st-btn st-btn-primary"
                  onClick={save}
                  disabled={!dirty || saving}
                >
                  {saving ? 'Сохраняем…' : 'Сохранить настройки'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}