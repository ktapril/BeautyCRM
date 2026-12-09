import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import MasterSchedulePage from './MasterSchedulePage'
import * as api from '../services/api'

vi.mock('../services/api')
const mocked = vi.mocked(api)

const schedule = {
  masterId: 10,
  workingHours: [
    { id: 1, weekday: 1, startTime: '09:00', endTime: '13:00' },
    { id: 2, weekday: 1, startTime: '14:00', endTime: '18:00' },
  ],
  timeOff: [{ id: 5, startAt: '2030-03-05T00:00:00', endAt: '2030-03-06T00:00:00', type: 'DAY_OFF' as const, reason: 'family' }],
}
const offered = [{
  serviceId: 7, name: 'Facial', description: null, active: true, price: 3500, durationMinutes: 60,
  customPrice: null, customDurationMinutes: null, effectivePrice: 3500, effectiveDurationMinutes: 60,
}]

beforeEach(() => {
  mocked.getMasters.mockResolvedValue([{ id: 10, fullName: 'Anna', deleted: false }, { id: 11, fullName: 'Gone', deleted: true }])
  mocked.getMasterSchedule.mockResolvedValue(schedule)
  mocked.getMasterServices.mockResolvedValue(offered)
})
afterEach(() => cleanup())

async function chooseMaster() {
  await screen.findByRole('option', { name: 'Anna' })
  fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
  await screen.findByText('Рабочие часы')
}

describe('MasterSchedulePage (staff)', () => {
  it('offers only existing masters and shows the week, time off and services of the chosen one', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()

    expect(screen.queryByRole('option', { name: 'Gone' })).toBeNull()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10)
    // the Monday row shows both intervals (a break is simply a gap between them)
    expect(screen.getAllByText(/09:00–13:00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/14:00–18:00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Выходной').length).toBeGreaterThanOrEqual(6)   // the other weekdays
    expect(screen.getByText('family')).toBeTruthy()
    expect(screen.getByText('Facial')).toBeTruthy()
  })

  it('adds a working interval and reloads the schedule', async () => {
    mocked.addWorkingHours.mockResolvedValue({ id: 9, weekday: 2, startTime: '10:00', endTime: '14:00' })
    render(<MasterSchedulePage />)
    await chooseMaster()

    fireEvent.change(screen.getByLabelText('День недели'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('С'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('До'), { target: { value: '14:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Добавить интервал' }))

    await waitFor(() => expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 2, startTime: '10:00', endTime: '14:00' }))
    await waitFor(() => expect(mocked.getMasterSchedule).toHaveBeenCalledTimes(2))
  })

  it('refuses an interval that ends before it starts without calling the API', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()

    fireEvent.change(screen.getByLabelText('С'), { target: { value: '15:00' } })
    fireEvent.change(screen.getByLabelText('До'), { target: { value: '12:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Добавить интервал' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Время окончания должно быть позже времени начала')
    expect(mocked.addWorkingHours).not.toHaveBeenCalled()
  })

  it('shows the backend explanation when the change would strand an appointment (409)', async () => {
    mocked.deleteWorkingHours.mockRejectedValue(
      new Error('Изменение затрагивает предстоящие записи (1), первая: 04.03.2030 16:00. Сначала перенесите или отмените их.'))
    render(<MasterSchedulePage />)
    await chooseMaster()

    fireEvent.click(screen.getByLabelText('Удалить Понедельник 14:00–18:00'))

    expect((await screen.findByRole('alert')).textContent).toContain('затрагивает предстоящие записи')
  })

  it('edits an interval in place', async () => {
    mocked.updateWorkingHours.mockResolvedValue({ id: 1, weekday: 1, startTime: '09:00', endTime: '12:00' })
    render(<MasterSchedulePage />)
    await chooseMaster()

    fireEvent.click(screen.getByLabelText('Изменить Понедельник 09:00–13:00'))
    expect((screen.getByLabelText('До') as HTMLInputElement).value).toBe('13:00')
    fireEvent.change(screen.getByLabelText('До'), { target: { value: '12:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить интервал' }))

    await waitFor(() => expect(mocked.updateWorkingHours).toHaveBeenCalledWith(10, 1, { weekday: 1, startTime: '09:00', endTime: '12:00' }))
  })

  it('adds and deletes a time-off period', async () => {
    mocked.addTimeOff.mockResolvedValue(schedule.timeOff[0])
    mocked.deleteTimeOff.mockResolvedValue(undefined)
    render(<MasterSchedulePage />)
    await chooseMaster()

    fireEvent.click(screen.getByRole('button', { name: 'Добавить период' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Укажите начало и окончание нерабочего периода')

    fireEvent.change(screen.getByLabelText('Тип'), { target: { value: 'VACATION' } })
    fireEvent.change(screen.getByLabelText('Начало'), { target: { value: '2030-07-01T00:00' } })
    fireEvent.change(screen.getByLabelText('Окончание'), { target: { value: '2030-07-15T00:00' } })
    fireEvent.change(screen.getByLabelText('Причина (необязательно)'), { target: { value: 'summer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Добавить период' }))

    await waitFor(() => expect(mocked.addTimeOff).toHaveBeenCalledWith(10, {
      startAt: '2030-07-01T00:00:00', endAt: '2030-07-15T00:00:00', type: 'VACATION', reason: 'summer',
    }))

    fireEvent.click(screen.getByLabelText('Удалить период 05.03.2030, 00:00'))
    await waitFor(() => expect(mocked.deleteTimeOff).toHaveBeenCalledWith(10, 5))
  })
})

describe('MasterSchedulePage (master cabinet, read only)', () => {
  it('shows the own schedule and services but offers no editing', async () => {
    render(<MasterSchedulePage masterId={10} readOnly />)

    expect(await screen.findByText('Рабочие часы')).toBeTruthy()
    expect(screen.getByText('Мой график и услуги')).toBeTruthy()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10)
    expect(mocked.getMasters).not.toHaveBeenCalled()            // a master does not pick a master
    expect(screen.queryByRole('button', { name: 'Добавить интервал' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Добавить период' })).toBeNull()
    expect(screen.queryByLabelText('Удалить Понедельник 14:00–18:00')).toBeNull()
    expect(screen.getByText('Facial')).toBeTruthy()
  })

  it('reports an error instead of crashing when the schedule cannot be loaded', async () => {
    mocked.getMasterSchedule.mockRejectedValue(new Error('Нет доступа к данным этого мастера'))
    render(<MasterSchedulePage masterId={10} readOnly />)

    expect((await screen.findByRole('alert')).textContent).toBe('Нет доступа к данным этого мастера')
  })
})
