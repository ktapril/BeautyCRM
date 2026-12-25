import { useEffect, useState } from 'react'
import { getAppointments, getMasterSchedule } from '../services/api'
import type { MasterSchedule } from '../services/api'
import type { AppointmentLite } from '../types'
import { errorText } from '../pages/shared'

/** Расширение AppointmentLite полями, которые бэкенд возвращает в JSON. */
export type DayAppointment = AppointmentLite & {
  serviceId?: number | null
  notes?: string | null
  price?: number | null
}

/**
 * Хук для загрузки данных календаря конкретного мастера на выбранную дату.
 * Возвращает расписание, список записей мастера, состояния загрузки/ошибки,
 * функцию перезагрузки и функцию локального обновления записи.
 *
 * Локальное обновление используется для мгновенного отражения смены статуса
 * без полного перезапроса данных.
 *
 * При смене мастера или даты старые данные очищаются ДО начала нового запроса,
 * чтобы пользователь не видел устаревшую информацию при ошибке загрузки.
 */
export function useCalendarAppointments(masterId: string, date: string) {
  const [schedule, setSchedule] = useState<MasterSchedule | null>(null)
  const [appointments, setAppointments] = useState<DayAppointment[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // Если мастер не выбран, очищаем все данные и выходим
    if (!masterId) {
      setSchedule(null)
      setAppointments([])
      setLoading(false)
      setError('')
      return
    }

    let active = true

    // Очищаем старые данные ДО начала нового запроса,
    // чтобы при ошибке загрузки пользователь не видел данные предыдущего мастера
    setSchedule(null)
    setAppointments([])
    setLoading(true)
    setError('')

    Promise.all([
      getMasterSchedule(Number(masterId), date),
      getAppointments(),
    ])
      .then(([loadedSchedule, all]) => {
        if (!active) return
        setSchedule(loadedSchedule)
        setAppointments((all as DayAppointment[]).filter((a) => a.masterId === Number(masterId)))
      })
      .catch((e) => {
        if (!active) return
        // При ошибке очищаем данные, чтобы не показывать устаревшую информацию
        setSchedule(null)
        setAppointments([])
        setError(errorText(e))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [masterId, date, version])

  /** Локально обновляет запись (например, после смены статуса). */
  function updateAppointmentLocally(id: number, patch: Partial<DayAppointment>) {
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...patch } : a))
    )
  }

  return {
    schedule,
    appointments,
    loading,
    error,
    reload: () => setVersion((v) => v + 1),
    updateAppointmentLocally,
  }
}