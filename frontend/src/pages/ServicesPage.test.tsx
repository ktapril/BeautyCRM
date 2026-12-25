import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import ServicesPage from './ServicesPage'
import * as api from '../services/api'

vi.mock('../services/api')
const mocked = vi.mocked(api)

const facial = { id: 1, name: 'Facial', description: 'deep', price: 3500, durationMinutes: 60, active: true }
const peeling = { id: 2, name: 'Peeling', description: null, price: 2000, durationMinutes: 45, active: false }

beforeEach(() => {
  mocked.getServices.mockResolvedValue([facial, peeling])
  mocked.getMasters.mockResolvedValue([
    { id: 10, fullName: 'Anna', deleted: false },
    { id: 11, fullName: 'Olga', deleted: false },
    { id: 12, fullName: 'Gone', deleted: true },
  ])
  mocked.getServiceMasters.mockResolvedValue([])
})
afterEach(() => cleanup())

async function openCreateForm() {
  await screen.findByText('Facial')
  fireEvent.click(screen.getByRole('button', { name: 'Добавить услугу' }))
}

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

describe('ServicesPage: list', () => {
  it('shows every service with its duration and status, archived ones included', async () => {
    render(<ServicesPage />)

    expect(await screen.findByText('Facial')).toBeTruthy()
    expect(screen.getByText('Peeling')).toBeTruthy()
    expect(screen.getByText('60 мин')).toBeTruthy()
    expect(screen.getByText('Активна')).toBeTruthy()
    expect(screen.getByText('Отключена')).toBeTruthy()
    expect(mocked.getServices).toHaveBeenCalledWith(true)
  })

  it('shows the server error when the list cannot be loaded', async () => {
    mocked.getServices.mockRejectedValue(new Error('Нет связи с сервером'))
    render(<ServicesPage />)

    expect((await screen.findByRole('alert')).textContent).toBe('Нет связи с сервером')
  })
})

describe('ServicesPage: create and edit', () => {
  it('sends the entered data and reloads the list', async () => {
    mocked.createService.mockResolvedValue(facial)
    render(<ServicesPage />)
    await openCreateForm()

    fill('Название', '  Massage  ')
    fill('Описание', 'relax')
    fill('Стоимость, ₽', '2500.5')
    fill('Длительность, мин', '90')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(mocked.createService).toHaveBeenCalledTimes(1))
    expect(mocked.createService).toHaveBeenCalledWith({
      name: 'Massage', description: 'relax', price: 2500.5, durationMinutes: 90, active: true,
    })
    await waitFor(() => expect(mocked.getServices).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('Новая услуга')).toBeNull()
  })

  it('validates input in the browser before calling the API', async () => {
    render(<ServicesPage />)
    await openCreateForm()

    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Введите название услуги')

    fill('Название', 'X')
    fill('Стоимость, ₽', '-5')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect((await screen.findByRole('alert')).textContent).toContain('стоимость')

    fill('Стоимость, ₽', '100')
    fill('Длительность, мин', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect((await screen.findByRole('alert')).textContent).toContain('от 1 до 720')

    fill('Длительность, мин', '721')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))
    expect((await screen.findByRole('alert')).textContent).toContain('от 1 до 720')

    expect(mocked.createService).not.toHaveBeenCalled()
  })

  it('keeps the form open and shows the backend message on a conflict', async () => {
    mocked.createService.mockRejectedValue(new Error('Услуга с таким названием уже существует'))
    render(<ServicesPage />)
    await openCreateForm()

    fill('Название', 'Facial')
    fill('Стоимость, ₽', '100')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Услуга с таким названием уже существует')
    expect(screen.getByText('Новая услуга')).toBeTruthy()
  })

  it('edits an existing service with the current values prefilled', async () => {
    mocked.updateService.mockResolvedValue(facial)
    render(<ServicesPage />)
    await screen.findByText('Facial')

    fireEvent.click(screen.getAllByRole('button', { name: 'Изменить' })[0])
    expect((screen.getByLabelText('Название') as HTMLInputElement).value).toBe('Facial')
    expect((screen.getByLabelText('Стоимость, ₽') as HTMLInputElement).value).toBe('3500')

    fill('Стоимость, ₽', '4000')
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить' }))

    await waitFor(() => expect(mocked.updateService).toHaveBeenCalledTimes(1))
    expect(mocked.updateService).toHaveBeenCalledWith(1, {
      name: 'Facial', description: 'deep', price: 4000, durationMinutes: 60, active: true,
    })
  })
})

