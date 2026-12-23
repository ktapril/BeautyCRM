import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  vi.clearAllMocks()
  mocked.getMasters.mockResolvedValue([{ id: 10, fullName: 'Anna', deleted: false }])
  mocked.getClients.mockResolvedValue([
    { id: 1, fullName: 'Maria', phone: '+7 900', deleted: false },
    { id: 2, fullName: 'Olga', phone: '+7 901', deleted: false },
    { id: 3, fullName: 'Removed', deleted: true },
  ])
  mocked.searchClients.mockResolvedValue([
    { id: 1, fullName: 'Maria', phone: '+7 900' },
    { id: 2, fullName: 'Olga', phone: '+7 901' },
  ])
  mocked.getMasterSchedule.mockResolvedValue(schedule)
  mocked.getMasterServices.mockResolvedValue(offered)
  mocked.getAppointments.mockResolvedValue([
    { id: 100, clientId: 1, masterId: 10, serviceId: 7, serviceName: 'Facial',
      startTime: `${MONDAY}T11:00:00`, endTime: `${MONDAY}T12:00:00`, status: 'SCHEDULED',
      notes: 'first visit', price: 3500 },
    { id: 101, clientId: 1, masterId: 10, serviceId: 7, serviceName: 'Other day',
      startTime: '2030-03-05T11:00:00', endTime: '2030-03-05T12:00:00', status: 'SCHEDULED',
      notes: null, price: 3500 },
    { id: 102, clientId: 1, masterId: 99, serviceId: 7, serviceName: 'Other master',
      startTime: `${MONDAY}T11:00:00`, endTime: `${MONDAY}T12:00:00`, status: 'SCHEDULED',
      notes: null, price: 3500 },
  ])
  mocked.getAvailability.mockResolvedValue(availability)
  mocked.createAppointment.mockResolvedValue({})
  mocked.updateAppointment.mockResolvedValue({})
})

afterEach(() => cleanup())

async function openDay() {
  await screen.findByRole('option', { name: 'Anna' })
  fireEvent.change(screen.getByLabelText('Дата'), { target: { value: MONDAY } })
  fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
  await screen.findByText(/Рабочее время: 10:00–14:00/)
}

function dialog() {
  return within(screen.getByRole('dialog'))
}

/** The name is shown twice (client card + summary); assert the card itself. */
const CLIENT_NAME = '.af-client-name'

describe('CalendarPage: day view', () => {
  it('shows working time, time off and only that master’s appointments of that day', async () => {
    render(<CalendarPage />)
    await openDay()
    expect(screen.getByText(/Перерыв: 12:00–13:00/)).toBeTruthy()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10, MONDAY)
    expect(screen.getByText('11:00–12:00')).toBeTruthy()
    expect(screen.getByText('Maria')).toBeTruthy()
    expect(screen.queryByText('Other day')).toBeNull()
    expect(screen.queryByText('Other master')).toBeNull()
  })

  it('says so when the master does not work that weekday', async () => {
    render(<CalendarPage />)
    await screen.findByRole('option', { name: 'Anna' })
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2030-03-05' } })
    fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
    expect(await screen.findByText('Мастер в этот день не работает')).toBeTruthy()
  })
})

describe('CalendarPage: creating through the shared modal', () => {
  it('creates an appointment for the chosen client and slot', async () => {
    render(<CalendarPage />)
    await openDay()
    fireEvent.click(screen.getByRole('button', { name: 'Записать клиента' }))
    const d = dialog()
    expect(d.getByText('Новая запись')).toBeTruthy()

    fireEvent.focus(d.getByLabelText('Поиск по имени или телефону'))
    fireEvent.click(await d.findByRole('option', { name: /Maria/ }))
    expect(d.getByText('Заменить клиента')).toBeTruthy()

    fireEvent.change(d.getByLabelText('Услуга'), { target: { value: '7' } })
    await waitFor(() => expect(mocked.getAvailability).toHaveBeenCalledWith(10, 7, MONDAY))
    expect(d.queryByRole('option', { name: /Archived/ })).toBeNull()

    const slotButton = await d.findByRole('button', { name: '10:30' })
    fireEvent.click(slotButton)
    expect(slotButton.getAttribute('aria-pressed')).toBe('true')
    expect(d.getByRole('button', { name: '11:30' })).toBeDisabled()

    fireEvent.click(d.getByRole('button', { name: 'Создать запись' }))
    await waitFor(() => expect(mocked.createAppointment).toHaveBeenCalledTimes(1))
    expect(mocked.createAppointment).toHaveBeenCalledWith({
      clientId: 1, masterId: 10, serviceId: 7, startTime: `${MONDAY}T10:30:00`, notes: undefined,
    })
    expect(mocked.updateAppointment).not.toHaveBeenCalled()
    expect(await d.findByText('Запись создана')).toBeTruthy()
    fireEvent.click(d.getByRole('button', { name: 'Готово' }))
    expect((await screen.findByRole('status')).textContent).toContain('Запись создана')
  })

  it('asks for a client before calling the API', async () => {
    render(<CalendarPage />)
    await openDay()
    fireEvent.click(screen.getByRole('button', { name: 'Записать клиента' }))
    fireEvent.click(dialog().getByRole('button', { name: 'Создать запись' }))
    expect((await dialog().findByRole('alert')).textContent).toBe('Выберите клиента')
    expect(mocked.createAppointment).not.toHaveBeenCalled()
  })
})

