import { visibleMenuItems } from '../../app/navigation'

interface Props {
  role: string
  activePage: string
  onNavigate: (page: string) => void
}

/**
 * Боковое меню. Список пунктов и правило видимости («Сотрудники» только OWNER)
 * остались в app/navigation — здесь лишь отрисовка и активное состояние.
 * Переключение отдаётся наверх: единственный владелец activePage — useActivePage.
 */
export default function AppSidebar({ role, activePage, onNavigate }: Props) {
  return (
    <aside className="sidebar">
      {visibleMenuItems(role).map(({ id, label, icon: Icon }) => (
        <div
          key={id}
          className={`menu-item ${activePage === id ? 'active' : ''}`}
          onClick={() => onNavigate(id)}
        >
          <Icon className="menu-icon" size={18} />
          <span>{label}</span>
        </div>
      ))}
    </aside>
  )
}