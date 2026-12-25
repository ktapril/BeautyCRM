import { useState, useEffect } from 'react'
import { getServices, getServiceMasters } from '../../services/api'
import { getAvailability } from '../../services/api'
import type { CatalogService, ServiceMaster, Availability } from '../../services/api'
import type { ClientAppointment, ClientAppointmentUpdateRequest } from '../../types/models'

interface Props {
  appointment: ClientAppointment
  onSubmit: (data: ClientAppointmentUpdateRequest) => Promise<void>
  onSuccess: () => void
  onCancel: () => void
}

function getLocalToday(): string {
  const today = new Date()
  const yyyy = today.getFullYear()
  const mm = String(today.getMonth() + 1).padStart(2, '0')
  const dd = String(today.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function getInitials(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0][0].toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

export function ClientRescheduleForm({ appointment, onSubmit, onSuccess, onCancel }: Props) {
  const [services, setServices] = useState<CatalogService[]>([])
  const [masters, setMasters] = useState<ServiceMaster[]>([])
  const [availability, setAvailability] = useState<Availability | null>(null)
  const [servicesLoading, setServicesLoading] = useState(false)
  const [mastersLoading, setMastersLoading] = useState(false)
  const [availabilityLoading, setAvailabilityLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null)
  const [selectedMasterId, setSelectedMasterId] = useState<number | null>(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)
  const [notes, setNotes] = useState(appointment.notes || '')

  // Загрузка услуг + предзаполнение текущей услуги
  useEffect(() => {
    let active = true
    setServicesLoading(true)
    getServices(false)
      .then((data) => {
        if (!active) return
        setServices(data)
        const currentService = data.find((s) => s.name === appointment.serviceName)
        if (currentService) {
          setSelectedServiceId(currentService.id)
        }
      })
      .catch(() => {
        if (active) setError('Не удалось загрузить услуги')
      })
      .finally(() => {
        if (active) setServicesLoading(false)
      })
    return () => { active = false }
  }, [appointment.serviceName])

  // Загрузка мастеров + предзаполнение текущего мастера по ID
  useEffect(() => {
    if (!selectedServiceId) {
      setMastersLoading(false)
      setMasters([])
      setSelectedMasterId(null)
      setSelectedDate('')
      setSelectedSlot(null)
      setAvailability(null)
      return
    }
    let active = true
    setMastersLoading(true)
    setError('')
    setMasters([])
    setSelectedMasterId(null)
    setSelectedDate('')
    setSelectedSlot(null)
    setAvailability(null)

    getServiceMasters(selectedServiceId)
      .then((data) => {
        if (!active) return
        setMasters(data)
        const currentMaster = data.find((m) => m.masterId === appointment.masterId)
        if (currentMaster) {
          setSelectedMasterId(currentMaster.masterId)
        }
      })
      .catch(() => {
        if (active) setError('Не удалось загрузить мастеров')
      })
      .finally(() => {
        if (active) setMastersLoading(false)
      })
    return () => { active = false }
  }, [selectedServiceId, appointment.masterId])

  // Загрузка слотов
  useEffect(() => {
    if (!selectedMasterId || !selectedDate || !selectedServiceId) {
      setAvailabilityLoading(false)
      setSelectedSlot(null)
      setAvailability(null)
      return
    }
    let active = true
    setAvailabilityLoading(true)
    setError('')
    setSelectedSlot(null)
    setAvailability(null)

    getAvailability(selectedMasterId, selectedServiceId, selectedDate)
      .then((data) => {
        if (active) setAvailability(data)
      })
      .catch(() => {
        if (active) setError('Не удалось загрузить свободное время')
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false)
      })
    return () => { active = false }
  }, [selectedMasterId, selectedDate, selectedServiceId])

  const handleSubmit = async () => {
    if (!selectedServiceId || !selectedMasterId || !selectedDate || !selectedSlot) {
      setError('Заполните все поля')
      return
    }

    const startTime = `${selectedDate}T${selectedSlot}:00`
    const data: ClientAppointmentUpdateRequest = {
      serviceId: selectedServiceId,
      masterId: selectedMasterId,
      startTime,
      notes: notes || undefined,
    }

    setSubmitting(true)
    setError('')
    try {
      await onSubmit(data)
      onSuccess()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка переноса записи')
    } finally {
      setSubmitting(false)
    }
  }

  const selectedService = services.find((s) => s.id === selectedServiceId)
  const selectedMaster = masters.find((m) => m.masterId === selectedMasterId)

  return (
    <div>
      <h2>Перенос записи</h2>

      <div style={{ padding: 12, background: '#eaf0f7', border: '1px solid #4a6fa5', borderRadius: 8, marginBottom: 16 }}>
        <strong>Текущая запись:</strong>
        <p style={{ margin: '8px 0 0' }}>{appointment.serviceName} — {appointment.masterName}</p>
        <p style={{ margin: '4px 0 0' }}>{new Date(appointment.startTime).toLocaleString('ru-RU')}</p>
      </div>

      {error && <p style={{ color: '#B54545' }}>{error}</p>}

      <div style={{ marginBottom: 24 }}>
        <h3>Шаг 1: Выберите услугу</h3>
        {servicesLoading ? (
          <p>Загрузка...</p>
        ) : (
          <select
            className="form-input"
            value={selectedServiceId ?? ''}
            onChange={(e) => {
              setSelectedServiceId(Number(e.target.value) || null)
            }}
            disabled={submitting}
          >
            <option value="">-- Выберите услугу --</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.price} ₽ ({s.durationMinutes} мин)
              </option>
            ))}
          </select>
        )}
      </div>

      {selectedServiceId && (
        <div style={{ marginBottom: 24 }}>
          <h3>Шаг 2: Выберите мастера</h3>
          {mastersLoading ? (
            <p>Загрузка...</p>
          ) : masters.length === 0 ? (
            <p>Нет мастеров для этой услуги.</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
              {masters.map((m) => {
                const isSelected = selectedMasterId === m.masterId
                return (
                  <button
                    key={m.masterId}
                    type="button"
                    onClick={() => {
                      setSelectedMasterId(m.masterId)
                      setSelectedDate('')
                      setSelectedSlot(null)
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      border: `2px solid ${isSelected ? 'var(--primary)' : 'var(--border-color, #ddd)'}`,
                      borderRadius: 12,
                      background: isSelected ? 'var(--primary-light, #eadde2)' : 'var(--card, #fff)',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        flex: '0 0 auto',
                        background: 'var(--primary-light, #eadde2)',
                        color: 'var(--primary, #9b716b)',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 14,
                        fontWeight: 700,
                      }}
                    >
                      {m.photoUrl ? (
                        <img
                          src={m.photoUrl}
                          alt={m.fullName}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      ) : (
                        getInitials(m.fullName)
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{m.fullName}</div>
                      {m.specialization && (
                        <div style={{ fontSize: 12, color: 'var(--text-light, #9a8e89)' }}>{m.specialization}</div>
                      )}
                      <div style={{ fontSize: 12, marginTop: 2 }}>
                        {m.effectivePrice} ₽ · {m.effectiveDurationMinutes} мин
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {selectedMasterId && (
        <div style={{ marginBottom: 24 }}>
          <h3>Шаг 3: Выберите дату</h3>
          <input
            type="date"
            className="form-input"
            value={selectedDate}
            min={getLocalToday()}
            onChange={(e) => {
              setSelectedDate(e.target.value)
              setSelectedSlot(null)
            }}
            disabled={submitting}
          />
        </div>
      )}

      {selectedDate && (
        <div style={{ marginBottom: 24 }}>
          <h3>Шаг 4: Выберите время</h3>
          {availabilityLoading ? (
            <p>Загрузка...</p>
          ) : availability && availability.slots.length === 0 ? (
            <p>Нет свободного времени на эту дату.</p>
          ) : availability ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
              {availability.slots.map((slot) => (
                <button
                  key={slot.start}
                  className={`btn ${selectedSlot === slot.start ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => setSelectedSlot(slot.start)}
                  disabled={submitting}
                >
                  {slot.start}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {selectedSlot && (
        <div style={{ marginBottom: 24 }}>
          <h3>Примечание (необязательно)</h3>
          <textarea
            className="form-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ваши пожелания..."
            rows={3}
            disabled={submitting}
          />
        </div>
      )}

      {selectedSlot && (
        <div style={{ padding: 16, border: '1px solid var(--border-color, #ddd)', borderRadius: 12, marginBottom: 16 }}>
          <h3>Новые данные записи</h3>
          <p><strong>Услуга:</strong> {selectedService?.name}</p>
          <p><strong>Мастер:</strong> {selectedMaster?.fullName}</p>
          <p><strong>Дата:</strong> {new Date(selectedDate).toLocaleDateString('ru-RU')}</p>
          <p><strong>Время:</strong> {selectedSlot}</p>
          <p><strong>Стоимость:</strong> {selectedMaster?.effectivePrice} ₽</p>
          <p><strong>Длительность:</strong> {selectedMaster?.effectiveDurationMinutes} мин</p>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button
          className="btn btn-outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Отмена
        </button>
        <button
          className="btn btn-primary"
          onClick={handleSubmit}
          disabled={!selectedSlot || servicesLoading || mastersLoading || availabilityLoading || submitting}
          style={{ flex: 1 }}
        >
          {submitting ? 'Сохранение...' : 'Сохранить изменения'}
        </button>
      </div>
    </div>
  )
}