import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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
  timeOff: [
    { id: 5, startAt: '2030-03-05T00:00:00', endAt: '2030-03-06T00:00:00', type: 'DAY_OFF' as const, reason: 'family' },
  ],
}

const offered = [
  {
    serviceId: 7, name: 'Facial', description: null, active: true, price: 3500, durationMinutes: 60,
    customPrice: null, customDurationMinutes: null, effectivePrice: 3500, effectiveDurationMinutes: 60,
  },
]

beforeEach(() => {
  vi.clearAllMocks()
  mocked.getMasters.mockResolvedValue([
    { id: 10, fullName: 'Anna', deleted: false },
    { id: 11, fullName: 'Gone', deleted: true },
  ])
  mocked.getMasterSchedule.mockResolvedValue(schedule)
  mocked.getMasterServices.mockResolvedValue(offered)
  mocked.addWorkingHours.mockResolvedValue({ id: 9, weekday: 2, startTime: '09:00', endTime: '18:00' })
  mocked.updateWorkingHours.mockResolvedValue({ id: 1, weekday: 1, startTime: '10:00', endTime: '13:00' })
  mocked.deleteWorkingHours.mockResolvedValue(undefined)
  mocked.addTimeOff.mockResolvedValue(schedule.timeOff[0])
  mocked.updateTimeOff.mockResolvedValue(schedule.timeOff[0])
  mocked.deleteTimeOff.mockResolvedValue(undefined)
})

afterEach(() => cleanup())

async function chooseMaster() {
  await screen.findByRole('option', { name: 'Anna' })
  fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
  await screen.findByText('Рабочий график')
  await screen.findByRole('switch', { name: 'Понедельник' })
}

/** The row of one weekday, so a per-day error can be checked separately. */
function dayRow(name: string): HTMLElement {
  const row = screen.getByRole('switch', { name }).closest('.se-row')
  if (!row) throw new Error(`Строка дня «${name}» не найдена`)
  return row as HTMLElement
}

