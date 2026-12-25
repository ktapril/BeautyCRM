import { useState, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'
import MasterSchedulePage from './MasterSchedulePage'
import MasterAppointmentDetailModal from '../components/masters/MasterAppointmentDetailModal'
import type { MasterAppointment } from '../services/api'

interface Props {
  fullName: string
  masterId: number | null
  avatarUrl?: string | null
  salonName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  appointments: MasterAppointment[]
  appointmentsLoading: boolean
  appointmentsError: string
}

export default function MasterCabinetPage({
  fullName,
  masterId,
  avatarUrl,
  salonName,
  dark,
  onToggleTheme,
  onLogout,
  appointments,
  appointmentsLoading,
  appointmentsError,
}: Props) {
  const [imgError, setImgError] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'upcoming'>('upcoming')
  const [selectedAppointment, setSelectedAppointment] = useState<MasterAppointment | null>(null)

  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  const showImage = Boolean(avatarUrl) && !imgError
  const now = new Date()
  
  const upcomingAppointments = appointments
    .filter(a => !['CANCELED', 'COMPLETED', 'NO_SHOW'].includes(a.status) && new Date(a.startTime) >= now)
    .sort((a, b) => a.startTime.localeCompare(b.startTime))
    
  const allAppointments = [...appointments].sort((a, b) => a.startTime.localeCompare(b.startTime))
  
  const displayAppointments = activeTab === 'upcoming' ? upcomingAppointments : allAppointments

  const statusLabels: Record<string, string> = {
    SCHEDULED: 'Запланирована',
    COMPLETED: 'Завершена',
    CONFIRMED: 'Подтверждена',
    CANCELED: 'Отменена',
    NO_SHOW: 'Не пришёл',
  }

  const getInitials = () => {
    const words = fullName.trim().split(/\s+/).filter(Boolean)
    if (words.length === 0) return '?'
    if (words.length === 1) return words[0][0].toUpperCase()
    return (words[0][0] + words[1][0]).toUpperCase()
  }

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
            
            <div className="af-avatar" style={{ width: 36, height: 36, marginRight: 8, flexShrink: 0 }}>
              {showImage ? (
                <img src={avatarUrl ?? undefined} alt={fullName} onError={() => setImgError(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} />
              ) : (
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)', textAlign: 'center', lineHeight: '36px' }}>{getInitials()}</span>
              )}
            </div>
            
            <span className="header-user">{fullName}</span>
            <button className="icon-btn" onClick={onLogout}>Выйти</button>
          </div>
        </header>
        
        <h1>Здравствуйте, {fullName}!</h1>
        <p className="auth-subtitle">Ваши записи и расписание приёмов</p>
        
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', margin: '24px 0' }}>
          <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
            <div>Всего записей</div>
            <strong style={{ fontSize: '28px' }}>{appointments.length}</strong>
          </div>
          <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
            <div>Предстоящие</div>
            <strong style={{ fontSize: '28px' }}>{upcomingAppointments.length}</strong>
          </div>
          <div style={{ flex: '1 1 180px', padding: '18px', border: '1px solid var(--border-color, #ddd)', borderRadius: '12px' }}>
            <div>Завершённые</div>
            <strong style={{ fontSize: '28px' }}>{appointments.filter((item) => item.status === 'COMPLETED').length}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button 
            className={`btn ${activeTab === 'upcoming' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('upcoming')}
          >
            Предстоящие
          </button>
          <button 
            className={`btn ${activeTab === 'all' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setActiveTab('all')}
          >
            Все записи
          </button>
        </div>

        <h2>Мои записи</h2>
        {appointmentsLoading && <p>Загружаем записи...</p>}
        {appointmentsError && <p className="auth-error">{appointmentsError}</p>}
        
        {!appointmentsLoading && !appointmentsError && (
          <div style={{ width: '100%', overflowX: 'auto' }}>
            <table>
              <thead>
                <tr>
                  <th>Клиент</th>
                  <th>Телефон</th>
                  <th>Услуга</th>
                  <th>Начало</th>
                  <th>Окончание</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {displayAppointments.map((appointment) => (
                  <tr key={appointment.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedAppointment(appointment)}>
                    <td>{appointment.clientName}</td>
                    <td>{appointment.clientPhone || 'Не указан'}</td>
                    <td>{appointment.serviceName}</td>
                    <td>{appointment.startTime.replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3.$2.$1, $4:$5')}</td>
                    <td>{appointment.endTime.replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3.$2.$1, $4:$5')}</td>
                    <td>
                      <span className={`af-status af-status-${appointment.status}`}>
                        {statusLabels[appointment.status] || appointment.status}
                      </span>
                    </td>
                    <td>
                      <button className="btn btn-outline" style={{ fontSize: 12, padding: '2px 8px' }} onClick={(e) => { e.stopPropagation(); setSelectedAppointment(appointment); }}>
                        Подробнее
                      </button>
                    </td>
                  </tr>
                ))}
                {displayAppointments.length === 0 && (
                  <tr><td colSpan={7}>Записей в этой категории пока нет</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        
        <MasterSchedulePage masterId={masterId} readOnly />
      </div>

      {selectedAppointment && (
        <MasterAppointmentDetailModal 
          appointment={selectedAppointment} 
          onClose={() => setSelectedAppointment(null)} 
        />
      )}
    </div>
  )
}