import { Sun, Moon } from 'lucide-react'

interface Props {
  salonName: string
  fullName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
}

/**
 * Шапка оболочки OWNER/ADMIN: логотип, название салона, переключатель темы,
 * имя пользователя и выход. Разметка перенесена из App.tsx без изменений.
 *
 * Название салона приходит из useCrmData, поэтому обновляется сразу после
 * сохранения в настройках. Саму тему компонент не хранит — только показывает
 * переданное состояние и зовёт обработчик.
 */
export default function AppHeader({
  salonName,
  fullName,
  dark,
  onToggleTheme,
  onLogout,
}: Props) {
  return (
    <header className="header">
      <div className="logo">
        <img className="brand-logo" src="/angel-face-logo.png" alt="" />
        <span>{salonName}</span>
      </div>
      <div className="header-actions">
        <button className="icon-btn" onClick={onToggleTheme}>
          {dark ? <Sun size={16} /> : <Moon size={16} />}
          <span>{dark ? 'Светлая тема' : 'Тёмная тема'}</span>
        </button>
        <span className="header-user">{fullName}</span>
        <button className="icon-btn" onClick={onLogout}>Выйти</button>
      </div>
    </header>
  )
}