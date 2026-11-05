export const track = (event, data) => { if (!import.meta.env.DEV) window.umami?.track(event, data) }

export const getSessionId = () => {
  let id = localStorage.getItem('sessionId')
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('sessionId', id) }
  return id
}

export const safeName = (name) =>
  name.replace(/[\\/<>*?|"]/g, '').replace(/\.\./g, '').replace(/^[\s.]+|[\s.]+$/g, '') || 'file'

export const getSize = (size) => {
  if (!size) return '—'
  const kb = size / 1024
  const mb = kb / 1024
  return mb > 1 ? `${mb.toFixed(2)} MB` : `${kb.toFixed(2)} KB`
}

export const FORMATS = ['webp', 'png', 'jpeg', 'gif', 'bmp']
export const LOSSLESS_FORMATS = ['png', 'gif', 'bmp']

const HEIC_RE = /\.(heic|heif)$/i
export const isImageFile = (f) => f.type.startsWith('image/') || HEIC_RE.test(f.name)
export const isHeic = (f) => HEIC_RE.test(f.name) || f.type === 'image/heic' || f.type === 'image/heif'

export const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`

export const getDropFiles = (e) => Array.from(e.dataTransfer.files).filter(isImageFile)
export const getInputFiles = (e) => Array.from(e.target.files).filter(isImageFile)

export const isSameFile = (a, b) => a.lastModified === b.lastModified && a.size === b.size && a.name === b.name

export const getSizeDiff = (original, converted) => Math.round((1 - converted.size / original.size) * 100)

export const applyFilenameTemplate = (file, index, template) => {
  const base = (file.newName || (file.name || '').replace(/\.[^.]+$/, ''))
  if (!template || template === '{name}') return base
  const now = new Date()
  const date = now.toISOString().slice(0, 10).replace(/-/g, '')
  const time = now.toTimeString().slice(0, 8).replace(/:/g, '')
  const ext = file.outputFormat || 'webp'
  const i = (index ?? 0) + 1
  return template
    .replace(/{name}/g, base)
    .replace(/{n4}/g, String(i).padStart(4, '0'))
    .replace(/{n3}/g, String(i).padStart(3, '0'))
    .replace(/{n}/g, String(i).padStart(2, '0'))
    .replace(/{date}/g, date)
    .replace(/{time}/g, time)
    .replace(/{ext}/g, ext)
}

export const getDownloadName = (file, index, template) =>
  safeName(applyFilenameTemplate(file, index, template)).replace(/[^a-zA-Z0-9._-]/g, '_') + `.${file.outputFormat || 'webp'}`

export const triggerDownload = (url, filename) => {
  const a = document.createElement('a')
  a.href = url; a.download = filename
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
}

export const clearConversionState = (f) => {
  delete f.fileconverted; delete f.downloable; delete f.convertedUrl
  delete f.progress; delete f.outputFormat; delete f.conversionMs; delete f._convStart
}
