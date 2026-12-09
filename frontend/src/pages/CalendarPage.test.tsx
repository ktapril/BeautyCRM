import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import CalendarPage from './CalendarPage'
import * as api from '../services/api'

vi.mock('../services/api')
const mocked = vi.mocked(api)

const MONDAY = '2030-03-04'

const schedule = {
  masterId: 10,
  workingHours: [{ id: 1, weekday: 1, startTime: '10:00', endTime: '14:00' }],
  timeOff: [{ id: 5, startAt: `${MONDAY}T12:00:00`, endAt: `${MONDAY}T13:00:00`, type: 'BREAK' as const, reason: null }],
}
const offered = [
  { serviceId: 7, name: 'Facial', description: null, active: true, price: 3500, durationMinutes: 60,
    customPrice: null, customDurationMinutes: null, effectivePrice: 3500, effectiveDurationMinutes: 60 },
  { serviceId: 8, name: 'Archived', description: null, active: false, price: 100, durationMinutes: 30,
    customPrice: null, customDurationMinutes: null, effectivePrice: 100, effectiveDurationMinutes: 30 },
]
const availability = {
  masterId: 10, serviceId: 7, date: MONDAY, durationMinutes: 60, stepMinutes: 30,
  slots: [{ start: '10:00', end: '11:00' }, { start: '10:30', end: '11:30' }, { start: '13:00', end: '14:00' }],
}

beforeEach(() => {
  mocked.getMasters.mockResolvedValue([{ id: 10, fullName: 'Anna', deleted: false }])
  mocked.getClients.mockResolvedValue([
    { id: 1, fullName: 'Maria', phone: '+7 900', deleted: false },
    { id: 2, fullName: 'Removed', deleted: true },
  ])
  mocked.getMasterSchedule.mockResolvedValue(schedule)
  mocked.getMasterServices.mockResolvedValue(offered)
  mocked.getAppointments.mockResolvedValue([
    { id: 100, clientId: 1, masterId: 10, serviceName: 'Facial', startTime: `${MONDAY}T11:00:00`, endTime: `${MONDAY}T12:00:00`, status: 'SCHEDULED' },
    { id: 101, clientId: 1, masterId: 10, serviceName: 'Other day', startTime: '2030-03-05T11:00:00', endTime: '2030-03-05T12:00:00', status: 'SCHEDULED' },
    { id: 102, clientId: 1, masterId: 99, serviceName: 'Other master', startTime: `${MONDAY}T11:00:00`, endTime: `${MONDAY}T12:00:00`, status: 'SCHEDULED' },
  ])
  mocked.getAvailability.mockResolvedValue(availability)
})
afterEach(() => cleanup())

async function openDay() {
  await screen.findByRole('option', { name: 'Anna' })
  fireEvent.change(screen.getByLabelText('Дата'), { target: { value: MONDAY } })
  fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
  await screen.findByText('Рабочее время в этот день')
}

describe('CalendarPage: day view', () => {
  it('shows working time, time off and only that master’s appointments of that day', async () => {
    render(<CalendarPage />)
    await openDay()

    expect(screen.getByText('10:00–14:00')).toBeTruthy()
    expect(screen.getByText(/Перерыв \(12:00–13:00\)/)).toBeTruthy()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10, MONDAY)

    expect(screen.getByText('11:00–12:00')).toBeTruthy()
    expect(screen.getAllByText('Maria').length).toBeGreaterThan(0)
    expect(screen.queryByText('Other day')).toBeNull()
    expect(screen.queryByText('Other master')).toBeNull()
  })

  it('says so when the master does not work that weekday', async () => {
    render(<CalendarPage />)
    await screen.findByRole('option', { name: 'Anna' })
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2030-03-05' } })   // Tuesday
    fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })

    expect(await screen.findByText('Мастер в этот день не работает')).toBeTruthy()
  })
})

describe('CalendarPage: booking', () => {
  it('offers only active services, loads free slots for the chosen service and date', async () => {
    render(<CalendarPage />)
    await openDay()

    expect(screen.queryByRole('option', { name: /Archived/ })).toBeNull()
    expect(screen.queryByRole('option', { name: /Removed/ })).toBeNull()

    fireEvent.change(screen.getByLabelText('Услуга'), { target: { value: '7' } })

    await waitFor(() => expect(mocked.getAvailability).toHaveBeenCalledWith(10, 7, MONDAY))
    expect(await screen.findByRole('button', { name: '10:00' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '13:00' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: '11:00' })).toBeNull()
  })

  it('creates an appointment for the chosen slot and refreshes the day and the slots', async () => {
    mocked.createAppointment.mockResolvedValue({})
    render(<CalendarPage />)
    await openDay()
    fireEvent.change(screen.getByLabelText('Клиент'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Услуга'), { target: { value: '7' } })
    fireEvent.click(await screen.findByRole('button', { name: '10:30' }))
    expect(screen.getByRole('button', { name: '10:30' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.change(screen.getByLabelText('Комментарий'), { target: { value: ' first visit ' } })
    const before = mocked.getAvailability.mock.calls.length

    fireEvent.click(screen.getByRole('button', { name: 'Записать' }))

    await waitFor(() => expect(mocked.createAppointment).toHaveBeenCalledTimes(1))
    expect(mocked.createAppointment).toHaveBeenCalledWith({
      clientId: 1, masterId: 10, serviceId: 7, startTime: `${MONDAY}T10:30:00`, notes: 'first visit',
    })
    expect((await screen.findByRole('status')).textContent).toContain('Запись создана')
    await waitFor(() => expect(mocked.getAvailability.mock.calls.length).toBeGreaterThan(before))
  })

  it('asks for client, service and time before calling the API', async () => {
    render(<CalendarPage />)
    await openDay()

    fireEvent.click(screen.getByRole('button', { name: 'Записать' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Выберите клиента')

    fireEvent.change(screen.getByLabelText('Клиент'), { target: { value: '1' } })
    fireEvent.click(screen.getByRole('button', { name: 'Записать' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Выберите услугу')

    fireEvent.change(screen.getByLabelText('Услуга'), { target: { value: '7' } })
    await screen.findByRole('button', { name: '10:00' })
    fireEvent.click(screen.getByRole('button', { name: 'Записать' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Выберите время')

    expect(mocked.createAppointment).not.toHaveBeenCalled()
  })

  it('shows the backend message and reloads the slots when the time was just taken (409)', async () => {
    mocked.createAppointment.mockRejectedValue(new Error('Мастер уже занят в это время'))
    render(<CalendarPage />)
    await openDay()
    fireEvent.change(screen.getByLabelText('Клиент'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Услуга'), { target: { value: '7' } })
    fireEvent.click(await screen.findByRole('button', { name: '10:00' }))
    const before = mocked.getAvailability.mock.calls.length

    fireEvent.click(screen.getByRole('button', { name: 'Записать' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Мастер уже занят в это время')
    await waitFor(() => expect(mocked.getAvailability.mock.calls.length).toBeGreaterThan(before))
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('forgets the chosen slot when the date changes', async () => {
    render(<CalendarPage />)
    await openDay()
    fireEvent.change(screen.getByLabelText('Услуга'), { target: { value: '7' } })
    fireEvent.click(await screen.findByRole('button', { name: '10:00' }))

    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2030-03-11' } })

    await waitFor(() => expect(mocked.getAvailability).toHaveBeenLastCalledWith(10, 7, '2030-03-11'))
    const slot = await screen.findByRole('button', { name: '10:00' })
    expect(slot.getAttribute('aria-pressed')).toBe('false')
  })
})
