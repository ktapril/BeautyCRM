import { Users, Pencil, Trash2 } from 'lucide-react'
import type { Master } from '../types/models'

interface Props {
  masters: Master[]
  mastersLoading: boolean
  masterError: string
  onCreate: () => void
  onEdit: (master: Master) => void
  onDelete: (id: number) => void
}

export default function MastersPage({
  masters,
  mastersLoading,
  masterError,
  onCreate,
  onEdit,
  onDelete,
}: Props) {
  const getInitials = (name: string) => {
    const words = name.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return 'М'
    if (words.length === 1) return words[0][0].toUpperCase()
    return (words[0][0] + words[1][0]).toUpperCase()
  }

  return (
    <>
      <p className="page-subtitle">
        Список сотрудников косметологического центра
      </p>
      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={onCreate}>
          <Users size={16} />
          Добавить мастера
        </button>
      </div>
      {masterError && <p style={{ color: '#B54545' }}>{masterError}</p>}
      {mastersLoading ? (
        <p>Загружаем мастеров...</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Фото</th>
                <th>Имя мастера</th>
                <th>Специализация</th>
                <th>Телефон</th>
                <th>Email</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {masters.map((master) => (
                <tr key={master.id}>
                  <td>
                    <div style={{
                      width: 40, height: 40, borderRadius: '50%', overflow: 'hidden',
                      background: 'var(--primary-light, #eadde2)', color: 'var(--primary)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 14, fontWeight: 600
                    }}>
                      {master.photoUrl ? (
                        <img src={master.photoUrl} alt={master.fullName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        getInitials(master.fullName)
                      )}
                    </div>
                  </td>
                  <td>{master.fullName}</td>
                  <td>{master.specialization || 'Не указана'}</td>
                  <td>{master.phone || 'Не указан'}</td>
                  <td>{master.email || 'Не указан'}</td>
                  <td>
                    <button
                      className="btn btn-outline"
                      title="Редактировать"
                      onClick={() => onEdit(master)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="btn btn-outline"
                      title="Удалить"
                      onClick={() => onDelete(master.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {masters.length === 0 && (
                <tr>
                  <td colSpan={6}>Мастеров пока нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="page-subtitle" style={{ marginTop: 16 }}>
        Всего мастеров: {masters.length}
      </p>
    </>
  )
}