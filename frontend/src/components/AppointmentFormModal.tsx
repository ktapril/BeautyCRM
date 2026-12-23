import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import {
  createAppointment,
  updateAppointment,
  getAvailability,
  getMasters,
  getMasterSchedule,
  getMasterServices,
  searchClients,
} from '../services/api'
import type { Availability, MasterServiceItem } from '../services/api'
import { errorText, isoWeekday, money, todayIso } from '../pages/shared'
import '../styles/angel-face.css'

export interface AppointmentClient {
  id: number
  fullName: string
  phone?: string | null
}

interface MasterOption {
  id: number
  fullName: string
  deleted?: boolean
}

interface Props {
  /** Editing an existing appointment when set; creating otherwise. */
  appointmentId?: number | null
  initialClient?: AppointmentClient | null
  initialMasterId?: number | null
  initialServiceId?: number | null
  initialDate?: string
  initialTime?: string
  initialNotes?: string
  onClose: () => void
  onSaved?: () => void
  /** Kept for backward compatibility with the create-only callers. */
  onCreated?: () => void
}

interface SavedInfo {
  clientName: string
  masterName: string
  serviceName: string
  date: string
  time: string
  edited: boolean
}

type SlotState = 'free' | 'busy' | 'current'

interface SlotCell {
  start: string
  end: string
  state: SlotState
}

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))
const toHHMM = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const prettyDate = (value: string) => value.split('-').reverse().join('.')

function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

/**
 * Shared appointment form for «Клиенты», «Записи», the calendar and editing.
 * The backend re-checks every rule on save; the UI only offers what the
 * server reported as free and shows the server's own error messages.
 */
