import { useEffect, useState } from 'react'
import {
  getServices, createService, updateService, setServiceActive, deleteService,
  getServiceMasters, addMasterService, updateMasterService, removeMasterService,
  getMasters,
} from '../services/api'
import type { CatalogService, ServiceMaster } from '../services/api'
import type { MasterLite } from '../types'
import { errorText, money } from './shared'

interface ServiceForm {
  id: number | null
  name: string
  description: string
  price: string
  durationMinutes: string
  active: boolean
}

const emptyForm: ServiceForm = {
  id: null, name: '', description: '', price: '', durationMinutes: '60', active: true,
}

/** Service catalog (OWNER, ADMIN): create, edit, disable, delete, assign to masters. */
export default function ServicesPage() {
  const [services, setServices] = useState<CatalogService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState<ServiceForm | null>(null)
  const [formError, setFormError] = useState('')

  const [selected, setSelected] = useState<CatalogService | null>(null)
  const [serviceMasters, setServiceMasters] = useState<ServiceMaster[]>([])
  const [allMasters, setAllMasters] = useState<MasterLite[]>([])
  const [assignMasterId, setAssignMasterId] = useState('')
  const [assignPrice, setAssignPrice] = useState('')
  const [assignMinutes, setAssignMinutes] = useState('')
  const [editingAssignment, setEditingAssignment] = useState(false)
  const [assignError, setAssignError] = useState('')

  // bump to reload the list from the server
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((v) => v + 1)

  useEffect(() => {
    let active = true
    getServices(true)
      .then((list) => {
        if (!active) return
        setServices(list)
        setError('')
        setLoading(false)
      })
      .catch((e) => {
        if (!active) return
        setError(errorText(e))
        setLoading(false)
      })
    return () => { active = false }
  }, [version])

  async function submitForm() {
    if (!form) return
    const price = Number(form.price)
    const minutes = Number(form.durationMinutes)

    if (!form.name.trim()) return setFormError('Введите название услуги')
    if (form.price.trim() === '' || Number.isNaN(price) || price < 0) return setFormError('Укажите стоимость (число не меньше 0)')
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) return setFormError('Продолжительность: целое число минут от 1 до 720')

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      durationMinutes: minutes,
      active: form.active,
    }

    try {
      if (form.id === null) await createService(payload)
      else await updateService(form.id, payload)
      setForm(null)
      setFormError('')
      reload()
    } catch (e) {
      setFormError(errorText(e))
    }
  }

  async function toggleActive(service: CatalogService) {
    try {
      await setServiceActive(service.id, !service.active)
      reload()
    } catch (e) {
      setError(errorText(e))
    }
  }

  async function remove(service: CatalogService) {
    if (!window.confirm(`Удалить услугу «${service.name}»?`)) return
    try {
      await deleteService(service.id)
      if (selected?.id === service.id) setSelected(null)
      reload()
    } catch (e) {
      // e.g. 409: the service has appointments and can only be disabled
      setError(errorText(e))
    }
  }

  async function openMasters(service: CatalogService) {
    setSelected(service)
    setAssignError('')
    resetAssignForm()
    try {
      const [assigned, masters] = await Promise.all([getServiceMasters(service.id), getMasters()])
      setServiceMasters(assigned)
      setAllMasters((masters as MasterLite[]).filter((m) => !m.deleted))
    } catch (e) {
      setAssignError(errorText(e))
    }
  }

  function resetAssignForm() {
    setAssignMasterId('')
    setAssignPrice('')
    setAssignMinutes('')
    setEditingAssignment(false)
  }

  async function submitAssignment() {
    if (!selected || !assignMasterId) return setAssignError('Выберите мастера')
    const price = assignPrice.trim() === '' ? undefined : Number(assignPrice)
    const minutes = assignMinutes.trim() === '' ? undefined : Number(assignMinutes)
    if (price !== undefined && (Number.isNaN(price) || price < 0)) return setAssignError('Личная стоимость: число не меньше 0')
    if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 1 || minutes > 720)) return setAssignError('Личная длительность: целое число минут от 1 до 720')

    try {
      const masterId = Number(assignMasterId)
      if (editingAssignment) {
        await updateMasterService(masterId, selected.id, {
          customPrice: price ?? null,
          customDurationMinutes: minutes ?? null,
        })
      } else {
        await addMasterService(masterId, {
          serviceId: selected.id,
          customPrice: price,
          customDurationMinutes: minutes,
        })
      }
      setAssignError('')
      resetAssignForm()
      setServiceMasters(await getServiceMasters(selected.id))
    } catch (e) {
      setAssignError(errorText(e))
    }
  }

  function startEditing(master: ServiceMaster) {
    setEditingAssignment(true)
    setAssignMasterId(String(master.masterId))
    setAssignPrice(master.customPrice === null ? '' : String(master.customPrice))
    setAssignMinutes(master.customDurationMinutes === null ? '' : String(master.customDurationMinutes))
    setAssignError('')
  }

  async function unassign(master: ServiceMaster) {
    if (!selected) return
    try {
      await removeMasterService(master.masterId, selected.id)
      setServiceMasters(await getServiceMasters(selected.id))
    } catch (e) {
      setAssignError(errorText(e))
    }
  }

  const assignedIds = new Set(serviceMasters.map((m) => m.masterId))
  const freeMasters = allMasters.filter((m) => !assignedIds.has(m.id))

  return (
    <>
      <p className="page-subtitle">Каталог услуг центра и мастера, которые их оказывают</p>

      <div style={{ marginBottom: 16 }}>
        <button
          className="btn btn-primary"
          onClick={() => { setForm({ ...emptyForm }); setFormError('') }}
        >
          Добавить услугу
        </button>
      </div>

      {error && <p style={{ color: '#B54545' }} role="alert">{error}</p>}

      {loading ? (
        <p>Загружаем услуги...</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Стоимость</th>
                <th>Длительность</th>
                <th>Статус</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id}>
                  <td>
                    {service.name}
                    {service.description && <div style={{ opacity: 0.7, fontSize: 12 }}>{service.description}</div>}
                  </td>
                  <td>{money(service.price)}</td>
                  <td>{service.durationMinutes} мин</td>
                  <td>{service.active ? 'Активна' : 'Отключена'}</td>
                  <td>
                    <button className="btn btn-outline" onClick={() => openMasters(service)}>Мастера</button>{' '}
                    <button
                      className="btn btn-outline"
                      onClick={() => {
                        setForm({
                          id: service.id,
                          name: service.name,
                          description: service.description ?? '',
                          price: String(service.price),
                          durationMinutes: String(service.durationMinutes),
                          active: service.active,
                        })
                        setFormError('')
                      }}
                    >
                      Изменить
                    </button>{' '}
                    <button className="btn btn-outline" onClick={() => toggleActive(service)}>
                      {service.active ? 'Отключить' : 'Включить'}
                    </button>{' '}
                    <button className="btn btn-outline" onClick={() => remove(service)}>Удалить</button>
                  </td>
                </tr>
              ))}
              {services.length === 0 && (
                <tr><td colSpan={5}>Услуг пока нет</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div style={{ marginTop: 24 }}>
          <h3>Мастера услуги «{selected.name}»</h3>
          {assignError && <p style={{ color: '#B54545' }} role="alert">{assignError}</p>}

          <div className="table-wrapper">
            <table>
              <thead>
                <tr><th>Мастер</th><th>Стоимость</th><th>Длительность</th><th>Действия</th></tr>
              </thead>
              <tbody>
                {serviceMasters.map((master) => (
                  <tr key={master.masterId}>
                    <td>{master.fullName}{master.specialization ? ` (${master.specialization})` : ''}</td>
                    <td>{money(master.effectivePrice)}{master.customPrice !== null && ' (личная)'}</td>
                    <td>{master.effectiveDurationMinutes} мин{master.customDurationMinutes !== null && ' (личная)'}</td>
                    <td>
                      <button className="btn btn-outline" onClick={() => startEditing(master)}>Изменить</button>{' '}
                      <button className="btn btn-outline" onClick={() => unassign(master)}>Снять</button>
                    </td>
                  </tr>
                ))}
                {serviceMasters.length === 0 && (
                  <tr><td colSpan={4}>Эту услугу пока никто не оказывает</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="form-group" style={{ marginTop: 12 }}>
            <label className="form-label" htmlFor="assign-master">Мастер</label>
            <select
              id="assign-master"
              className="form-input"
              value={assignMasterId}
              disabled={editingAssignment}
              onChange={(e) => setAssignMasterId(e.target.value)}
            >
              <option value="">Выберите мастера</option>
              {(editingAssignment ? allMasters : freeMasters).map((m) => (
                <option key={m.id} value={m.id}>{m.fullName}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="assign-price">Личная стоимость, ₽ (необязательно)</label>
            <input id="assign-price" className="form-input" value={assignPrice} onChange={(e) => setAssignPrice(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="assign-minutes">Личная длительность, мин (необязательно)</label>
            <input id="assign-minutes" className="form-input" value={assignMinutes} onChange={(e) => setAssignMinutes(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={submitAssignment}>
            {editingAssignment ? 'Сохранить' : 'Назначить мастеру'}
          </button>{' '}
          {editingAssignment && <button className="btn btn-outline" onClick={resetAssignForm}>Отмена</button>}{' '}
          <button className="btn btn-outline" onClick={() => setSelected(null)}>Закрыть</button>
        </div>
      )}

      {form && (
        <div className="modal-overlay active">
          <div className="modal">
            <h2 className="modal-title">{form.id === null ? 'Новая услуга' : 'Редактирование услуги'}</h2>

            <div className="form-group">
              <label className="form-label" htmlFor="service-name">Название</label>
              <input id="service-name" className="form-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="service-description">Описание</label>
              <input id="service-description" className="form-input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="service-price">Стоимость, ₽</label>
              <input id="service-price" className="form-input" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="service-minutes">Длительность, мин</label>
              <input id="service-minutes" className="form-input" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
            </div>

            {formError && <p style={{ color: '#B54545' }} role="alert">{formError}</p>}

            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setForm(null)}>Отмена</button>
              <button className="btn btn-primary" onClick={submitForm}>Сохранить</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
