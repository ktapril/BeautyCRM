import { describe, it, expect } from 'vitest'
import type { Appointment, Master } from '../types/models'
import {
  getPeriodRange,
  getMoscowToday,
  isInPeriod,
  filterByPeriod,
  countByStatus,
  calculateRevenue,
  calculateAverageCheck,
  getPopularServices,
  getMasterLoad,
} from './dashboardAggregation'

const mockAppointment = (overrides: Partial<Appointment>): Appointment => ({
  id: 1,
  clientId: 1,
  masterId: 1,
  serviceId: 1,
  serviceName: 'Услуга',
  startTime: '2026-12-25T10:00:00',
  endTime: '2026-12-25T11:00:00',
  status: 'SCHEDULED',
  notes: '',
  price: 1000,
  ...overrides,
})

/** Factory для тестовых мастеров — все поля модели заполнены. */
const mockMaster = (overrides: Partial<Master>): Master => ({
  id: 1,
  fullName: 'Мастер',
  specialization: '',
  phone: '',
  email: '',
  deleted: false,
  photoUrl: null,
  ...overrides,
})

describe('getMoscowToday', () => {
  it('возвращает дату в Europe/Moscow', () => {
    // 25 декабря 2026, 12:00 UTC = 15:00 Москвы
    const now = new Date(Date.UTC(2026, 11, 25, 12, 0))
    expect(getMoscowToday(now)).toBe('2026-12-25')
  })

  it('учитывает смещение часового пояса', () => {
    // 25 декабря 2026, 22:00 UTC = 26 декабря 01:00 Москвы
    const now = new Date(Date.UTC(2026, 11, 25, 22, 0))
    expect(getMoscowToday(now)).toBe('2026-12-26')
  })
})

describe('getPeriodRange', () => {
  it('возвращает сегодня для периода today', () => {
    const now = new Date(Date.UTC(2026, 11, 25, 12, 0))
    const range = getPeriodRange('today', now)
    expect(range.from).toBe('2026-12-25')
    expect(range.to).toBe('2026-12-25')
  })

  it('возвращает неделю (пн-вс) для периода week', () => {
    // 25 декабря 2026 — пятница
    const now = new Date(Date.UTC(2026, 11, 25, 12, 0))
    const range = getPeriodRange('week', now)
    expect(range.from).toBe('2026-12-21')
    expect(range.to).toBe('2026-12-27')
  })

  it('возвращает месяц для периода month', () => {
    const now = new Date(Date.UTC(2026, 11, 25, 12, 0))
    const range = getPeriodRange('month', now)
    expect(range.from).toBe('2026-12-01')
    expect(range.to).toBe('2026-12-31')
  })
})

describe('isInPeriod', () => {
  it('возвращает true для записи внутри периода', () => {
    expect(isInPeriod('2026-12-25T10:00:00', '2026-12-25', '2026-12-25')).toBe(true)
    expect(isInPeriod('2026-12-25T23:59:59', '2026-12-01', '2026-12-31')).toBe(true)
  })

  it('возвращает false для записи вне периода', () => {
    expect(isInPeriod('2026-12-26T10:00:00', '2026-12-25', '2026-12-25')).toBe(false)
    expect(isInPeriod('2026-11-30T10:00:00', '2026-12-01', '2026-12-31')).toBe(false)
  })
})

describe('filterByPeriod', () => {
  it('фильтрует записи по периоду', () => {
    const appointments = [
      mockAppointment({ startTime: '2026-12-25T10:00:00' }),
      mockAppointment({ startTime: '2026-12-26T10:00:00' }),
      mockAppointment({ startTime: '2026-12-24T10:00:00' }),
    ]
    const filtered = filterByPeriod(appointments, '2026-12-25', '2026-12-25')
    expect(filtered).toHaveLength(1)
    expect(filtered[0].startTime).toBe('2026-12-25T10:00:00')
  })
})

describe('countByStatus', () => {
  it('подсчитывает записи по статусам', () => {
    const appointments = [
      mockAppointment({ status: 'SCHEDULED' }),
      mockAppointment({ status: 'SCHEDULED' }),
      mockAppointment({ status: 'COMPLETED' }),
      mockAppointment({ status: 'CANCELED' }),
    ]
    const counts = countByStatus(appointments)
    expect(counts.SCHEDULED).toBe(2)
    expect(counts.COMPLETED).toBe(1)
    expect(counts.CANCELED).toBe(1)
    expect(counts.CONFIRMED).toBe(0)
    expect(counts.NO_SHOW).toBe(0)
  })
})

