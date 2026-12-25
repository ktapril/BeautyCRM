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
import type { Master } from '../../types/models'

interface Props extends AppContentProps {
  fullName: string
  avatarUrl?: string | null
  updateAvatar: (url: string | null) => void
  dark: boolean
  onToggleTheme: () => void
  onLogout: () => void
  onNavigate: (page: string) => void
  masters: Master[]
  masterActions: any
}

export default function AppLayout({
  fullName,
  avatarUrl,
  updateAvatar,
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
  masters,
}: Props) {
  return (
    <>
      <AppHeader
        salonName={crm.salonName}
        fullName={fullName}
        role={role}
        avatarUrl={avatarUrl}
        dark={dark}
        onToggleTheme={onToggleTheme}
        onLogout={onLogout}
        onAvatarUpdate={updateAvatar}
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
          masterPhotoUrl={masters.find(m => m.id === masterActions.editingMasterId)?.photoUrl || null}
          form={masterActions.masterForm}
          setForm={masterActions.setMasterForm}
          fieldErrors={masterActions.masterFieldErrors}
          error={crm.masterError}
          onClose={() => masterActions.setShowMasterModal(false)}
          onSave={masterActions.handleSaveMaster}
          onPickPhoto={masterActions.startMasterPhotoCrop}
          onDeletePhoto={() => masterActions.editingMasterId && masterActions.handleDeleteMasterPhoto(masterActions.editingMasterId)}
          uploadingPhoto={masterActions.masterUploadingPhoto}
        />
      )}
      {masterActions.masterCropImage && (
        <PhotoCropModal
          image={masterActions.masterCropImage}
          crop={masterActions.masterCrop}
          zoom={masterActions.masterZoom}
          uploading={masterActions.masterUploadingPhoto}
          croppedAreaPixels={masterActions.masterCroppedAreaPixels}
          onCropChange={masterActions.setMasterCrop}
          onZoomChange={masterActions.setMasterZoom}
          onCropComplete={masterActions.setMasterCroppedAreaPixels}
          onCancel={masterActions.cancelMasterPhotoCrop}
          onSave={() => masterActions.editingMasterId && masterActions.handleSaveMasterPhoto(masterActions.editingMasterId)}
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