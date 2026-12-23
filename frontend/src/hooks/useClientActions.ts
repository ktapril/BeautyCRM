import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { Area, Point } from 'react-easy-crop'
import { createClient, deleteClient, updateClient, uploadClientPhoto } from '../services/api'
import type { Client } from '../types/models'
import { getCroppedImage } from '../utils/image'
import { validateForm } from '../utils/validation'
import type { FormErrors } from '../utils/validation'

interface Params {
  clients: Client[]
  setClients: Dispatch<SetStateAction<Client[]>>
}

/**
 * Client CRUD, search, the card / form modals and the photo cropper.
 * Moved verbatim from App.tsx; the list itself lives in useCrmData.
 */
export function useClientActions({ clients, setClients }: Params) {
  const [search, setSearch] = useState('')
  const [showClientModal, setShowClientModal] = useState(false)
  const [editingClientId, setEditingClientId] = useState<number | null>(null)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [clientForm, setClientForm] = useState({ fullName: '', phone: '', email: '', notes: '' })
  const [clientFieldErrors, setClientFieldErrors] = useState<FormErrors>({})
  const [savingClient, setSavingClient] = useState(false)
  const [clientError, setClientError] = useState('')
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [cropImage, setCropImage] = useState<string | null>(null)
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null)

  const filteredClients = clients.filter((client) => {
    const query = search.toLowerCase()
    return (
      client.fullName.toLowerCase().includes(query) ||
      client.phone.toLowerCase().includes(query) ||
      (client.email || '').toLowerCase().includes(query)
    )
  })

  function openCreateClient() {
    setEditingClientId(null)
    setClientForm({ fullName: '', phone: '', email: '', notes: '' })
    setClientFieldErrors({})
    setClientError('')
    setShowClientModal(true)
  }

  function startEditClient(client: Client) {
    setEditingClientId(client.id)
    setClientForm({
      fullName: client.fullName,
      phone: client.phone,
      email: client.email || '',
      notes: client.notes || '',
    })
    setClientError('')
    setShowClientModal(true)
  }

  function startEditClientFromCard(client: Client) {
    setEditingClientId(client.id)
    setClientForm({
      fullName: client.fullName,
      phone: client.phone,
      email: client.email || '',
      notes: client.notes || '',
    })
    setSelectedClient(null)
    setClientError('')
    setShowClientModal(true)
  }

  const handleSaveClient = async () => {
    const validationErrors = validateForm(clientForm, true)
    if (clientForm.notes.trim().length > 1000) {
      validationErrors.notes = 'Не более 1000 символов'
    }
    setClientFieldErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return
    setSavingClient(true)
    setClientError('')
    const data = {
      fullName: clientForm.fullName.trim(),
      phone: clientForm.phone.trim(),
      email: clientForm.email.trim(),
      notes: clientForm.notes.trim(),
    }
    try {
      if (editingClientId !== null) {
        const updatedClient = await updateClient(editingClientId, data)
        setClients((prev) => prev.map((client) =>
          client.id === editingClientId ? updatedClient : client
        ))
      } else {
        const newClient = await createClient(data)
        setClients((prev) => [...prev, newClient])
      }
      setClientForm({ fullName: '', phone: '', email: '', notes: '' })
      setClientFieldErrors({})
      setEditingClientId(null)
      setShowClientModal(false)
    } catch {
      setClientError('Не удалось сохранить клиента. Попробуй ещё раз.')
    } finally {
      setSavingClient(false)
    }
  }

  async function handleDeleteClient(client: Client) {
    if (!window.confirm(`Удалить клиента ${client.fullName}?`)) return
    try {
      await deleteClient(client.id)
      setClients((prev) => prev.filter((item) => item.id !== client.id))
    } catch {
      window.alert('Не удалось удалить клиента')
    }
  }

  function startPhotoCrop(file: File) {
    setCropImage(URL.createObjectURL(file))
    setCrop({ x: 0, y: 0 })
    setZoom(1)
  }

  function cancelPhotoCrop() {
    if (cropImage) URL.revokeObjectURL(cropImage)
    setCropImage(null)
  }

  const handleSaveCroppedPhoto = async () => {
    if (!cropImage || !croppedAreaPixels || !selectedClient) return
    setUploadingPhoto(true)
    try {
      const blob = await getCroppedImage(cropImage, croppedAreaPixels)
      const file = new File([blob], 'client-photo.jpg', { type: 'image/jpeg' })
      const updatedClient = await uploadClientPhoto(selectedClient.id, file)
      setClients((previous) =>
        previous.map((client) =>
          client.id === updatedClient.id ? updatedClient : client
        )
      )
      setSelectedClient(updatedClient)
      URL.revokeObjectURL(cropImage)
      setCropImage(null)
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Ошибка обработки фотографии')
    } finally {
      setUploadingPhoto(false)
    }
  }

  return {
    search,
    setSearch,
    filteredClients,
    showClientModal,
    setShowClientModal,
    editingClientId,
    selectedClient,
    setSelectedClient,
    clientForm,
    setClientForm,
    clientFieldErrors,
    savingClient,
    clientError,
    uploadingPhoto,
    cropImage,
    crop,
    setCrop,
    zoom,
    setZoom,
    setCroppedAreaPixels,
    croppedAreaPixels,
    openCreateClient,
    startEditClient,
    startEditClientFromCard,
    handleSaveClient,
    handleDeleteClient,
    startPhotoCrop,
    cancelPhotoCrop,
    handleSaveCroppedPhoto,
  }
}