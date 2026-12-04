/**
 * Small JPEG copies for the result grid, made on demand. Showing originals would make the
 * browser hold a full-size decode of every visible photo; a 12-megapixel photo alone is ~48 MB.
 */
const HEIGHT = 320
const cache = new Map<File, Promise<string>>()

async function make(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file, {
    resizeHeight: HEIGHT,
    resizeQuality: 'medium',
    imageOrientation: 'from-image',
  })
  let w = bitmap.width
  let h = bitmap.height
  if (h > HEIGHT) {
    // The browser ignored the resize option.
    w = Math.round((w * HEIGHT) / h)
    h = HEIGHT
  }
  const canvas = new OffscreenCanvas(w, h)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 })
  return URL.createObjectURL(blob)
}

export function thumbnail(file: File): Promise<string> {
  let url = cache.get(file)
  if (!url) {
    url = make(file)
    cache.set(file, url)
    url.catch(() => cache.delete(file))
  }
  return url
}

export function clearThumbnails(): void {
  for (const url of cache.values()) url.then(URL.revokeObjectURL, () => {})
  cache.clear()
}
