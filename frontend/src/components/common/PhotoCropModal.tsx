import Cropper from 'react-easy-crop'
import type { Area, Point } from 'react-easy-crop'

interface Props {
  image: string
  crop: Point
  zoom: number
  uploading: boolean
  /** Пока область не выбрана, сохранять нечего — кнопка заблокирована. */
  croppedAreaPixels: Area | null
  onCropChange: (crop: Point) => void
  onZoomChange: (zoom: number) => void
  onCropComplete: (area: Area) => void
  /** Отмена обязана освободить blob-ссылку — это делает useClientActions. */
  onCancel: () => void
  onSave: () => void
}

/**
 * Кадрирование фотографии. Оверлей намеренно поверх остальных модалок
 * (z-index 1000): кроппер открывается из карточки клиента и должен быть выше неё.
 */
export default function PhotoCropModal({
  image,
  crop,
  zoom,
  uploading,
  croppedAreaPixels,
  onCropChange,
  onZoomChange,
  onCropComplete,
  onCancel,
  onSave,
}: Props) {
  return (
    <div
      className="modal-overlay active"
      style={{ zIndex: 1000 }}
      onClick={onCancel}
    >
      <div
        className="modal"
        style={{ maxWidth: 460 }}
        onClick={(event) => event.stopPropagation()}
      >
        <h2 className="modal-title">Настройка фотографии</h2>
        <p className="page-subtitle" style={{ marginBottom: 16 }}>
          Перемещай фотографию и настрой масштаб, чтобы выбрать нужную область.
        </p>
        <div style={{
          position: 'relative',
          width: '100%',
          height: 320,
          background: '#222',
          borderRadius: 12,
          overflow: 'hidden',
        }}>
          <Cropper
            image={image}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={onCropChange}
            onZoomChange={onZoomChange}
            onCropComplete={(_, areaPixels) => onCropComplete(areaPixels)}
          />
        </div>
        <div className="form-group" style={{ marginTop: 20 }}>
          <label className="form-label">Масштаб</label>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(event) => onZoomChange(Number(event.target.value))}
            style={{ width: '100%', accentColor: 'var(--primary)' }}
          />
        </div>
        <div className="modal-actions">
          <button className="btn btn-outline" disabled={uploading} onClick={onCancel}>
            Отмена
          </button>
          <button
            className="btn btn-primary"
            disabled={uploading || !croppedAreaPixels}
            onClick={onSave}
          >
            {uploading ? 'Сохранение...' : 'Сохранить фото'}
          </button>
        </div>
      </div>
    </div>
  )
}