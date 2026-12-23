import { useEffect, useState } from 'react'
import { getMyAppointments } from '../services/api'
import type { MasterAppointment } from '../services/api'
import type { CrmUser } from './useCrmData'

/** Appointments of the logged-in master. Moved verbatim from App.tsx. */
export function useMyAppointments(currentUser: CrmUser | null | undefined) {
  const [myAppointments, setMyAppointments] = useState<MasterAppointment[]>([])
  const [myAppointmentsLoading, setMyAppointmentsLoading] = useState(false)
  const [myAppointmentsError, setMyAppointmentsError] = useState('')

  useEffect(() => {
    if (currentUser?.role !== 'MASTER') return
    setMyAppointmentsLoading(true)
    setMyAppointmentsError('')
    getMyAppointments()
      .then((data) => setMyAppointments(data))
      .catch(() => setMyAppointmentsError('Не удалось загрузить ваши записи'))
      .finally(() => setMyAppointmentsLoading(false))
  }, [currentUser])

  return { myAppointments, myAppointmentsLoading, myAppointmentsError }
}