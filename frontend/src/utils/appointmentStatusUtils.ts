import { STATUS_LABELS } from '../pages/shared'

export type AppointmentStatus = 'SCHEDULED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW'

/**
 * Возвращает список разрешенных переходов статуса с учетом временных ограничений.
 * Зеркалит логику backend-класса AppointmentStatusTransitions.
 *
 * - CONFIRMED: только если запись еще не началась (startTime > now)
 * - NO_SHOW: только если время начала уже наступило (startTime <= now)
 * - COMPLETED: только если запись уже должна была закончиться (endTime <= now)
 * - CANCELED: доступна всегда для не-терминальных статусов
 */
export function getAvailableTransitions(
  currentStatus: string,
  startTime: string,
  endTime: string,
  now: Date = new Date()
): AppointmentStatus[] {
  const start = new Date(startTime)
  const end = new Date(endTime)
  const transitions: AppointmentStatus[] = []

  if (currentStatus === 'SCHEDULED') {
    transitions.push('CANCELED')
    if (start > now) {
      transitions.push('CONFIRMED')
    }
    if (start <= now) {
      transitions.push('NO_SHOW')
    }
    // Завершить запись можно, только если время окончания уже наступило
    if (end <= now) {
      transitions.push('COMPLETED')
    }
  } else if (currentStatus === 'CONFIRMED') {
    transitions.push('CANCELED')
    if (end <= now) {
      transitions.push('COMPLETED')
    }
    if (start <= now) {
      transitions.push('NO_SHOW')
    }
  }
  // COMPLETED, CANCELED, NO_SHOW — терминальные статусы, переходов нет

  return transitions
}

export function getStatusLabel(status: string): string {
  return STATUS_LABELS[status] || status
}