import type { Area } from 'react-easy-crop'

/**
 * Cuts the chosen crop area out of the source image and returns a JPEG blob.
 * Moved verbatim from App.tsx; behaviour is unchanged.
 */
export async function getCroppedImage(imageSrc: string, pixelCrop: Area): Promise<Blob> {
  const image = new Image()
  image.src = imageSrc
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('Не удалось открыть изображение'))
  })
  const canvas = document.createElement('canvas')
  canvas.width = pixelCrop.width
  canvas.height = pixelCrop.height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Не удалось обработать изображение')
  }
  context.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  )
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('Ошибка кадрирования')),
      'image/jpeg',
      0.92
    )
  })
}