describe('ServicesPage: disable and delete', () => {
  it('toggles the active flag', async () => {
    mocked.setServiceActive.mockResolvedValue(facial)
    render(<ServicesPage />)
    await screen.findByText('Facial')

    fireEvent.click(screen.getByRole('button', { name: 'Отключить' }))
    await waitFor(() => expect(mocked.setServiceActive).toHaveBeenCalledWith(1, false))

    fireEvent.click(screen.getByRole('button', { name: 'Включить' }))
    await waitFor(() => expect(mocked.setServiceActive).toHaveBeenCalledWith(2, true))
  })

  it('deletes only after confirmation', async () => {
    mocked.deleteService.mockResolvedValue(undefined)
    const confirm = vi.spyOn(window, 'confirm')
    render(<ServicesPage />)
    await screen.findByText('Facial')

    confirm.mockReturnValue(false)
    fireEvent.click(screen.getAllByRole('button', { name: 'Удалить' })[0])
    expect(mocked.deleteService).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    fireEvent.click(screen.getAllByRole('button', { name: 'Удалить' })[0])
    await waitFor(() => expect(mocked.deleteService).toHaveBeenCalledWith(1))
  })

  it('explains that a booked service can only be disabled (409)', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mocked.deleteService.mockRejectedValue(
      new Error('Услуга используется в записях и не может быть удалена. Отключите её (active = false).'))
    render(<ServicesPage />)
    await screen.findByText('Facial')

    fireEvent.click(screen.getAllByRole('button', { name: 'Удалить' })[0])

    expect((await screen.findByRole('alert')).textContent).toContain('Отключите её')
  })
})

describe('ServicesPage: masters of a service', () => {
  it('lists assigned masters and offers only free, not deleted, masters', async () => {
    mocked.getServiceMasters.mockResolvedValue([{
  masterId: 10, fullName: 'Anna', specialization: 'cosmetologist',
  photoUrl: null,
  customPrice: 4000, customDurationMinutes: null, effectivePrice: 4000, effectiveDurationMinutes: 60,
}])
    render(<ServicesPage />)
    await screen.findByText('Facial')

    fireEvent.click(screen.getAllByRole('button', { name: 'Мастера' })[0])

    expect(await screen.findByText('Мастера услуги «Facial»')).toBeTruthy()
    expect(mocked.getServiceMasters).toHaveBeenCalledWith(1)
    const options = Array.from((screen.getByLabelText('Мастер') as HTMLSelectElement).options).map((o) => o.text)
    expect(options).toEqual(['Выберите мастера', 'Olga'])   // Anna is assigned, "Gone" is deleted
    expect(screen.getByText(/личная/)).toBeTruthy()
  })

  it('assigns a master with a personal price and removes an assignment', async () => {
    mocked.addMasterService.mockResolvedValue({} as never)
    mocked.removeMasterService.mockResolvedValue(undefined)
    render(<ServicesPage />)
    await screen.findByText('Facial')
    fireEvent.click(screen.getAllByRole('button', { name: 'Мастера' })[0])
    await screen.findByText('Мастера услуги «Facial»')
    await waitFor(() => expect((screen.getByLabelText('Мастер') as HTMLSelectElement).options.length).toBe(3))

    fireEvent.click(screen.getByRole('button', { name: 'Назначить мастеру' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Выберите мастера')

    mocked.getServiceMasters.mockResolvedValue([{
  masterId: 11, fullName: 'Olga', specialization: '',
  photoUrl: null,
  customPrice: 4000, customDurationMinutes: null,
  effectivePrice: 4000, effectiveDurationMinutes: 60,
}])
    fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '11' } })
    fireEvent.change(screen.getByLabelText('Личная стоимость, ₽ (необязательно)'), { target: { value: '4000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Назначить мастеру' }))

    await waitFor(() => expect(mocked.addMasterService).toHaveBeenCalledTimes(1))
    expect(mocked.addMasterService).toHaveBeenCalledWith(11, {
      serviceId: 1, customPrice: 4000, customDurationMinutes: undefined,
    })

    // after assigning, the list is reloaded from the server and now contains Olga
    fireEvent.click(await screen.findByRole('button', { name: 'Снять' }))
    await waitFor(() => expect(mocked.removeMasterService).toHaveBeenCalledWith(11, 1))
  })

  it('shows the backend message when the master already performs the service', async () => {
    mocked.addMasterService.mockRejectedValue(new Error('Мастер уже оказывает эту услугу'))
    render(<ServicesPage />)
    await screen.findByText('Facial')
    fireEvent.click(screen.getAllByRole('button', { name: 'Мастера' })[0])
    await waitFor(() => expect((screen.getByLabelText('Мастер') as HTMLSelectElement).options.length).toBe(3))

    fireEvent.change(screen.getByLabelText('Мастер'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Назначить мастеру' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Мастер уже оказывает эту услугу')
  })
})
