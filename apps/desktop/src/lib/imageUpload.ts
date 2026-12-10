export interface ImageUploadOptions {
  maxBytes?: number
  maxDimension?: number
  quality?: number
}

/**
 * Safely reads an image File from an <input type="file"> and downscales large
 * raster images so they never exceed localStorage quota or crash WebView2.
 */
export function readResizedImageFile(
  file: File,
  options: ImageUploadOptions = {}
): Promise<string> {
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024
  const maxDim = options.maxDimension ?? 512
  const quality = options.quality ?? 0.85

  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      const mb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10
      reject(new Error(`Image file is too large. Please choose an image under ${mb} MB.`))
      return
    }

    try {
      const reader = new FileReader()
      reader.onerror = () => {
        reject(new Error('Could not read the selected image file. Please try another PNG or JPG.'))
      }
      reader.onload = () => {
        try {
          const raw = typeof reader.result === 'string' ? reader.result : ''
          if (!raw) {
            reject(new Error('Selected image file was empty.'))
            return
          }
          if (file.type === 'image/svg+xml' || raw.length < 180_000) {
            resolve(raw)
            return
          }
          const img = new Image()
          img.onerror = () => resolve(raw)
          img.onload = () => {
            try {
              const scale = Math.min(1, maxDim / Math.max(img.width || maxDim, img.height || maxDim))
              const w = Math.max(1, Math.round((img.width || maxDim) * scale))
              const h = Math.max(1, Math.round((img.height || maxDim) * scale))
              const canvas = document.createElement('canvas')
              canvas.width = w
              canvas.height = h
              const ctx = canvas.getContext('2d')
              if (!ctx) {
                resolve(raw)
                return
              }
              ctx.drawImage(img, 0, 0, w, h)
              const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
              resolve(canvas.toDataURL(outputType, quality))
            } catch {
              resolve(raw)
            }
          }
          img.src = raw
        } catch {
          reject(new Error('Failed to process the selected image.'))
        }
      }
      reader.readAsDataURL(file)
    } catch {
      reject(new Error('Unable to open file reader for the selected image.'))
    }
  })
}
