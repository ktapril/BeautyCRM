import '@testing-library/jest-dom/vitest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import SettingsPage from './SettingsPage'
import * as api from '../services/api'
import { getPreferences, resetPreferences, STORAGE_KEY } from '../preferences'

vi.mock('../services/api')
const mocked = vi.mocked(api)

const settings = {
  id: 1,
  name: 'Angel Face',
  address: 'Москва, Тверская 1',
  phone: '+7 (999) 123-45-67',
  email: 'hello@angelface.ru',
  description: 'Косметологический центр',
  timezone: 'Europe/Moscow',
  slotStepMinutes: 30,
  minBookingLeadMinutes: 0,
  minCancelHours: 24,
  active: true,
  createdAt: '2030-01-01T09:00:00',
  allowedSlotSteps: [5, 10, 15, 20, 30, 60],
}

beforeEach(() => {
  vi.clearAllMocks()
  window.localStorage.clear()
  resetPreferences()
  mocked.getCurrentUser.mockReturnValue({ id: 1, role: 'OWNER', fullName: 'Owner', email: 'o@a.ru', masterId: null })
  mocked.getSalonSettings.mockResolvedValue(settings)
  mocked.updateSalonSettings.mockResolvedValue(settings)
})

afterEach(() => cleanup())

async function openSettings() {
  render(<SettingsPage />)
  await screen.findByLabelText('Название салона *')
}

