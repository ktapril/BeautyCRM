import { useEffect, useState } from 'react'
import { getAppointments, getClients, getMasters, getSalonSettings, getStaff } from '../services/api'
import type { SalonSettings, Staff } from '../services/api'
import type { Appointment, Client, Master } from '../types/models'

export const FALLBACK_BRAND = 'Angel Face'

/** Minimal shape the CRM loaders need from the session. */
export interface CrmUser {
  role: string
}

/**
 * Lists of the CRM (clients, masters, appointments, staff) plus the salon name.
 *
 * Moved verbatim from App.tsx. There is exactly ONE polling interval (10 s),
 * shared by all lists, plus the visibilitychange / focus refresh - never one
 * timer per list. Setters are exposed so the action hooks can update the lists
 * after a mutation without owning a second copy of the data.
 */
export function useCrmData(currentUser: CrmUser | null | undefined) {
  const [salonName, setSalonName] = useState(FALLBACK_BRAND)
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [masters, setMasters] = useState<Master[]>([])
  const [mastersLoading, setMastersLoading] = useState(false)
  const [masterError, setMasterError] = useState('')
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [appointmentsLoading, setAppointmentsLoading] = useState(false)
  const [appointmentsError, setAppointmentsError] = useState('')
  const [appointmentsVersion, setAppointmentsVersion] = useState(0)
  const [staff, setStaff] = useState<Staff[]>([])
  const [staffLoading, setStaffLoading] = useState(false)
  const [staffError, setStaffError] = useState('')

  // the salon name is a real setting: it brands the header and the dashboard
  useEffect(() => {
    if (!currentUser || !['OWNER', 'ADMIN'].includes(currentUser.role)) return
    let active = true
    getSalonSettings()
      .then((settings: SalonSettings) => {
        if (active && settings.name) setSalonName(settings.name)
      })
      .catch(() => {
        // branding only: keep the fallback, do not surface an error here
      })
    return () => { active = false }
  }, [currentUser])

  useEffect(() => {
    if (!currentUser || !['OWNER', 'ADMIN'].includes(currentUser.role)) {
      setLoading(false)
      return
    }
    getClients()
      .then((data) => setClients(data.filter((client: Client) => !client.deleted)))
      .catch(() => setError('Не удалось загрузить клиентов'))
      .finally(() => setLoading(false))
  }, [currentUser])

  useEffect(() => {
    if (!currentUser || !['OWNER', 'ADMIN'].includes(currentUser.role)) return
    setMastersLoading(true)
    getMasters()
      .then((data) => setMasters(data.filter((master: Master) => !master.deleted)))
      .catch(() => setMasterError('Не удалось загрузить мастеров'))
      .finally(() => setMastersLoading(false))
  }, [currentUser])

  useEffect(() => {
    if (!currentUser || !['OWNER', 'ADMIN'].includes(currentUser.role)) return
    setAppointmentsLoading(true)
    setAppointmentsError('')
    getAppointments()
      .then((data) => setAppointments(data))
      .catch(() => setAppointmentsError('Не удалось загрузить записи'))
      .finally(() => setAppointmentsLoading(false))
  }, [currentUser, appointmentsVersion])

  useEffect(() => {
    if (currentUser?.role !== 'OWNER') return
    setStaffLoading(true)
    setStaffError('')
    getStaff()
      .then((data) => setStaff(data))
      .catch(() => setStaffError('Не удалось загрузить сотрудников'))
      .finally(() => setStaffLoading(false))
  }, [currentUser])

  // single polling timer: refresh on interval, on tab focus and on visibility
  useEffect(() => {
    if (!currentUser || !['OWNER', 'ADMIN'].includes(currentUser.role)) return
    let active = true
    let refreshing = false
    const refreshData = async () => {
      if (refreshing || document.visibilityState !== 'visible') return
      refreshing = true
      const tasks: Promise<void>[] = [
        getClients()
          .then((data) => {
            if (active) {
              setClients(data.filter((client: Client) => !client.deleted))
              setError('')
            }
          })
          .catch(() => {
            if (active) setError('Не удалось обновить клиентов')
          }),
        getMasters()
          .then((data) => {
            if (active) {
              setMasters(data.filter((master: Master) => !master.deleted))
              setMasterError('')
            }
          })
          .catch(() => {
            if (active) setMasterError('Не удалось обновить мастеров')
          }),
        getAppointments()
          .then((data) => {
            if (active) {
              setAppointments(data)
              setAppointmentsError('')
            }
          })
          .catch(() => {
            if (active) setAppointmentsError('Не удалось обновить записи')
          }),
      ]
      if (currentUser.role === 'OWNER') {
        tasks.push(
          getStaff()
            .then((data) => {
              if (active) {
                setStaff(data)
                setStaffError('')
              }
            })
            .catch(() => {
              if (active) setStaffError('Не удалось обновить сотрудников')
            })
        )
      }
      try {
        await Promise.all(tasks)
      } finally {
        refreshing = false
      }
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void refreshData()
      }
    }
    const interval = window.setInterval(() => {
      void refreshData()
    }, 10000)
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('focus', refreshData)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('focus', refreshData)
    }
  }, [currentUser])

  /** Immediate reload of the appointments list after a booking was saved. */
  function refreshAppointments() {
    setAppointmentsVersion((v) => v + 1)
  }

  return {
    salonName,
    setSalonName,
    clients,
    setClients,
    loading,
    error,
    masters,
    setMasters,
    mastersLoading,
    masterError,
    setMasterError,
    appointments,
    appointmentsLoading,
    appointmentsError,
    refreshAppointments,
    staff,
    setStaff,
    staffLoading,
    staffError,
    setStaffError,
  }
}