describe('MasterSchedulePage: week view', () => {
  it('shows the visual week, stats and services of the chosen master', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    expect(screen.queryByRole('option', { name: 'Gone' })).toBeNull()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10)
    expect(screen.getAllByText('09:00–13:00').length).toBeGreaterThan(0)
    expect(screen.getAllByText('14:00–18:00').length).toBeGreaterThan(0)
    expect(screen.getByText('перерыв 13:00–14:00')).toBeTruthy()
    expect(screen.getAllByText('Выходной').length).toBeGreaterThanOrEqual(6)
    expect(screen.getByText('Facial')).toBeTruthy()
    expect(screen.getByText('family')).toBeTruthy()
  })

  it('edits a shift and saves it through updateWorkingHours', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByLabelText('Настроить Понедельник'))
    fireEvent.change(screen.getByLabelText('Понедельник — начало 1'), { target: { value: '10:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() =>
      expect(mocked.updateWorkingHours).toHaveBeenCalledWith(10, 1, {
        weekday: 1, startTime: '10:00', endTime: '13:00',
      })
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Расписание сохранено')
    await waitFor(() => expect(mocked.getMasterSchedule).toHaveBeenCalledTimes(2))
  })

  it('turns a working day into a day off and back, saving deletes and adds', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByRole('switch', { name: 'Понедельник' }))
    expect(screen.getByRole('switch', { name: 'Понедельник' })).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() => expect(mocked.deleteWorkingHours).toHaveBeenCalledWith(10, 1))
    expect(mocked.deleteWorkingHours).toHaveBeenCalledWith(10, 2)

    fireEvent.click(screen.getByRole('switch', { name: 'Вторник' }))
    expect(screen.getByRole('switch', { name: 'Вторник' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() =>
      expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 2, startTime: '09:00', endTime: '18:00' })
    )
  })

  it('refuses an invalid shift without calling the API', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByLabelText('Настроить Понедельник'))
    fireEvent.change(screen.getByLabelText('Понедельник — конец 1'), { target: { value: '08:00' } })
    expect(screen.getByRole('button', { name: 'Сохранить расписание' })).toBeDisabled()
    expect((await screen.findByRole('alert')).textContent).toContain('позже времени начала')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    expect(mocked.updateWorkingHours).not.toHaveBeenCalled()
  })

  it('copies a day to another weekday with a preview before applying', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать расписание' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('Источник'), { target: { value: '1' } })
    fireEvent.click(dialog.getByLabelText(/Вторник/))
    expect(dialog.getByText(/Будет изменено/)).toBeTruthy()
    fireEvent.click(dialog.getByRole('button', { name: /Скопировать в/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() =>
      expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 2, startTime: '09:00', endTime: '13:00' })
    )
    expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 2, startTime: '14:00', endTime: '18:00' })
  })

  it('splits an interval with a break and saves update + add', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByLabelText('Настроить Понедельник'))
    fireEvent.click(screen.getByLabelText('Добавить перерыв в 09:00–13:00'))
    fireEvent.change(screen.getByLabelText('Начало перерыва'), { target: { value: '11:00' } })
    fireEvent.change(screen.getByLabelText('Конец перерыва'), { target: { value: '11:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Применить перерыв' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))
    await waitFor(() =>
      expect(mocked.updateWorkingHours).toHaveBeenCalledWith(10, 1, { weekday: 1, startTime: '09:00', endTime: '11:00' })
    )
    expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 1, startTime: '11:30', endTime: '13:00' })
  })

  it('reports a backend conflict per day and does not claim full success', async () => {
    mocked.updateWorkingHours.mockRejectedValue(
      new Error('Изменение затрагивает предстоящие записи (1), первая: 04.03.2030 16:00. Сначала перенесите или отмените их.')
    )
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByLabelText('Настроить Понедельник'))
    fireEvent.change(screen.getByLabelText('Понедельник — начало 1'), { target: { value: '10:00' } })
    fireEvent.click(screen.getByRole('switch', { name: 'Вторник' }))
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить расписание' }))

    // two alerts by design: the page-level partial-save summary and the failed day's row
    const alerts = await screen.findAllByRole('alert')
    expect(alerts).toHaveLength(2)

    const summary = alerts.find((node) => node.textContent?.includes('Сохранено частично'))
    expect(summary).toBeDefined()
    expect(summary?.textContent).toContain('Вторник')
    expect(summary?.textContent).toContain('Понедельник')

    const mondayAlert = within(dayRow('Понедельник')).getByRole('alert')
    expect(mondayAlert.textContent).toContain('Изменение затрагивает предстоящие записи')
    expect(mondayAlert.textContent).toContain('04.03.2030 16:00')
    expect(mondayAlert).not.toBe(summary)

    // the day without conflicts was still saved
    expect(mocked.addWorkingHours).toHaveBeenCalledWith(10, { weekday: 2, startTime: '09:00', endTime: '18:00' })
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('MasterSchedulePage: time off', () => {
  it('adds a vacation period and reloads the schedule', async () => {
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.change(screen.getByLabelText('Тип'), { target: { value: 'VACATION' } })
    fireEvent.change(screen.getByLabelText('Начало'), { target: { value: '2030-07-01T00:00' } })
    fireEvent.change(screen.getByLabelText('Окончание'), { target: { value: '2030-07-15T00:00' } })
    fireEvent.change(screen.getByLabelText('Причина (необязательно)'), { target: { value: 'summer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Добавить отсутствие' }))
    await waitFor(() =>
      expect(mocked.addTimeOff).toHaveBeenCalledWith(10, {
        startAt: '2030-07-01T00:00:00', endAt: '2030-07-15T00:00:00', type: 'VACATION', reason: 'summer',
      })
    )
    await waitFor(() => expect(mocked.getMasterSchedule).toHaveBeenCalledTimes(2))
  })

  it('edits and deletes an absence with confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<MasterSchedulePage />)
    await chooseMaster()
    fireEvent.click(screen.getByLabelText('Изменить отсутствие 05.03.2030, 00:00'))
    fireEvent.change(screen.getByLabelText('Дата выходного'), { target: { value: '2030-03-06' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить отсутствие' }))
    await waitFor(() =>
      expect(mocked.updateTimeOff).toHaveBeenCalledWith(10, 5, {
        startAt: '2030-03-06T00:00:00', endAt: '2030-03-07T00:00:00', type: 'DAY_OFF', reason: 'family',
      })
    )
    fireEvent.click(screen.getByLabelText('Удалить отсутствие 05.03.2030, 00:00'))
    await waitFor(() => expect(mocked.deleteTimeOff).toHaveBeenCalledWith(10, 5))
    confirm.mockRestore()
  })
})

describe('MasterSchedulePage: master cabinet (read only)', () => {
  it('shows the own schedule and services without editing controls', async () => {
    render(<MasterSchedulePage masterId={10} readOnly />)
    expect(await screen.findByText('Мой график и услуги')).toBeTruthy()
    expect(mocked.getMasterSchedule).toHaveBeenCalledWith(10)
    expect(mocked.getMasters).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Сохранить расписание' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Скопировать расписание' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Добавить отсутствие' })).toBeNull()
    expect(screen.getByRole('switch', { name: 'Понедельник' })).toBeDisabled()
    expect(screen.getByText('Facial')).toBeTruthy()
  })

  it('reports a load error instead of crashing', async () => {
    mocked.getMasterSchedule.mockRejectedValue(new Error('Нет доступа к данным этого мастера'))
    render(<MasterSchedulePage masterId={10} readOnly />)
    expect((await screen.findByRole('alert')).textContent).toBe('Нет доступа к данным этого мастера')
  })
})