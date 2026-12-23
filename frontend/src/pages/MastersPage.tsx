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

/**
 * Раздел «Мастера»: карточки специалистов.
 * Ошибку показывает и страница, и форма — это одно и то же состояние из useCrmData.
 */
export default function MastersPage({
  masters,
  mastersLoading,
  masterError,
  onCreate,
  onEdit,
  onDelete,
}: Props) {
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
                  <td colSpan={5}>Мастеров пока нет</td>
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