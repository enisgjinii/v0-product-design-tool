/**
 * Client-side image compression — resizes large uploads to a max dimension
 * before storing as data URL. Prevents WebGL memory pressure (B4-03).
 */

const MAX_DIMENSION = 2048

export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    // Non-image files pass through as-is
    if (!file.type.startsWith("image/")) {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target?.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
      return
    }

    const reader = new FileReader()
    reader.onerror = reject
    reader.onload = (e) => {
      const src = e.target?.result as string
      const img = new Image()
      img.onload = () => {
        const { width, height } = img

        // Skip compression if already within bounds
        if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
          resolve(src)
          return
        }

        const scale = MAX_DIMENSION / Math.max(width, height)
        const targetW = Math.round(width * scale)
        const targetH = Math.round(height * scale)

        const canvas = document.createElement("canvas")
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          resolve(src)
          return
        }

        ctx.drawImage(img, 0, 0, targetW, targetH)

        // Use PNG for transparency support, JPEG for photos
        const hasAlpha = file.type === "image/png" || file.type === "image/webp"
        const mimeType = hasAlpha ? "image/png" : "image/jpeg"
        const quality = hasAlpha ? undefined : 0.92

        const compressed = canvas.toDataURL(mimeType, quality)
        resolve(compressed)
      }
      img.onerror = () => resolve(src) // fallback to original
      img.src = src
    }
    reader.readAsDataURL(file)
  })
}
