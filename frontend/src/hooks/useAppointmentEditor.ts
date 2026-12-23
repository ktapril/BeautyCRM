import { useState } from 'react'
import type { Appointment, AppointmentEditorState, Client } from '../types/models'
import { todayIso } from '../pages/shared'

interface Params {
  clients: Client[]
  /** Bumps appointmentsVersion so the lists and the dashboard refresh at once. */
  onSaved: () => void
}

/**
 * Which appointment the shared AppointmentFormModal is opened with.
 * The modal itself is untouched: this hook only prepares its props.
 */
export function useAppointmentEditor({ clients, onSaved }: Params) {
  const [state, setState] = useState<AppointmentEditorState | null>(null)

  /** «Добавить запись» in the appointments section: no client preselected. */
  function openCreate() {
    setState({
      appointmentId: null,
      client: null,
      masterId: null,
      serviceId: null,
      date: todayIso(),
      time: '',
      notes: '',
    })
  }

  /** «Записать» on a client row or in the client card. */
  function openCreateForClient(client: Client) {
    setState({
      appointmentId: null,
      client: { id: client.id, fullName: client.fullName, phone: client.phone },
      masterId: null,
      serviceId: null,
      date: todayIso(),
      time: '',
      notes: '',
    })
  }

  /** Editing an existing appointment from the list or the dashboard. */
  function openEdit(appointment: Appointment) {
    const client = clients.find((item) => item.id === appointment.clientId)
    setState({
      appointmentId: appointment.id,
      client: {
        id: appointment.clientId,
        fullName: client?.fullName ?? `Клиент №${appointment.clientId}`,
        phone: client?.phone ?? '',
      },
      masterId: appointment.masterId,
      serviceId: appointment.serviceId,
      date: appointment.startTime.slice(0, 10),
      time: appointment.startTime.slice(11, 16),
      notes: appointment.notes ?? '',
    })
  }

  function close() {
    setState(null)
  }

  function handleSaved() {
    onSaved()
  }

  return { state, openCreate, openCreateForClient, openEdit, close, handleSaved }
}