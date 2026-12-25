import { useState, useEffect } from 'react'
import { Calendar, User, PlusCircle, Home } from 'lucide-react'
import { useClientCabinet } from '../hooks/useClientCabinet'
import { ClientAppointments } from '../components/client/ClientAppointments'
import { ClientBookingForm } from '../components/client/ClientBookingForm'
import { ClientRescheduleForm } from '../components/client/ClientRescheduleForm'
import { ClientProfileForm } from '../components/client/ClientProfileForm'
import type { ClientAppointment } from '../types/models'
import type { CrmUser } from '../hooks/useCrmData'

interface Props {
  currentUser: CrmUser
  fullName: string
  avatarUrl?: string | null
  salonName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  onUpdateAvatar: (newAvatarUrl: string | null) => void
}

type TabId = 'home' | 'appointments' | 'booking' | 'profile' | 'reschedule'

interface Tab {
  id: TabId
  label: string
  icon: React.ReactNode
}

const TABS: Tab[] = [
  { id: 'home', label: 'Главная', icon: <Home size={16} /> },
  { id: 'appointments', label: 'Мои записи', icon: <Calendar size={16} /> },
  { id: 'booking', label: 'Онлайн-запись', icon: <PlusCircle size={16} /> },
  { id: 'profile', label: 'Профиль', icon: <User size={16} /> },
]

export default function ClientCabinetPage({
  currentUser,
  fullName,
  avatarUrl,
  salonName,
  dark,
  onToggleTheme,
  onLogout,
  onUpdateAvatar,
}: Props) {
  const [activeTab, setActiveTab] = useState<TabId>('home')
  const [reschedulingAppointment, setReschedulingAppointment] = useState<ClientAppointment | null>(null)
  const [imgError, setImgError] = useState(false)

  // Сброс ошибки изображения при смене avatarUrl (после загрузки нового фото)
  useEffect(() => {
    setImgError(false)
  }, [avatarUrl])

  const {
    profile,
    appointments,
    loading,
    error,
    handleCreateAppointment,
    handleUpdateAppointment,
    handleCancelAppointment,
    handleUpdateProfile,
    handleUploadPhoto,
    handleDeletePhoto,
  } = useClientCabinet(currentUser, onUpdateAvatar)

  const handleReschedule = (appointment: ClientAppointment) => {
    setReschedulingAppointment(appointment)
    setActiveTab('reschedule')
  }

  const handleRescheduleComplete = () => {
    setReschedulingAppointment(null)
    setActiveTab('appointments')
  }

  if (loading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p>Загрузка...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-error">{error}</p>
          <button className="btn btn-outline" onClick={onLogout}>
            Выйти
          </button>
        </div>
      </div>
    )
  }

  // Ближайшая запись: статус SCHEDULED/CONFIRMED и дата в будущем
  const now = new Date()
  const upcomingAppointment = appointments
    .filter((a) =>
      (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') &&
      new Date(a.startTime) > now
    )
    .sort((a, b) => a.startTime.localeCompare(b.startTime))[0]

  // Аватар в шапке: фото если есть и загрузилось; иначе — только полное имя (по ТЗ)
  const showAvatar = Boolean(avatarUrl) && !imgError

  return (
    <div className="auth-screen">
      <div className="auth-card" style={{ width: 'min(1100px, 95vw)', maxWidth: 'none' }}>
        {/* Шапка */}
        <header className="header">
          <div className="logo">
            <img className="brand-logo" src="/angel-face-logo.png" alt="" />
            <span>{salonName}</span>
          </div>
          <div className="header-actions">
            <button className="icon-btn" onClick={onToggleTheme}>
              {dark ? '☀️' : '🌙'}
            </button>
            {showAvatar && (
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  flex: '0 0 auto',
                  display: 'inline-block',
                  border: '1px solid var(--border-color, #e5dedb)',
                  verticalAlign: 'middle',
                }}
              >
                <img
                  src={avatarUrl ?? undefined}
                  alt={fullName}
                  onError={() => setImgError(true)}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </span>
            )}
            <span className="header-user">{fullName}</span>
            <button className="icon-btn" onClick={onLogout}>
              Выйти
            </button>
          </div>
        </header>

        {/* Приветствие */}
        <h1 style={{ marginTop: 16 }}>Здравствуйте, {fullName}!</h1>

        {/* Вкладки (скрыты при переносе) */}
        {activeTab !== 'reschedule' && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`btn ${activeTab === tab.id ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setActiveTab(tab.id)}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Контент вкладок */}
        {activeTab === 'home' && (
          <div>
            <h2>Добро пожаловать!</h2>
            {upcomingAppointment ? (
              <div style={{ padding: 16, border: '1px solid var(--border-color, #ddd)', borderRadius: 12, marginBottom: 16 }}>
                <h3 style={{ marginTop: 0 }}>Ближайшая запись</h3>
                <p><strong>Услуга:</strong> {upcomingAppointment.serviceName}</p>
                <p><strong>Мастер:</strong> {upcomingAppointment.masterName}</p>
                <p><strong>Дата и время:</strong> {new Date(upcomingAppointment.startTime).toLocaleString('ru-RU')}</p>
                <p><strong>Статус:</strong> {upcomingAppointment.status === 'SCHEDULED' ? 'Запланирована' : 'Подтверждена'}</p>
                <button className="btn btn-primary" onClick={() => setActiveTab('appointments')}>
                  Все записи
                </button>
              </div>
            ) : (
              <div style={{ padding: 16, border: '1px solid var(--border-color, #ddd)', borderRadius: 12, marginBottom: 16 }}>
                <p>У вас пока нет предстоящих записей.</p>
                <button className="btn btn-primary" onClick={() => setActiveTab('booking')}>
                  Записаться онлайн
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'appointments' && (
          <ClientAppointments
            appointments={appointments}
            onCancel={handleCancelAppointment}
            onReschedule={handleReschedule}
          />
        )}

        {activeTab === 'booking' && (
          <ClientBookingForm
            onSubmit={handleCreateAppointment}
            onSuccess={() => setActiveTab('appointments')}
          />
        )}

        {activeTab === 'reschedule' && reschedulingAppointment && (
          <ClientRescheduleForm
            appointment={reschedulingAppointment}
            onSubmit={(data) => handleUpdateAppointment(reschedulingAppointment.id, data)}
            onSuccess={handleRescheduleComplete}
            onCancel={() => {
              setReschedulingAppointment(null)
              setActiveTab('appointments')
            }}
          />
        )}

        {activeTab === 'profile' && profile && (
          <ClientProfileForm
            profile={profile}
            avatarUrl={avatarUrl}
            onUpdate={handleUpdateProfile}
            onUploadPhoto={handleUploadPhoto}
            onDeletePhoto={handleDeletePhoto}
          />
        )}
      </div>
    </div>
  )
}