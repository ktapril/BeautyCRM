import { useEffect, useState, useRef } from 'react'
import {
  getMyClientProfile,
  getMyClientAppointments,
  createMyClientAppointment,
  updateMyClientAppointment,
  cancelMyClientAppointment,
  updateMyClientProfile,
  uploadMyClientPhoto,
  deleteMyClientPhoto,
} from '../services/api'
import type {
  ClientProfile,
  ClientAppointment,
  ClientAppointmentCreateRequest,
  ClientAppointmentUpdateRequest,
  ClientProfileUpdateRequest,
} from '../types/models'
import type { CrmUser } from './useCrmData'

/**
 * Состояние и операции клиентского кабинета.
 *
 * Зависимость useEffect стабилизирована через currentUser?.email,
 * чтобы избежать повторных запросов при каждом рендере App
 * (currentUser — новый объект при каждом парсинге sessionStorage).
 */
export function useClientCabinet(
  currentUser: CrmUser | null | undefined,
  onAvatarChange?: (url: string | null) => void
) {
  const [profile, setProfile] = useState<ClientProfile | null>(null)
  const [appointments, setAppointments] = useState<ClientAppointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Стабильный ключ пользователя: email не меняется в рамках сессии.
  // Это предотвращает повторные запросы при каждом рендере App.
  const userKey = currentUser?.role === 'CLIENT' ? (currentUser as { email?: string }).email : null

  // Ref для отслеживания, загружены ли уже данные для текущего пользователя
  const loadedUserKey = useRef<string | null>(null)

  useEffect(() => {
    // Если роль не CLIENT — сразу выходим
    if (!userKey) {
      setLoading(false)
      return
    }

    // Если данные для этого пользователя уже загружены — не делаем повторный запрос
    if (loadedUserKey.current === userKey) {
      return
    }

    let active = true
    setLoading(true)
    setError('')

    Promise.all([getMyClientProfile(), getMyClientAppointments()])
      .then(([loadedProfile, loadedAppointments]) => {
        if (active) {
          setProfile(loadedProfile)
          setAppointments(loadedAppointments)
          loadedUserKey.current = userKey
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить данные')
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => { active = false }
  }, [userKey])

  // Создание записи
  const handleCreateAppointment = async (
    data: ClientAppointmentCreateRequest
  ): Promise<void> => {
    const newAppointment = await createMyClientAppointment(data)
    setAppointments((prev) => [...prev, newAppointment])
  }

  // Перенос записи
  const handleUpdateAppointment = async (
    id: number,
    data: ClientAppointmentUpdateRequest
  ): Promise<void> => {
    const updatedAppointment = await updateMyClientAppointment(id, data)
    setAppointments((prev) =>
      prev.map((a) => (a.id === id ? updatedAppointment : a))
    )
  }

  // Отмена записи
  const handleCancelAppointment = async (id: number): Promise<void> => {
    await cancelMyClientAppointment(id)
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: 'CANCELED' } : a
      )
    )
  }

  // Обновление профиля
  const handleUpdateProfile = async (
    data: ClientProfileUpdateRequest
  ): Promise<void> => {
    const updatedProfile = await updateMyClientProfile(data)
    setProfile(updatedProfile)
  }

  // Загрузка фото + обновление аватара в шапке
  const handleUploadPhoto = async (file: File): Promise<void> => {
    const updatedProfile = await uploadMyClientPhoto(file)
    setProfile(updatedProfile)
    onAvatarChange?.(updatedProfile.photoUrl)
  }

  // Удаление фото + обновление аватара в шапке
  const handleDeletePhoto = async (): Promise<void> => {
    const updatedProfile = await deleteMyClientPhoto()
    setProfile(updatedProfile)
    onAvatarChange?.(null)
  }

  return {
    profile,
    appointments,
    loading,
    error,
    handleCreateAppointment,
    handleUpdateAppointment,
    handleCancelAppointment,
    handleUpdateProfile,
    handleUploadPhoto,
    handleDeletePhoto,
  }
}