import { Users, Pencil } from 'lucide-react'
import type { Staff } from '../services/api'
import type { Master } from '../types/models'

interface Props {
  staff: Staff[]
  staffLoading: boolean
  staffError: string
  /** Нужны для колонки «Карточка мастера». */
  masters: Master[]
  onCreate: () => void
  onEdit: (member: Staff) => void
  onToggleEnabled: (id: number, enabled: boolean) => void
}

/**
 * Раздел «Сотрудники»: аккаунты администраторов и мастеров.
 * Проверка роли OWNER остаётся в App — страница сама доступ не решает.
 * Удаления аккаунтов в проекте нет, есть только включение и отключение доступа.
 */
export default function StaffPage({
  staff,
  staffLoading,
  staffError,
  masters,
  onCreate,
  onEdit,
  onToggleEnabled,
}: Props) {
  return (
    <>
      <p className="page-subtitle">
        Управление аккаунтами администраторов и мастеров
      </p>
      <div style={{ marginBottom: 16 }}>
        <button className="btn btn-primary" onClick={onCreate}>
          <Users size={16} />
          Добавить сотрудника
        </button>
      </div>
      {staffError && <p style={{ color: '#B54545' }}>{staffError}</p>}
      {staffLoading ? (
        <p>Загружаем сотрудников...</p>
      ) : (
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Имя</th>
                <th>Email</th>
                <th>Телефон</th>
                <th>Роль</th>
                <th>Карточка мастера</th>
                <th>Статус</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {staff.map((member) => (
                <tr key={member.id}>
                  <td>{member.fullName}</td>
                  <td>{member.email}</td>
                  <td>{member.phone || 'Не указан'}</td>
                  <td>{member.role === 'ADMIN' ? 'Администратор' : 'Мастер'}</td>
                  <td>
                    {member.masterId
                      ? masters.find((master) => master.id === member.masterId)?.fullName || 'Карточка не найдена'
                      : 'Не привязана'}
                  </td>
                  <td>{member.enabled ? 'Активен' : 'Отключён'}</td>
                  <td>
                    <button
                      className="btn btn-outline"
                      title="Редактировать"
                      onClick={() => onEdit(member)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="btn btn-outline"
                      title={member.enabled ? 'Отключить' : 'Включить'}
                      onClick={() => onToggleEnabled(member.id, member.enabled)}
                    >
                      {member.enabled ? 'Отключить' : 'Включить'}
                    </button>
                  </td>
                </tr>
              ))}
              {staff.length === 0 && (
                <tr>
                  <td colSpan={7}>Сотрудников пока нет</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="page-subtitle" style={{ marginTop: 16 }}>
        Всего сотрудников: {staff.length}
      </p>
    </>
  )
}