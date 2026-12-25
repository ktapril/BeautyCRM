import { useEffect, useState } from 'react'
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
 * Загружает профиль и записи только для роли CLIENT.
 * Не обращается к административным API (getClients, getMasters, getAppointments).
 *
 * onAvatarChange — опциональный колбэк, вызывается после загрузки или удаления
 * фотографии, чтобы обновить аватар в шапке без повторного входа.
 */
export function useClientCabinet(
  currentUser: CrmUser | null | undefined,
  onAvatarChange?: (url: string | null) => void
) {
  const [profile, setProfile] = useState<ClientProfile | null>(null)
  const [appointments, setAppointments] = useState<ClientAppointment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Загрузка профиля и записей
  useEffect(() => {
    if (currentUser?.role !== 'CLIENT') {
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')

    Promise.all([getMyClientProfile(), getMyClientAppointments()])
      .then(([loadedProfile, loadedAppointments]) => {
        setProfile(loadedProfile)
        setAppointments(loadedAppointments)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить данные')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [currentUser])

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