describe('CalendarPage: editing an existing appointment', () => {
  it('opens prefilled, keeps its own time selectable and updates instead of creating', async () => {
    render(<CalendarPage />)
    await openDay()
    fireEvent.click(screen.getByLabelText('Изменить запись 11:00'))
    const d = dialog()
    expect(d.getByText('Редактирование записи')).toBeTruthy()
    expect(d.getByText('Запись №100')).toBeTruthy()
    expect(d.getByText('Maria', { selector: CLIENT_NAME })).toBeTruthy()
    expect((d.getByLabelText('Услуга') as HTMLSelectElement).value).toBe('7')

    // the appointment's own 11:00 is busy for others but must stay selectable here
    const ownSlot = await d.findByRole('button', { name: /11:00/ })
    await waitFor(() => expect(ownSlot.getAttribute('aria-pressed')).toBe('true'))
    expect(ownSlot).not.toBeDisabled()

    fireEvent.click(d.getByRole('button', { name: 'Сохранить изменения' }))
    await waitFor(() => expect(mocked.updateAppointment).toHaveBeenCalledTimes(1))
    expect(mocked.updateAppointment).toHaveBeenCalledWith(100, {
      clientId: 1, masterId: 10, serviceId: 7, startTime: `${MONDAY}T11:00:00`, notes: 'first visit',
    })
    expect(mocked.createAppointment).not.toHaveBeenCalled()
    expect(await d.findByText('Запись обновлена')).toBeTruthy()
  })

  it('replaces the client and can cancel the replacement', async () => {
    render(<CalendarPage />)
    await openDay()
    fireEvent.click(screen.getByLabelText('Изменить запись 11:00'))
    const d = dialog()

    fireEvent.click(d.getByRole('button', { name: 'Заменить клиента' }))
    fireEvent.click(await d.findByRole('button', { name: 'Оставить текущего клиента' }))
    expect(d.getByText('Maria', { selector: CLIENT_NAME })).toBeTruthy()

    fireEvent.click(d.getByRole('button', { name: 'Заменить клиента' }))
    fireEvent.change(d.getByLabelText('Поиск по имени или телефону'), { target: { value: 'Olga' } })
    fireEvent.click(await d.findByRole('option', { name: /Olga/ }))
    expect(d.queryByText('Maria', { selector: CLIENT_NAME })).toBeNull()
    expect(d.getByText('Olga', { selector: CLIENT_NAME })).toBeTruthy()

    fireEvent.click(d.getByRole('button', { name: 'Сохранить изменения' }))
    await waitFor(() => expect(mocked.updateAppointment).toHaveBeenCalledWith(100, {
      clientId: 2, masterId: 10, serviceId: 7, startTime: `${MONDAY}T11:00:00`, notes: 'first visit',
    }))
  })

  it('shows the backend message and reloads slots on a 409', async () => {
    mocked.updateAppointment.mockRejectedValue(new Error('Мастер уже занят в это время'))
    render(<CalendarPage />)
    await openDay()
    fireEvent.click(screen.getByLabelText('Изменить запись 11:00'))
    const d = dialog()
    await d.findByRole('button', { name: /11:00/ })
    const before = mocked.getAvailability.mock.calls.length
    fireEvent.click(d.getByRole('button', { name: 'Сохранить изменения' }))
    expect((await d.findByRole('alert')).textContent).toBe('Мастер уже занят в это время')
    await waitFor(() => expect(mocked.getAvailability.mock.calls.length).toBeGreaterThan(before))
    expect(d.queryByText('Запись обновлена')).toBeNull()
  })
})