export default function AppointmentFormModal({
  appointmentId = null,
  initialClient = null,
  initialMasterId = null,
  initialServiceId = null,
  initialDate,
  initialTime,
  initialNotes,
  onClose,
  onSaved,
  onCreated,
}: Props) {
  const isEdit = appointmentId !== null
  const clientLocked = initialClient !== null && !isEdit

  const [masters, setMasters] = useState<MasterOption[]>([])
  const [mastersLoading, setMastersLoading] = useState(true)
  const [masterId, setMasterId] = useState(initialMasterId !== null ? String(initialMasterId) : '')
  const [date, setDate] = useState(initialDate || todayIso())

  const [services, setServices] = useState<MasterServiceItem[]>([])
  const [servicesLoading, setServicesLoading] = useState(false)
  const [serviceId, setServiceId] = useState(initialServiceId !== null ? String(initialServiceId) : '')

  const [availability, setAvailability] = useState<Availability | null>(null)
  const [dayIntervals, setDayIntervals] = useState<{ start: string; end: string }[] | null>(null)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slot, setSlot] = useState(initialTime || '')
  const [version, setVersion] = useState(0)

  const [notes, setNotes] = useState(initialNotes || '')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [saved, setSaved] = useState<SavedInfo | null>(null)

  const [client, setClient] = useState<AppointmentClient | null>(initialClient)
  const [replacing, setReplacing] = useState(false)
  const [clientQuery, setClientQuery] = useState('')
  const [clientOptions, setClientOptions] = useState<AppointmentClient[]>([])
  const [clientSearching, setClientSearching] = useState(false)
  const [clientListOpen, setClientListOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const clientBoxRef = useRef<HTMLDivElement | null>(null)

  const searchActive = !clientLocked && (replacing || client === null)

  useEffect(() => {
    let active = true
    getMasters()
      .then((data: MasterOption[]) => {
        if (active) setMasters(data.filter((m) => !m.deleted))
      })
      .catch((e) => { if (active) setError(errorText(e)) })
      .finally(() => { if (active) setMastersLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!masterId) { setServices([]); return }
    let active = true
    setServicesLoading(true)
    getMasterServices(Number(masterId))
      .then((data: MasterServiceItem[]) => {
        if (active) setServices(data.filter((s) => s.active))
      })
      .catch((e) => {
        if (active) { setServices([]); setError(errorText(e)) }
      })
      .finally(() => { if (active) setServicesLoading(false) })
    return () => { active = false }
  }, [masterId])

  useEffect(() => {
    if (!masterId || !serviceId || !date) { setAvailability(null); setDayIntervals(null); return }
    let active = true
    setSlotsLoading(true)
    Promise.all([
      getAvailability(Number(masterId), Number(serviceId), date),
      getMasterSchedule(Number(masterId), date).catch(() => null),
    ])
      .then(([free, schedule]) => {
        if (!active) return
        setAvailability(free)
        if (schedule) {
          const weekday = isoWeekday(date)
          setDayIntervals(
            schedule.workingHours
              .filter((h) => h.weekday === weekday)
              .map((h) => ({ start: h.startTime, end: h.endTime }))
          )
        } else {
          setDayIntervals(null)
        }
      })
      .catch((e) => {
        if (active) { setAvailability(null); setDayIntervals(null); setError(errorText(e)) }
      })
      .finally(() => { if (active) setSlotsLoading(false) })
    return () => { active = false }
  }, [masterId, serviceId, date, version])

  // поиск клиентов с небольшой задержкой; пустой запрос показывает первых клиентов
  useEffect(() => {
    if (!searchActive) return
    let active = true
    setClientSearching(true)
    const timer = window.setTimeout(() => {
      searchClients(clientQuery.trim(), 20)
        .then((data) => {
          if (!active) return
          setClientOptions(data.map((c) => ({ id: c.id, fullName: c.fullName, phone: c.phone })))
          setHighlighted(0)
        })
        .catch(() => { if (active) setClientOptions([]) })
        .finally(() => { if (active) setClientSearching(false) })
    }, clientQuery.trim() ? 300 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [clientQuery, searchActive])

  useEffect(() => {
    if (!searchActive) return
    const onDocMouseDown = (event: MouseEvent) => {
      if (clientBoxRef.current && !clientBoxRef.current.contains(event.target as Node)) {
        setClientListOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocMouseDown)
    return () => document.removeEventListener('mousedown', onDocMouseDown)
  }, [searchActive])

  // полная сетка дня: свободные слоты с сервера, остальное показано недоступным
  const slotGrid = useMemo<SlotCell[]>(() => {
    if (!availability) return []
    const free = new Map(availability.slots.map((s) => [s.start, s.end]))
    const cells = new Map<string, SlotCell>()
    const duration = availability.durationMinutes
    const step = availability.stepMinutes > 0 ? availability.stepMinutes : 30
    if (dayIntervals) {
      for (const interval of dayIntervals) {
        const from = toMinutes(interval.start)
        const to = toMinutes(interval.end)
        for (let m = from; m + duration <= to; m += step) {
          const start = toHHMM(m)
          cells.set(start, {
            start,
            end: free.get(start) ?? toHHMM(m + duration),
            state: free.has(start) ? 'free' : 'busy',
          })
        }
      }
    }
    for (const s of availability.slots) {
      cells.set(s.start, { start: s.start, end: s.end, state: 'free' })
    }
    // собственное время редактируемой записи занято для других, но доступно для неё самой
    if (isEdit && initialTime && date === initialDate && masterId === String(initialMasterId)) {
      const existing = cells.get(initialTime)
      cells.set(initialTime, {
        start: initialTime,
        end: existing?.end ?? toHHMM(toMinutes(initialTime) + duration),
        state: 'current',
      })
    }
    return [...cells.values()].sort((a, b) => a.start.localeCompare(b.start))
  }, [availability, dayIntervals, isEdit, initialTime, initialDate, initialMasterId, date, masterId])

  // выбранный слот, который перестал быть доступным, не должен оставаться выбранным
  useEffect(() => {
    if (!slot) return
    if (slotGrid.length === 0) return
    const stillOk = slotGrid.some((cell) => cell.start === slot && cell.state !== 'busy')
    if (!stillOk) setSlot('')
  }, [slotGrid, slot])

  const selectedService = services.find((s) => s.serviceId === Number(serviceId)) ?? null
  const selectedMaster = masters.find((m) => m.id === Number(masterId)) ?? null
  // Запасная опция нужна и на время загрузки: у выбранного значения всегда должен
  // быть совпадающий <option>, иначе <select> показывает пустое значение.
  // Как только список загрузится и совпадение найдётся, запасная опция исчезает.
  const masterMissing = masterId !== '' && !selectedMaster
  const serviceMissing = serviceId !== '' && !selectedService

  function selectClient(option: AppointmentClient) {
    setClient(option)
    setReplacing(false)
    setClientListOpen(false)
    setClientQuery('')
    setError('')
  }

  function startReplacing() {
    setReplacing(true)
    setClientQuery('')
    setClientListOpen(true)
    setError('')
  }

  function cancelReplacing() {
    setReplacing(false)
    setClientListOpen(false)
    setClientQuery('')
  }

  function changeMaster(value: string) {
    setMasterId(value)
    setServiceId('')
    setSlot('')
    setAvailability(null)
  }

  function changeService(value: string) {
    setServiceId(value)
    setSlot('')
    setAvailability(null)
  }

  function changeDate(value: string) {
    setDate(value)
    setSlot('')
    setAvailability(null)
  }

  function onClientKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setClientListOpen(true)
      setHighlighted((h) => Math.min(h + 1, clientOptions.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((h) => Math.max(h - 1, 0))
    } else if (event.key === 'Enter') {
      if (clientListOpen && clientOptions.length > 0) {
        event.preventDefault()
        selectClient(clientOptions[Math.min(highlighted, clientOptions.length - 1)])
      }
    } else if (event.key === 'Escape' && clientListOpen) {
      event.stopPropagation()
      setClientListOpen(false)
    }
  }

  async function submit() {
    if (sending) return
    if (!client) { setError('Выберите клиента'); return }
    if (!masterId) { setError('Выберите мастера'); return }
    if (!serviceId) { setError('Выберите услугу'); return }
    if (!date) { setError('Укажите дату'); return }
    if (!slot) { setError('Выберите время'); return }
    setSending(true)
    setError('')
    const payload = {
      clientId: client.id,
      masterId: Number(masterId),
      serviceId: Number(serviceId),
      startTime: `${date}T${slot}:00`,
      notes: notes.trim() || undefined,
    }
    try {
      if (isEdit) await updateAppointment(appointmentId, payload)
      else await createAppointment(payload)
      setSaved({
        clientName: client.fullName,
        masterName: selectedMaster?.fullName ?? `Мастер №${masterId}`,
        serviceName: selectedService?.name ?? `Услуга №${serviceId}`,
        date,
        time: slot,
        edited: isEdit,
      })
      onSaved?.()
      onCreated?.()
    } catch (e) {
      // 409: время заняли или оно вне расписания — обновляем предложенные слоты
      setError(errorText(e))
      setVersion((v) => v + 1)
    } finally {
      setSending(false)
    }
  }

  function resetForNext() {
    setSaved(null)
    setSlot('')
    setNotes('')
    setError('')
    setVersion((v) => v + 1)
  }

  return (
    <div className="af-scope af-overlay" onClick={onClose}>
      <div
        className="af-modal"
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Редактирование записи' : 'Новая запись'}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && !clientListOpen) onClose()
        }}
      >
        <div className="af-modal-head">
          <div>
            <h2 className="af-modal-title">{isEdit ? 'Редактирование записи' : 'Новая запись'}</h2>
            <p className="af-modal-sub">
              {isEdit
                ? 'Измените клиента, мастера, услугу или время — проверка расписания выполнится заново'
                : 'Клиент → мастер → услуга → свободное время'}
            </p>
          </div>
          {isEdit && <span className="af-badge">Запись №{appointmentId}</span>}
          <button type="button" className="af-close" onClick={onClose} aria-label="Закрыть">✕</button>
        </div>

        {saved ? (
          <>
            <div className="af-modal-body">
              <div className="af-success-panel">
                <div className="af-success-mark">✓</div>
                <h3 style={{ margin: '0 0 6px' }}>{saved.edited ? 'Запись обновлена' : 'Запись создана'}</h3>
                <p className="af-hint" style={{ margin: 0 }}>
                  {saved.clientName} · {saved.serviceName}
                </p>
                <p className="af-hint" style={{ margin: '4px 0 0' }}>
                  {saved.masterName}, {prettyDate(saved.date)} в {saved.time}
                </p>
              </div>
            </div>
            <div className="af-modal-foot">
              <span className="af-foot-note">Данные календаря и дашборда обновлены</span>
              {!saved.edited && (
                <button type="button" className="af-btn af-btn-ghost" onClick={resetForNext}>Создать ещё</button>
              )}
              <button type="button" className="af-btn af-btn-primary" onClick={onClose}>Готово</button>
            </div>
          </>
        ) : (
          <>
            <div className="af-modal-body">
              {error && <p className="af-alert af-alert-error" role="alert">{error}</p>}

              <div className="af-grid">
                <div>
                  <div className="af-section">
                    <h3 className="af-section-title"><span className="af-step">1</span>Клиент</h3>
                    {client && !replacing ? (
                      <div className="af-client-card">
                        <span className="af-avatar">{initials(client.fullName)}</span>
                        <div>
                          <div className="af-client-name">{client.fullName}</div>
                          <div className="af-client-phone">{client.phone || 'Телефон не указан'}</div>
                        </div>
                        {!clientLocked && (
                          <div className="af-client-actions">
                            <button type="button" className="af-btn af-btn-ghost af-btn-sm" onClick={startReplacing}>
                              Заменить клиента
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="af-search-wrap" ref={clientBoxRef}>
                        <label className="af-label" htmlFor="appointment-client">Поиск по имени или телефону</label>
                        <input
                          id="appointment-client"
                          className="af-input"
                          placeholder="Например, Анна или 912…"
                          value={clientQuery}
                          autoFocus
                          autoComplete="off"
                          role="combobox"
                          aria-expanded={clientListOpen}
                          aria-controls="appointment-client-list"
                          onChange={(event) => {
                            setClientQuery(event.target.value)
                            setClientListOpen(true)
                          }}
                          onFocus={() => setClientListOpen(true)}
                          onKeyDown={onClientKeyDown}
                        />
                        {replacing && client && (
                          <button
                            type="button"
                            className="af-btn af-btn-ghost af-btn-sm"
                            style={{ marginTop: 8 }}
                            onClick={cancelReplacing}
                          >
                            Оставить текущего клиента
                          </button>
                        )}
                        {clientListOpen && (
                          <div id="appointment-client-list" role="listbox" className="af-dropdown">
                            {clientSearching && <div className="af-dropdown-note">Ищем…</div>}
                            {!clientSearching && clientOptions.length === 0 && (
                              <div className="af-dropdown-note">
                                Никого не нашли. Проверьте запрос или добавьте клиента в разделе «Клиенты».
                              </div>
                            )}
                            {!clientSearching && clientOptions.map((option, index) => (
                              <div
                                key={option.id}
                                role="option"
                                aria-selected={index === highlighted}
                                className="af-option"
                                data-active={index === highlighted}
                                onClick={() => selectClient(option)}
                                onMouseEnter={() => setHighlighted(index)}
                              >
                                <span className="af-avatar" style={{ flexBasis: 32, width: 32, height: 32, fontSize: 12 }}>
                                  {initials(option.fullName)}
                                </span>
                                <div>
                                  <div className="af-option-name">{option.fullName}</div>
                                  <div className="af-option-phone">{option.phone || 'Телефон не указан'}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="af-section">
                    <h3 className="af-section-title"><span className="af-step">2</span>Мастер и услуга</h3>
                    <div className="af-field">
                      <label className="af-label" htmlFor="appointment-master">Мастер</label>
                      <select
                        id="appointment-master"
                        className="af-input"
                        value={masterId}
                        disabled={mastersLoading}
                        onChange={(event) => changeMaster(event.target.value)}
                      >
                        <option value="">{mastersLoading ? 'Загружаем мастеров…' : 'Выберите мастера'}</option>
                        {masters.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
                        {masterMissing && <option value={masterId}>Мастер №{masterId}</option>}
                      </select>
                    </div>
                    <div className="af-field">
                      <label className="af-label" htmlFor="appointment-service">Услуга</label>
                      <select
                        id="appointment-service"
                        className="af-input"
                        value={serviceId}
                        disabled={!masterId || servicesLoading}
                        onChange={(event) => changeService(event.target.value)}
                      >
                        <option value="">
                          {!masterId ? 'Сначала выберите мастера' : servicesLoading ? 'Загружаем услуги…' : 'Выберите услугу'}
                        </option>
                        {services.map((s) => (
                          <option key={s.serviceId} value={s.serviceId}>
                            {s.name} · {s.effectiveDurationMinutes} мин · {money(s.effectivePrice)}
                          </option>
                        ))}
                        {serviceMissing && <option value={serviceId}>Услуга №{serviceId}</option>}
                      </select>
                      {masterId && !servicesLoading && services.length === 0 && (
                        <p className="af-hint">У мастера нет активных услуг — добавьте их в разделе «Услуги».</p>
                      )}
                    </div>
                  </div>

                  <div className="af-section">
                    <h3 className="af-section-title">Комментарий</h3>
                    <textarea
                      className="af-input"
                      rows={3}
                      maxLength={2000}
                      placeholder="Необязательно: пожелания, особенности визита…"
                      value={notes}
                      aria-label="Комментарий"
                      onChange={(event) => setNotes(event.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <div className="af-section">
                    <h3 className="af-section-title"><span className="af-step">3</span>Дата и время</h3>
                    <div className="af-field">
                      <label className="af-label" htmlFor="appointment-date">Дата</label>
                      <input
                        id="appointment-date"
                        type="date"
                        className="af-input"
                        value={date}
                        min={todayIso()}
                        onChange={(event) => changeDate(event.target.value)}
                      />
                    </div>
                    {!masterId || !serviceId ? (
                      <div className="af-empty">Выберите мастера и услугу — покажем свободное время на {prettyDate(date)}.</div>
                    ) : slotsLoading ? (
                      <div className="af-skeleton" aria-label="Загружаем свободное время" />
                    ) : slotGrid.length === 0 ? (
                      <div className="af-empty">Свободного времени нет — выберите другой день или мастера.</div>
                    ) : (
                      <>
                        <div className="af-slots" role="group" aria-label={`Свободное время на ${prettyDate(date)}`}>
                          {slotGrid.map((cell) => (
                            <button
                              key={cell.start}
                              type="button"
                              className="af-slot"
                              disabled={cell.state === 'busy'}
                              data-selected={slot === cell.start}
                              data-current={cell.state === 'current'}
                              aria-pressed={slot === cell.start}
                              title={cell.state === 'busy' ? 'Занято или перерыв' : `${cell.start}–${cell.end}`}
                              onClick={() => { setSlot(cell.start); setError('') }}
                            >
                              {cell.start}
                              {cell.state === 'current' && <span className="af-slot-tag">текущее</span>}
                            </button>
                          ))}
                        </div>
                        <div className="af-legend">
                          <span><i className="af-dot af-dot-free" />свободно</span>
                          <span><i className="af-dot af-dot-busy" />занято</span>
                          <span><i className="af-dot af-dot-selected" />выбрано</span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="af-section">
                    <h3 className="af-section-title">Итог</h3>
                    <div className="af-summary">
                      <dl style={{ margin: 0 }}>
                        <div className="af-summary-row">
                          <dt>Клиент</dt>
                          <dd>{client ? client.fullName : '—'}</dd>
                        </div>
                        <div className="af-summary-row">
                          <dt>Мастер</dt>
                          <dd>{selectedMaster?.fullName ?? (masterMissing ? `№${masterId}` : '—')}</dd>
                        </div>
                        <div className="af-summary-row">
                          <dt>Услуга</dt>
                          <dd>{selectedService?.name ?? (serviceMissing ? `№${serviceId}` : '—')}</dd>
                        </div>
                        <div className="af-summary-row">
                          <dt>Когда</dt>
                          <dd>{slot ? `${prettyDate(date)}, ${slot}` : prettyDate(date)}</dd>
                        </div>
                        <div className="af-summary-row">
                          <dt>Длительность</dt>
                          <dd>{selectedService ? `${selectedService.effectiveDurationMinutes} мин` : '—'}</dd>
                        </div>
                      </dl>
                      <div className="af-summary-total">
                        <span>Стоимость</span>
                        <span>{selectedService ? money(selectedService.effectivePrice) : '—'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="af-modal-foot">
              <span className="af-foot-note">
                {isEdit ? 'Сохранение изменит существующую запись, новая не создаётся' : 'Расписание и занятость проверяет сервер'}
              </span>
              <button type="button" className="af-btn af-btn-ghost" onClick={onClose} disabled={sending}>Отмена</button>
              <button
                type="button"
                className="af-btn af-btn-primary"
                onClick={submit}
                disabled={sending}
              >
                {sending ? 'Сохраняем…' : isEdit ? 'Сохранить изменения' : 'Создать запись'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}