describe('SettingsPage: salon profile', () => {
  it('loads the real settings and shows the profile preview', async () => {
    await openSettings()
    expect(mocked.getSalonSettings).toHaveBeenCalledTimes(1)
    expect((screen.getByLabelText('Название салона *') as HTMLInputElement).value).toBe('Angel Face')
    expect((screen.getByLabelText('Описание салона') as HTMLTextAreaElement).value).toBe('Косметологический центр')
    expect(screen.getByText('Europe/Moscow')).toBeTruthy()
    expect(screen.getByText('№1')).toBeTruthy()
    // the preview block reflects the description
    expect(screen.getAllByText('Косметологический центр').length).toBeGreaterThan(1)
  })

  it('saves the edited name and description, then re-reads the canonical state', async () => {
    const updated = { ...settings, name: 'Angel Face Studio', description: 'Уход за лицом и аппаратные процедуры' }
    mocked.updateSalonSettings.mockResolvedValue(updated)
    mocked.getSalonSettings
      .mockResolvedValueOnce(settings)
      .mockResolvedValueOnce(updated)

    const onSalonSaved = vi.fn()
    render(<SettingsPage onSalonSaved={onSalonSaved} />)
    await screen.findByLabelText('Название салона *')

    fireEvent.change(screen.getByLabelText('Название салона *'), { target: { value: 'Angel Face Studio' } })
    fireEvent.change(screen.getByLabelText('Описание салона'), { target: { value: 'Уход за лицом и аппаратные процедуры' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }))

    await waitFor(() => expect(mocked.updateSalonSettings).toHaveBeenCalledTimes(1))
    expect(mocked.updateSalonSettings).toHaveBeenCalledWith({
      name: 'Angel Face Studio',
      address: 'Москва, Тверская 1',
      phone: '+7 (999) 123-45-67',
      email: 'hello@angelface.ru',
      description: 'Уход за лицом и аппаратные процедуры',
      slotStepMinutes: 30,
      minBookingLeadMinutes: 0,
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Настройки сохранены')
    await waitFor(() => expect(mocked.getSalonSettings).toHaveBeenCalledTimes(2))
    expect(onSalonSaved).toHaveBeenCalledWith(updated)
    expect(screen.queryByRole('button', { name: 'Отменить изменения' })).toBeNull()
  })

  it('refuses an empty name and a bad email without calling the API', async () => {
    await openSettings()
    fireEvent.change(screen.getByLabelText('Название салона *'), { target: { value: '   ' } })
    fireEvent.change(screen.getByLabelText('Email салона'), { target: { value: 'not-an-email' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }))
    const alerts = await screen.findAllByRole('alert')
    expect(alerts.some((node) => node.textContent === 'Укажите название салона')).toBe(true)
    expect(alerts.some((node) => node.textContent === 'Проверьте формат email')).toBe(true)
    expect(mocked.updateSalonSettings).not.toHaveBeenCalled()
  })

  it('restores the loaded values when the changes are cancelled', async () => {
    await openSettings()
    fireEvent.change(screen.getByLabelText('Название салона *'), { target: { value: 'Черновик' } })
    fireEvent.click(screen.getByRole('button', { name: 'Отменить изменения' }))
    expect((screen.getByLabelText('Название салона *') as HTMLInputElement).value).toBe('Angel Face')
    expect(screen.getByRole('button', { name: 'Сохранить настройки' })).toBeDisabled()
    expect(mocked.updateSalonSettings).not.toHaveBeenCalled()
  })

  it('shows the backend message when saving is rejected', async () => {
    mocked.updateSalonSettings.mockRejectedValue(new Error('Шаг сетки записи может быть только: 5, 10, 15, 20, 30 или 60 минут'))
    await openSettings()
    fireEvent.change(screen.getByLabelText('Адрес'), { target: { value: 'Новый адрес' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Шаг сетки записи может быть только')
    expect(screen.queryByRole('status')).toBeNull()
    // the draft survives so the owner can fix it
    expect((screen.getByLabelText('Адрес') as HTMLInputElement).value).toBe('Новый адрес')
  })
})

describe('SettingsPage: booking rules', () => {
  it('offers only the allowed grid steps and saves the chosen lead', async () => {
    mocked.updateSalonSettings.mockResolvedValue({ ...settings, slotStepMinutes: 15, minBookingLeadMinutes: 120 })
    await openSettings()
    fireEvent.click(screen.getByRole('tab', { name: /Правила записи/ }))

    const step = screen.getByLabelText('Шаг сетки записи') as HTMLSelectElement
    expect(Array.from(step.options).map((option) => option.value)).toEqual(['5', '10', '15', '20', '30', '60'])
    fireEvent.change(step, { target: { value: '15' } })
    fireEvent.click(screen.getByRole('button', { name: '2 ч' }))

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }))
    await waitFor(() => expect(mocked.updateSalonSettings).toHaveBeenCalledWith(
      expect.objectContaining({ slotStepMinutes: 15, minBookingLeadMinutes: 120 })
    ))
  })

  it('rejects a lead outside 0..1440 without calling the API', async () => {
    await openSettings()
    fireEvent.click(screen.getByRole('tab', { name: /Правила записи/ }))
    fireEvent.change(screen.getByLabelText('Минимальное время до записи, мин'), { target: { value: '2000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить настройки' }))
    const alerts = await screen.findAllByRole('alert')
    expect(alerts.some((node) => node.textContent === 'Целое число минут от 0 до 1440')).toBe(true)
    expect(mocked.updateSalonSettings).not.toHaveBeenCalled()
  })
})

describe('SettingsPage: interface preferences', () => {
  it('applies and persists the theme and the time format immediately', async () => {
    await openSettings()
    fireEvent.click(screen.getByRole('tab', { name: /Интерфейс/ }))

    fireEvent.click(screen.getByRole('button', { name: 'Тёмная' }))
    expect(getPreferences().theme).toBe('dark')
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('"theme":"dark"')

    fireEvent.click(screen.getByRole('button', { name: '12 часов (AM/PM)' }))
    expect(getPreferences().timeFormat).toBe('12h')
    expect(screen.getByText('2:05 PM')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Вернуть значения по умолчанию' }))
    expect(getPreferences().timeFormat).toBe('24h')
    expect(screen.getByText('14:05')).toBeTruthy()
    // interface changes never touch the salon API
    expect(mocked.updateSalonSettings).not.toHaveBeenCalled()
  })
})

describe('SettingsPage: access and loading', () => {
  it('lets an administrator read the settings but not change them', async () => {
    mocked.getCurrentUser.mockReturnValue({ id: 2, role: 'ADMIN', fullName: 'Admin', email: 'a@a.ru', masterId: null })
    await openSettings()
    expect(screen.getByLabelText('Название салона *')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Сохранить настройки' })).toBeNull()
    expect(screen.getByText(/может менять только владелец/)).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: /Интерфейс/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Тёмная' }))
    expect(getPreferences().theme).toBe('dark')
  })

  it('reports a load error and retries on demand', async () => {
    mocked.getSalonSettings
      .mockRejectedValueOnce(new Error('Нет связи с сервером'))
      .mockResolvedValueOnce(settings)
    render(<SettingsPage />)
    expect((await screen.findByRole('alert')).textContent).toContain('Нет связи с сервером')
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByLabelText('Название салона *')).toBeTruthy()
    expect(mocked.getSalonSettings).toHaveBeenCalledTimes(2)
  })
})