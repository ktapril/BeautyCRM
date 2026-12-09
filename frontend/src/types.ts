// Minimal shapes of the entities the new screens need. The backend returns more fields.

export interface ClientLite {
  id: number
  fullName: string
  phone?: string
  deleted?: boolean
}

export interface MasterLite {
  id: number
  fullName: string
  specialization?: string
  deleted?: boolean
}

export interface AppointmentLite {
  id: number
  clientId: number
  masterId: number
  serviceName: string
  startTime: string
  endTime: string
  status: string
  notes?: string
}
