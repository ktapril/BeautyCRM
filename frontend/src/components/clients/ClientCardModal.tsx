import { CalendarDays, Pencil } from 'lucide-react'
import type { Client } from '../../types/models'

interface Props {
  client: Client
  uploadingPhoto: boolean
  onClose: () => void
  /** Файл уходит в useClientActions: там создаётся blob-ссылка и открывается кроппер. */
  onPickPhoto: (file: File) => void
  onBook: () => void
  onEdit: () => void
}

/**
 * Карточка клиента. Монтируется на корневом уровне App, рядом с контейнером
 * страницы: оверлей position: fixed не должен попасть внутрь контейнера,
 * который может создать свой containing block.
 */
export default function ClientCardModal({
  client,
  uploadingPhoto,
  onClose,
  onPickPhoto,
  onBook,
  onEdit,
}: Props) {
  return (
    <div className="modal-overlay active" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2 className="modal-title">Карточка клиента</h2>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{
            width: 100,
            height: 100,
            borderRadius: '50%',
            overflow: 'hidden',
            background: 'var(--primary-light, #eadde2)',
            color: 'var(--primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 12px',
            fontSize: 32,
            fontWeight: 600,
          }}>
            {client.photoUrl ? (
              <img
                src={client.photoUrl}
                alt={client.fullName}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              client.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
            )}
          </div>
          <label className="btn btn-outline" style={{ display: 'inline-block', cursor: 'pointer', marginBottom: 12 }}>
            {uploadingPhoto ? 'Загрузка...' : client.photoUrl ? 'Изменить фото' : 'Добавить фото'}
            <input
              type="file"
              accept="image/jpeg,image/png"
              disabled={uploadingPhoto}
              style={{ display: 'none' }}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  onPickPhoto(file)
                }
                // сброс позволяет выбрать тот же файл повторно после отмены
                event.target.value = ''
              }}
            />
          </label>
          <h3>{client.fullName}</h3>
        </div>
        <div className="form-group">
          <label className="form-label">Телефон</label>
          <p>{client.phone || 'Не указан'}</p>
        </div>
        <div className="form-group">
          <label className="form-label">Email</label>
          <p>{client.email || 'Не указан'}</p>
        </div>
        <div className="form-group">
          <label className="form-label">Заметки</label>
          <p>{client.notes || 'Заметок пока нет'}</p>
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onClose}>
            Закрыть
          </button>
          <button className="btn btn-outline" onClick={onBook}>
            <CalendarDays size={16} />
            Записать
          </button>
          <button className="btn btn-primary" onClick={onEdit}>
            <Pencil size={16} />
            Редактировать
          </button>
        </div>
      </div>
    </div>
  )
}