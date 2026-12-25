import DashboardPage from '../../pages/DashboardPage'
import ClientsPage from '../../pages/ClientsPage'
import AppointmentsPage from '../../pages/AppointmentsPage'
import MastersPage from '../../pages/MastersPage'
import StaffPage from '../../pages/StaffPage'
import ServicesPage from '../../pages/ServicesPage'
import CalendarPage from '../../pages/CalendarPage'
import MasterSchedulePage from '../../pages/MasterSchedulePage'
import SettingsPage from '../../pages/SettingsPage'
import { PAGE_TITLES, isImplementedPage } from '../../app/navigation'
import { FALLBACK_BRAND } from '../../hooks/useCrmData'
import type { useCrmData } from '../../hooks/useCrmData'
import type { useClientActions } from '../../hooks/useClientActions'
import type { useMasterActions } from '../../hooks/useMasterActions'
import type { useStaffActions } from '../../hooks/useStaffActions'
import type { useAppointmentEditor } from '../../hooks/useAppointmentEditor'

/**
 * Типы результатов хуков используются только для типизации пропсов:
 * сами хуки вызываются один раз в App, здесь их вызовов нет.
 */
export interface AppContentProps {
  activePage: string
  role: string
  crm: ReturnType<typeof useCrmData>
  clientActions: ReturnType<typeof useClientActions>
  masterActions: ReturnType<typeof useMasterActions>
  staffActions: ReturnType<typeof useStaffActions>
  appointmentEditor: ReturnType<typeof useAppointmentEditor>
}

/**
 * Основная область: заголовок раздела и одна из страниц по activePage.
 * Условия показа, набор пропсов и заглушка для нереализованных разделов
 * перенесены из App.tsx дословно. Бизнес-логика страниц сюда не переезжала.
 *
 * Отдельная страница «Статистика» удалена: все показатели теперь живут
 * в DashboardPage и показываются сразу при входе в кабинет.
 */
export default function AppContent({
  activePage,
  role,
  crm,
  clientActions,
  masterActions,
  staffActions,
  appointmentEditor,
}: AppContentProps) {
  // Защита от устаревших значений в localStorage (например, 'stats').
  // useActivePage уже сбрасывает такие значения на 'dashboard', но на случай
  // ручного редактирования localStorage оставляем fallback в заголовке.
  const pageTitle = PAGE_TITLES[activePage] ?? 'Раздел не найден'

  return (
    <main className="main-content">
      <div className="page active">
        <h1 className="page-title">{pageTitle}</h1>
        {activePage === 'dashboard' && (
          <DashboardPage
            salonName={crm.salonName}
            appointments={crm.appointments}
            appointmentsLoading={crm.appointmentsLoading}
            appointmentsError={crm.appointmentsError}
            clients={crm.clients}
            clientsLoading={crm.loading}
            clientsError={crm.error}
            masters={crm.masters}
            mastersLoading={crm.mastersLoading}
            mastersError={crm.masterError}
            onEditAppointment={appointmentEditor.openEdit}
          />
        )}
        {activePage === 'clients' && (
          <ClientsPage
            clients={crm.clients}
            loading={crm.loading}
            error={crm.error}
            search={clientActions.search}
            setSearch={clientActions.setSearch}
            filteredClients={clientActions.filteredClients}
            onCreate={clientActions.openCreateClient}
            onOpenCard={clientActions.setSelectedClient}
            onBook={appointmentEditor.openCreateForClient}
            onEdit={clientActions.startEditClient}
            onDelete={clientActions.handleDeleteClient}
          />
        )}
        {activePage === 'schedule' && (
          <AppointmentsPage
            appointments={crm.appointments}
            appointmentsLoading={crm.appointmentsLoading}
            appointmentsError={crm.appointmentsError}
            clients={crm.clients}
            masters={crm.masters}
            onCreate={appointmentEditor.openCreate}
            onEdit={appointmentEditor.openEdit}
          />
        )}
        {activePage === 'masters' && (
          <MastersPage
            masters={crm.masters}
            mastersLoading={crm.mastersLoading}
            masterError={crm.masterError}
            onCreate={masterActions.openCreateMaster}
            onEdit={masterActions.handleEditMaster}
            onDelete={masterActions.handleDeleteMaster}
          />
        )}
        {activePage === 'staff' && role === 'OWNER' && (
          <StaffPage
            staff={crm.staff}
            staffLoading={crm.staffLoading}
            staffError={crm.staffError}
            masters={crm.masters}
            onCreate={staffActions.openCreateStaff}
            onEdit={staffActions.handleEditStaff}
            onToggleEnabled={staffActions.handleToggleStaffEnabled}
          />
        )}
        {activePage === 'services' && <ServicesPage />}
        {activePage === 'calendar' && (
          <CalendarPage onDataChanged={crm.refreshAppointments} />
        )}
        {activePage === 'hours' && <MasterSchedulePage />}
        {activePage === 'settings' && (
          <SettingsPage onSalonSaved={(settings) => crm.setSalonName(settings.name || FALLBACK_BRAND)} />
        )}
        {!isImplementedPage(activePage) && (
          <p className="page-subtitle">
            Раздел «{PAGE_TITLES[activePage] ?? 'неизвестный'}». Работа над ним ещё впереди.
          </p>
        )}
      </div>
    </main>
  )
}