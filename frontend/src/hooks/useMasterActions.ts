import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { Area, Point } from 'react-easy-crop'
import { createMaster, deleteMaster, getStaff, updateMaster, uploadMasterPhoto, deleteMasterPhoto } from '../services/api'
import type { Staff } from '../services/api'
import type { Master } from '../types/models'
import { getCroppedImage } from '../utils/image'
import { validateForm } from '../utils/validation'
import type { FormErrors } from '../utils/validation'

interface Params {
  setMasters: Dispatch<SetStateAction<Master[]>>
  setMasterError: Dispatch<SetStateAction<string>>
  setStaff: Dispatch<SetStateAction<Staff[]>>
}

export function useMasterActions({ setMasters, setMasterError, setStaff }: Params) {
  const [showMasterModal, setShowMasterModal] = useState(false)
  const [editingMasterId, setEditingMasterId] = useState<number | null>(null)
  const [masterForm, setMasterForm] = useState({ fullName: '', specialization: '', phone: '', email: '' })
  const [masterFieldErrors, setMasterFieldErrors] = useState<FormErrors>({})
  
  const [masterCropImage, setMasterCropImage] = useState<string | null>(null)
  const [masterCrop, setMasterCrop] = useState<Point>({ x: 0, y: 0 })
  const [masterZoom, setMasterZoom] = useState(1)
  const [masterCroppedAreaPixels, setMasterCroppedAreaPixels] = useState<Area | null>(null)
  const [masterUploadingPhoto, setMasterUploadingPhoto] = useState(false)

  function openCreateMaster() {
    setMasterForm({ fullName: '', specialization: '', phone: '', email: '' })
    setEditingMasterId(null)
    setMasterError('')
    setShowMasterModal(true)
  }

  const handleEditMaster = (master: Master) => {
    setEditingMasterId(master.id)
    setMasterForm({
      fullName: master.fullName,
      specialization: master.specialization || '',
      phone: master.phone || '',
      email: master.email || '',
    })
    setMasterError('')
    setShowMasterModal(true)
  }

  const handleDeleteMaster = async (id: number) => {
    if (!window.confirm('Удалить мастера?')) return
    try {
      await deleteMaster(id)
      setMasters((prev) => prev.filter((master) => master.id !== id))
    } catch {
      setMasterError('Не удалось удалить мастера')
    }
  }

  const handleSaveMaster = async () => {
    const validationErrors = validateForm(masterForm, false)
    if (masterForm.specialization.trim().length > 100) {
      validationErrors.specialization = 'Не более 100 символов'
    }
    setMasterFieldErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return
    setMasterError('')
    const data = {
      fullName: masterForm.fullName.trim(),
      specialization: masterForm.specialization.trim(),
      phone: masterForm.phone.trim(),
      email: masterForm.email.trim(),
    }
    try {
      if (editingMasterId !== null) {
        const updatedMaster = await updateMaster(editingMasterId, data)
        setMasters((prev) => prev.map((master) =>
          master.id === editingMasterId ? updatedMaster : master
        ))
        const updatedStaff = await getStaff()
        setStaff(updatedStaff)
      } else {
        const newMaster = await createMaster(data)
        setMasters((prev) => [...prev, newMaster])
      }
      setMasterForm({ fullName: '', specialization: '', phone: '', email: '' })
      setMasterFieldErrors({})
      setEditingMasterId(null)
      setShowMasterModal(false)
    } catch {
      setMasterError('Не удалось сохранить мастера')
    }
  }

  function startMasterPhotoCrop(file: File) {
    setMasterCropImage(URL.createObjectURL(file))
    setMasterCrop({ x: 0, y: 0 })
    setMasterZoom(1)
  }

  function cancelMasterPhotoCrop() {
    if (masterCropImage) URL.revokeObjectURL(masterCropImage)
    setMasterCropImage(null)
  }

  const handleSaveMasterPhoto = async (masterId: number) => {
    if (!masterCropImage || !masterCroppedAreaPixels || !masterId) return
    setMasterUploadingPhoto(true)
    try {
      const blob = await getCroppedImage(masterCropImage, masterCroppedAreaPixels)
      const file = new File([blob], 'master-photo.jpg', { type: 'image/jpeg' })
      const updatedMaster = await uploadMasterPhoto(masterId, file)
      setMasters((previous) =>
        previous.map((master) =>
          master.id === updatedMaster.id ? updatedMaster : master
        )
      )
      URL.revokeObjectURL(masterCropImage)
      setMasterCropImage(null)
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Ошибка обработки фотографии')
    } finally {
      setMasterUploadingPhoto(false)
    }
  }

  const handleDeleteMasterPhoto = async (masterId: number) => {
    if (!window.confirm('Удалить фотографию мастера?')) return
    try {
      const updatedMaster = await deleteMasterPhoto(masterId)
      setMasters((previous) =>
        previous.map((master) =>
          master.id === updatedMaster.id ? updatedMaster : master
        )
      )
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Ошибка удаления фотографии')
    }
  }

  return {
    showMasterModal,
    setShowMasterModal,
    editingMasterId,
    masterForm,
    setMasterForm,
    masterFieldErrors,
    openCreateMaster,
    handleEditMaster,
    handleDeleteMaster,
    handleSaveMaster,
    masterCropImage,
    setMasterCropImage,
    masterCrop,
    setMasterCrop,
    masterZoom,
    setMasterZoom,
    masterCroppedAreaPixels,
    setMasterCroppedAreaPixels,
    masterUploadingPhoto,
    startMasterPhotoCrop,
    cancelMasterPhotoCrop,
    handleSaveMasterPhoto,
    handleDeleteMasterPhoto,
  }
}