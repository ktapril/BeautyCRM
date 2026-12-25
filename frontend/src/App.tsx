import { useEffect } from 'react'
import MasterCabinetPage from './pages/MasterCabinetPage'
import ClientCabinetPage from './pages/ClientCabinetPage'
import AuthScreen from './components/auth/AuthScreen'
import UnsupportedRoleScreen from './components/auth/UnsupportedRoleScreen'
import AppLayout from './components/layout/AppLayout'
import { resolveTheme, setPreferences, startPreferenceSync, usePreferences } from './preferences'
import { useActivePage } from './hooks/useActivePage'
import { useAuth } from './hooks/useAuth'
import { useCrmData } from './hooks/useCrmData'
import { useClientActions } from './hooks/useClientActions'
import { useMasterActions } from './hooks/useMasterActions'
import { useStaffActions } from './hooks/useStaffActions'
import { useMyAppointments } from './hooks/useMyAppointments'
import { useAppointmentEditor } from './hooks/useAppointmentEditor'
import './styles/angel-face.css'
import './App.css'

function App() {
  const {
    currentUser,
    authMode,
    setAuthMode,
    authForm,
    setAuthForm,
    authError,
    setAuthError,
    authMessage,
    setAuthMessage,
    authLoading,
    handleAuth,
    handleLogout,
    updateAvatar,
  } = useAuth()

  const { theme } = usePreferences()
  const dark = resolveTheme(theme) === 'dark'

  useEffect(() => startPreferenceSync(), [])

  const [activePage, setActivePage] = useActivePage()

  const crm = useCrmData(currentUser)
  const clientActions = useClientActions({ clients: crm.clients, setClients: crm.setClients })
  const masterActions = useMasterActions({
    setMasters: crm.setMasters,
    setMasterError: crm.setMasterError,
    setStaff: crm.setStaff,
  })
  const staffActions = useStaffActions({ setStaff: crm.setStaff, setStaffError: crm.setStaffError })
  const { myAppointments, myAppointmentsLoading, myAppointmentsError } = useMyAppointments(currentUser)
  const appointmentEditor = useAppointmentEditor({
    clients: crm.clients,
    onSaved: crm.refreshAppointments,
  })

  function toggleTheme() {
    setPreferences({ theme: dark ? 'light' : 'dark' })
  }

  if (!currentUser) {
    return (
      <AuthScreen
        authMode={authMode}
        setAuthMode={setAuthMode}
        authForm={authForm}
        setAuthForm={setAuthForm}
        authError={authError}
        setAuthError={setAuthError}
        authMessage={authMessage}
        setAuthMessage={setAuthMessage}
        authLoading={authLoading}
        handleAuth={handleAuth}
      />
    )
  }

  if (currentUser.role === 'MASTER') {
    return (
      <MasterCabinetPage
        fullName={currentUser.fullName}
        masterId={currentUser.masterId}
        avatarUrl={currentUser.avatarUrl}
        salonName={crm.salonName}
        dark={dark}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
        appointments={myAppointments}
        appointmentsLoading={myAppointmentsLoading}
        appointmentsError={myAppointmentsError}
      />
    )
  }

  if (currentUser.role === 'CLIENT') {
    return (
      <ClientCabinetPage
        currentUser={currentUser}
        fullName={currentUser.fullName}
        avatarUrl={currentUser.avatarUrl}
        salonName={crm.salonName}
        dark={dark}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
        onUpdateAvatar={updateAvatar}
      />
    )
  }

  if (!['OWNER', 'ADMIN'].includes(currentUser.role)) {
    return <UnsupportedRoleScreen fullName={currentUser.fullName} handleLogout={handleLogout} />
  }

  return (
    <AppLayout
      role={currentUser.role}
      fullName={currentUser.fullName}
      avatarUrl={currentUser.avatarUrl}
      updateAvatar={updateAvatar}
      activePage={activePage}
      onNavigate={setActivePage}
      dark={dark}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
      crm={crm}
      clientActions={clientActions}
      masterActions={masterActions}
      staffActions={staffActions}
      appointmentEditor={appointmentEditor}
      masters={crm.masters}
    />
  )
}

export default App