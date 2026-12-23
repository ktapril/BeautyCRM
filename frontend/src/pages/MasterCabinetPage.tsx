import { Sun, Moon } from 'lucide-react'
import MasterSchedulePage from './MasterSchedulePage'
import MasterStatsCards from '../components/masters/MasterStatsCards'
import MasterAppointmentsTable from '../components/masters/MasterAppointmentsTable'
import type { MasterAppointment } from '../services/api'

interface Props {
  fullName: string
  /** Своя карточка мастера; может быть не привязана — тогда график не загружается. */
  masterId: number | null
  salonName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  appointments: MasterAppointment[]
  appointmentsLoading: boolean
  appointmentsError: string
}

/**
 * Кабинет мастера: свои записи и свой график только для чтения.
 *
 * Шапка здесь собственная, а не общая с оболочкой сотрудников: в кабинете
 * мастера нет имени пользователя справа — только тема и выход. Разметка
 * перенесена из App.tsx без изменений.
 *
 * Все данные и обработчики приходят пропсами: сессия живёт в useAuth, записи —
 * в useMyAppointments, название салона — в useCrmData. Страница ничего не
 * загружает сама, поэтому повторных запросов и таймеров не появляется.
 */
export default function MasterCabinetPage({
  fullName,
  masterId,
  salonName,
  dark,
  onToggleTheme,
  onLogout,
  appointments,
  appointmentsLoading,
  appointmentsError,
}: Props) {
  return (
    <div className="auth-screen">
      <div className="auth-card" style={{ width: 'min(1100px, 95vw)', maxWidth: 'none' }}>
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
            <button className="icon-btn" onClick={onLogout}>Выйти</button>
          </div>
        </header>
        <h1>Здравствуйте, {fullName}!</h1>
        <p className="auth-subtitle">Ваши записи и расписание приёмов</p>
        <MasterStatsCards appointments={appointments} />
        <h2>Мои записи</h2>
        <MasterAppointmentsTable
          appointments={appointments}
          loading={appointmentsLoading}
          error={appointmentsError}
        />
        <MasterSchedulePage masterId={masterId} readOnly />
      </div>
    </div>
  )
}