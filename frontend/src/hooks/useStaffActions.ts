import { useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { createStaff, setStaffEnabled, updateStaff } from '../services/api'
import type { Staff, StaffRequest } from '../services/api'
import { formatRussianPhone } from '../utils/phone'

interface Params {
  setStaff: Dispatch<SetStateAction<Staff[]>>
  setStaffError: Dispatch<SetStateAction<string>>
}

/**
 * Staff accounts: create, edit, enable / disable and the staff form modal.
 * Moved verbatim from App.tsx, including every validation message and its order.
 */
export function useStaffActions({ setStaff, setStaffError }: Params) {
  const [showStaffModal, setShowStaffModal] = useState(false)
  const [editingStaffId, setEditingStaffId] = useState<number | null>(null)
  const [staffForm, setStaffForm] = useState<StaffRequest>({
    fullName: '',
    email: '',
    phone: '+7',
    password: '',
    role: 'MASTER',
    masterId: null,
  })

  function openCreateStaff() {
    setStaffForm({
      fullName: '',
      email: '',
      phone: '+7',
      password: '',
      role: 'MASTER',
      masterId: null,
    })
    setEditingStaffId(null)
    setStaffError('')
    setShowStaffModal(true)
  }

  const handleEditStaff = (member: Staff) => {
    setEditingStaffId(member.id)
    setStaffForm({
      fullName: member.fullName,
      email: member.email,
      phone: formatRussianPhone(member.phone || '+7'),
      password: '',
      role: member.role,
      masterId: member.masterId,
    })
    setStaffError('')
    setShowStaffModal(true)
  }

  const handleSaveStaff = async () => {
    const isMaster = staffForm.role === 'MASTER'
    const fullName = (staffForm.fullName || '').trim()
    const email = (staffForm.email || '').trim()
    const phone = (staffForm.phone || '').trim()
    const password = staffForm.password || ''
    if (isMaster && staffForm.masterId === null) {
      setStaffError('Выберите карточку мастера')
      return
    }
    if (!isMaster) {
      if (!fullName || !email || !phone) {
        setStaffError('Заполните ФИО, email и телефон')
        return
      }
      if (fullName.length > 100) {
        setStaffError('ФИО не должно превышать 100 символов')
        return
      }
      const emailParts = email.split('@')
      const emailValid =
        email.length <= 150 &&
        emailParts.length === 2 &&
        emailParts[0].length > 0 &&
        emailParts[0].length <= 64 &&
        emailParts[1].length > 0 &&
        !email.includes('..') &&
        /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/.test(emailParts[0]) &&
        emailParts[1].split('.').every((label) =>
          label.length > 0 &&
          label.length <= 63 &&
          /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)
        ) &&
        /\.[A-Za-z]{2,}$/.test(emailParts[1])
      if (!emailValid) {
        setStaffError('Введите корректный email, например name@example.com')
        return
      }
      const phoneDigits = phone.replace(/\D/g, '')
      if (phoneDigits.length !== 11 || !phoneDigits.startsWith('7')) {
        setStaffError('Введите полный номер телефона в формате +7 (999) 123-45-67')
        return
      }
    }
    if (editingStaffId === null && password.length < 12) {
      setStaffError('Пароль должен содержать не менее 12 символов')
      return
    }
    if (password && password.length < 12) {
      setStaffError('Пароль должен содержать не менее 12 символов')
      return
    }
    const data: StaffRequest = {
      role: staffForm.role,
      masterId: isMaster ? staffForm.masterId : null,
    }
    if (!isMaster) {
      data.fullName = fullName
      data.email = email
      data.phone = phone
    }
    if (password) {
      data.password = password
    }
    setStaffError('')
    try {
      if (editingStaffId !== null) {
        const updated = await updateStaff(editingStaffId, data)
        setStaff((prev) =>
          prev.map((member) => member.id === updated.id ? updated : member)
        )
      } else {
        const created = await createStaff(data)
        setStaff((prev) => [...prev, created])
      }
      setStaffForm({
        fullName: '',
        email: '',
        phone: '+7',
        password: '',
        role: 'MASTER',
        masterId: null,
      })
      setEditingStaffId(null)
      setShowStaffModal(false)
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : 'Не удалось сохранить сотрудника'
      )
    }
  }

  const handleToggleStaffEnabled = async (id: number, enabled: boolean) => {
    setStaffError('')
    try {
      const updated = await setStaffEnabled(id, !enabled)
      setStaff((prev) =>
        prev.map((member) => member.id === updated.id ? updated : member)
      )
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : 'Не удалось изменить доступ'
      )
    }
  }

  return {
    showStaffModal,
    setShowStaffModal,
    editingStaffId,
    staffForm,
    setStaffForm,
    openCreateStaff,
    handleEditStaff,
    handleSaveStaff,
    handleToggleStaffEnabled,
  }
}