import AppHeader from './AppHeader'
import AppSidebar from './AppSidebar'
import AppContent from './AppContent'
import type { AppContentProps } from './AppContent'
import ClientCardModal from '../clients/ClientCardModal'
import ClientFormModal from '../clients/ClientFormModal'
import MasterFormModal from '../masters/MasterFormModal'
import StaffFormModal from '../staff/StaffFormModal'
import PhotoCropModal from '../common/PhotoCropModal'
import AppointmentFormModal from '../AppointmentFormModal'

interface Props extends AppContentProps {
  fullName: string
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
}

/**
 * Общая оболочка OWNER/ADMIN: шапка, боковое меню, область страниц и модалки.
 *
 * Модалки смонтированы здесь же, где были в App.tsx — соседями div.container
 * внутри корневого фрагмента. Оверлеи используют position: fixed, поэтому их
 * нельзя опускать внутрь контейнера страницы: он может создать свой containing
 * block и сломать позиционирование и затемнение.
 *
 * Состояние и запросы живут в хуках, вызванных в App; компонент только
 * раскладывает переданные данные и обработчики.
 */
export default function AppLayout({
  fullName,
  dark,
  onToggleTheme,
  onLogout,
  onNavigate,
  activePage,
  role,
  crm,
  clientActions,
  masterActions,
  staffActions,
  appointmentEditor,
}: Props) {
  return (
    <>
      <AppHeader
        salonName={crm.salonName}
        fullName={fullName}
        dark={dark}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
      />
      <div className="container">
        <AppSidebar role={role} activePage={activePage} onNavigate={onNavigate} />
        <AppContent
          activePage={activePage}
          role={role}
          crm={crm}
          clientActions={clientActions}
          masterActions={masterActions}
          staffActions={staffActions}
          appointmentEditor={appointmentEditor}
        />
      </div>
      {clientActions.selectedClient && (
        <ClientCardModal
          client={clientActions.selectedClient}
          uploadingPhoto={clientActions.uploadingPhoto}
          onClose={() => clientActions.setSelectedClient(null)}
          onPickPhoto={clientActions.startPhotoCrop}
          onBook={() => {
            const client = clientActions.selectedClient
            if (!client) return
            appointmentEditor.openCreateForClient(client)
            clientActions.setSelectedClient(null)
          }}
          onEdit={() => {
            const client = clientActions.selectedClient
            if (!client) return
            clientActions.startEditClientFromCard(client)
          }}
        />
      )}
      {clientActions.cropImage && (
        <PhotoCropModal
          image={clientActions.cropImage}
          crop={clientActions.crop}
          zoom={clientActions.zoom}
          uploading={clientActions.uploadingPhoto}
          croppedAreaPixels={clientActions.croppedAreaPixels}
          onCropChange={clientActions.setCrop}
          onZoomChange={clientActions.setZoom}
          onCropComplete={clientActions.setCroppedAreaPixels}
          onCancel={clientActions.cancelPhotoCrop}
          onSave={clientActions.handleSaveCroppedPhoto}
        />
      )}
      {masterActions.showMasterModal && (
        <MasterFormModal
          editingMasterId={masterActions.editingMasterId}
          form={masterActions.masterForm}
          setForm={masterActions.setMasterForm}
          fieldErrors={masterActions.masterFieldErrors}
          error={crm.masterError}
          onClose={() => masterActions.setShowMasterModal(false)}
          onSave={masterActions.handleSaveMaster}
        />
      )}
      {staffActions.showStaffModal && (
        <StaffFormModal
          editingStaffId={staffActions.editingStaffId}
          form={staffActions.staffForm}
          setForm={staffActions.setStaffForm}
          masters={crm.masters}
          error={crm.staffError}
          onClose={() => staffActions.setShowStaffModal(false)}
          onSave={staffActions.handleSaveStaff}
        />
      )}
      {clientActions.showClientModal && (
        <ClientFormModal
          editingClientId={clientActions.editingClientId}
          form={clientActions.clientForm}
          setForm={clientActions.setClientForm}
          fieldErrors={clientActions.clientFieldErrors}
          error={clientActions.clientError}
          saving={clientActions.savingClient}
          onClose={() => clientActions.setShowClientModal(false)}
          onSave={clientActions.handleSaveClient}
        />
      )}
      {appointmentEditor.state && (
        <AppointmentFormModal
          appointmentId={appointmentEditor.state.appointmentId}
          initialClient={appointmentEditor.state.client}
          initialMasterId={appointmentEditor.state.masterId}
          initialServiceId={appointmentEditor.state.serviceId}
          initialDate={appointmentEditor.state.date}
          initialTime={appointmentEditor.state.time || undefined}
          initialNotes={appointmentEditor.state.notes}
          onClose={appointmentEditor.close}
          onSaved={appointmentEditor.handleSaved}
        />
      )}
    </>
  )
}