describe('calculateRevenue', () => {
  it('считает выручку только по COMPLETED с price != null', () => {
    const appointments = [
      mockAppointment({ status: 'COMPLETED', price: 1000 }),
      mockAppointment({ status: 'COMPLETED', price: 2000 }),
      mockAppointment({ status: 'COMPLETED', price: null }),
      mockAppointment({ status: 'CANCELED', price: 3000 }),
      mockAppointment({ status: 'SCHEDULED', price: 4000 }),
    ]
    expect(calculateRevenue(appointments)).toBe(3000)
  })

  it('возвращает 0 если нет завершённых записей', () => {
    const appointments = [mockAppointment({ status: 'SCHEDULED', price: 1000 })]
    expect(calculateRevenue(appointments)).toBe(0)
  })
})

describe('calculateAverageCheck', () => {
  it('считает средний чек по завершённым записям с известной ценой', () => {
    const appointments = [
      mockAppointment({ status: 'COMPLETED', price: 1000 }),
      mockAppointment({ status: 'COMPLETED', price: 2000 }),
      mockAppointment({ status: 'COMPLETED', price: null }),
    ]
    expect(calculateAverageCheck(appointments)).toBe(1500)
  })

  it('возвращает 0 если нет завершённых записей с ценой', () => {
    const appointments = [
      mockAppointment({ status: 'COMPLETED', price: null }),
      mockAppointment({ status: 'SCHEDULED', price: 1000 }),
    ]
    expect(calculateAverageCheck(appointments)).toBe(0)
  })
})

describe('getPopularServices', () => {
  it('возвращает топ услуг по количеству записей', () => {
    const appointments = [
      mockAppointment({ serviceName: 'Услуга A' }),
      mockAppointment({ serviceName: 'Услуга A' }),
      mockAppointment({ serviceName: 'Услуга B' }),
      mockAppointment({ serviceName: 'Услуга C' }),
      mockAppointment({ serviceName: 'Услуга C' }),
      mockAppointment({ serviceName: 'Услуга C' }),
    ]
    const popular = getPopularServices(appointments, 2)
    expect(popular).toHaveLength(2)
    expect(popular[0].serviceName).toBe('Услуга C')
    expect(popular[0].count).toBe(3)
    expect(popular[1].serviceName).toBe('Услуга A')
    expect(popular[1].count).toBe(2)
  })

  it('считает completedCount по всем COMPLETED, revenue — только с ценой', () => {
    const appointments = [
      mockAppointment({ serviceName: 'Услуга A', status: 'COMPLETED', price: 1000 }),
      mockAppointment({ serviceName: 'Услуга A', status: 'COMPLETED', price: null }),
      mockAppointment({ serviceName: 'Услуга A', status: 'CANCELED', price: 3000 }),
    ]
    const popular = getPopularServices(appointments)
    expect(popular[0].revenue).toBe(1000)
    expect(popular[0].completedCount).toBe(2)
    expect(popular[0].count).toBe(3)
  })
})

describe('getMasterLoad', () => {
  it('рассчитывает загруженность мастеров', () => {
    const masters = [
      mockMaster({ id: 1, fullName: 'Мастер 1' }),
      mockMaster({ id: 2, fullName: 'Мастер 2' }),
    ]
    const appointments = [
      mockAppointment({ masterId: 1, status: 'COMPLETED', price: 1000 }),
      mockAppointment({ masterId: 1, status: 'COMPLETED', price: 2000 }),
      mockAppointment({ masterId: 2, status: 'CANCELED', price: 3000 }),
    ]
    const load = getMasterLoad(appointments, masters)
    expect(load).toHaveLength(2)
    expect(load[0].masterId).toBe(1)
    expect(load[0].total).toBe(2)
    expect(load[0].completed).toBe(2)
    expect(load[0].revenue).toBe(3000)
    expect(load[1].masterId).toBe(2)
    expect(load[1].total).toBe(1)
    expect(load[1].canceled).toBe(1)
    expect(load[1].revenue).toBe(0)
  })

  it('включает мастеров без записей', () => {
    const masters = [mockMaster({ id: 1, fullName: 'Мастер 1' })]
    const load = getMasterLoad([], masters)
    expect(load).toHaveLength(1)
    expect(load[0].total).toBe(0)
  })
})