import { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { Box, Stack, Button, CssBaseline, ThemeProvider, createTheme, Typography, IconButton, alpha, LinearProgress, Chip, Snackbar, Slide, Alert, Link, Dialog, DialogTitle, DialogContent, DialogActions } from '@mui/material'
import { Upload, DarkMode, LightMode, ImageOutlined } from '@mui/icons-material'
import GoogleAds from '../components/GoogleAds'
import FileList from '../components/converter/FileList'
import BottomBar from '../components/converter/BottomBar'
import PreviewModal from '../components/converter/PreviewModal'
import AuthButton from '../components/AuthButton'
import UpgradeDialog from '../components/UpgradeDialog'
import ProCheckout from '../components/ProCheckout'
import CancelPlanDialog from '../components/CancelPlanDialog'
import ChangePlanDialog from '../components/ChangePlanDialog'
import ApiKeyDialog from '../components/ApiKeyDialog'
import { track, getSessionId, LOSSLESS_FORMATS, getInputFiles, clearConversionState, isSameFile, isHeic, plural } from '../utils'
import { getIdToken } from 'firebase/auth'
import useLocalStorage from '../hooks/useLocalStorage'
import useUserSettings from '../hooks/useUserSettings'
import { cancelSubscription } from '../services/payments'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import useAuth, { getMaxBytes, PLANS, FREE_MAX_QUALITY, FREE_BATCH_LIMIT } from '../hooks/useAuth'
const API_URL = `${import.meta.env.VITE_API_URL}/api/image/converter`
const requestStateEnum = { none: 0, loading: 1, done: 2, error: 3, stillLoading: 4 }
const MAX_DIM = 4096

const parseHash = () => {
  const params = new URLSearchParams(window.location.hash.slice(1))
  return {
    format: params.get('format') || null,
    quality: params.has('q') ? parseFloat(params.get('q')) / 100 : null,
    stripExif: params.has('stripExif') ? params.get('stripExif') !== 'false' : null
  }
}

const compressToLimit = async (file, maxBytes) => {
  const bitmap = await createImageBitmap(file)
  let width = bitmap.width, height = bitmap.height
  bitmap.close()
  const needsResize = width > MAX_DIM || height > MAX_DIM
  if (!needsResize && file.size <= maxBytes) return file
  if (needsResize) {
    const ratio = Math.min(MAX_DIM / width, MAX_DIM / height)
    width = Math.round(width * ratio); height = Math.round(height * ratio)
  }
  const originalBitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let scale = 1
  while (scale >= 0.1) {
    canvas.width = Math.round(width * scale); canvas.height = Math.round(height * scale)
    ctx.drawImage(originalBitmap, 0, 0, canvas.width, canvas.height)
    let quality = 0.9
    while (quality >= 0.1) {
      const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality))
      if (blob && blob.size <= maxBytes) {
        originalBitmap.close()
        return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg', lastModified: file.lastModified })
      }
      quality = parseFloat((quality - 0.1).toFixed(1))
    }
    scale = parseFloat((scale - 0.1).toFixed(1))
  }
  originalBitmap.close()
  return null
}

export default function Main () {
  const [darkMode, setDarkMode] = useLocalStorage('darkMode', () => window.matchMedia('(prefers-color-scheme: dark)').matches)

  const hashDefaults = useMemo(() => parseHash(), [])

  const theme = useMemo(() => createTheme({
    palette: {
      mode: darkMode ? 'dark' : 'light',
      primary: { main: '#0ea5e9' },
      secondary: { main: '#0ea5e9' },
      background: {
        default: darkMode ? '#0c0e12' : '#f0f2f5',
        paper: darkMode ? '#161a22' : '#ffffff'
      },
      divider: darkMode ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)',
      text: {
        primary: darkMode ? '#e2e8f0' : '#0f172a',
        secondary: darkMode ? '#64748b' : '#64748b'
      }
    },
    shape: { borderRadius: 8 },
    typography: { fontFamily: '"Inter", system-ui, sans-serif' },
    components: {
      MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, letterSpacing: 0 } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } }
    }
  }), [darkMode])

  const [files, setFiles] = useState([])
  const fileInputRef = useRef()
  useEffect(() => {
    const save = async () => {
      try {
        const serializable = await Promise.all(files.map(async f => {
          const obj = { name: f.name, size: f.size, type: f.type, lastModified: f.lastModified, newName: f.newName, outputFormat: f.outputFormat, conversionMs: f.conversionMs, overrideFormat: f.overrideFormat, error: f.error, downloable: f.downloable }
          if (f.previewUrl) { obj._previewB64 = f.previewUrl }
          if (f.fileconverted) {
            try {
              const ab = await f.fileconverted.arrayBuffer()
              const bytes = new Uint8Array(ab)
              let binary = ''
              for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
              obj._convertedB64 = `data:${f.fileconverted.type};base64,${btoa(binary)}`
              obj._convertedType = f.fileconverted.type
            } catch {}
          }
          return obj
        }))
        sessionStorage.setItem('files', JSON.stringify(serializable))
      } catch {}
    }
    save()
  }, [files])
  const filesRef = useRef(files)
  useEffect(() => { filesRef.current = files }, [files])
  const listRef = useRef()
  const [requestState, setRequestState] = useState(requestStateEnum.none)
  const [dragOver, setDragOver] = useState(false)
  const [undoRemove, setUndoRemove] = useState(null)
  const [filenameTemplate, setFilenameTemplate] = useLocalStorage('filenameTemplate', '{name}')
  const [viewMode, setViewMode] = useLocalStorage('viewMode', 'grid')
  const [bgColor, setBgColor] = useLocalStorage('bgColor', '#ffffff')
  const [preview, setPreview] = useState(null)
  const [format, setFormat] = useState(() => hashDefaults.format || localStorage.getItem('format') || 'webp')
  const getQualityForFormat = useCallback((fmt) => {
    const stored = localStorage.getItem(`quality_${fmt}`)
    return stored ? parseFloat(stored) : 0.85
  }, [])
  const [quality, setQuality] = useState(() => hashDefaults.quality ?? getQualityForFormat(hashDefaults.format || localStorage.getItem('format') || 'webp'))
  const [addingFiles, setAddingFiles] = useState(false)
  const [autoConvert, setAutoConvert] = useLocalStorage('autoConvert', false)
  const [stripMeta, setStripMeta] = useLocalStorage('stripMeta', hashDefaults.stripExif ?? false)
  const [resize, setResize] = useState({ w: '', h: '', lock: true })
  const { user, signIn, signOut, plan, isPro, planLoading, planExpiring, setPlanExpiring } = useAuth()

  useUserSettings(
    user,
    { format, quality, filenameTemplate, bgColor, autoConvert, stripMeta },
    { format: setFormat, quality: setQuality, filenameTemplate: setFilenameTemplate, bgColor: setBgColor, autoConvert: setAutoConvert, stripMeta: setStripMeta }
  )
  const [upgradeDialog, setUpgradeDialog] = useState(false)
  const [upgradeReason, setUpgradeReason] = useState(null)

  const openUpgradeDialog = useCallback((reason = null) => { setUpgradeReason(reason); setUpgradeDialog(true) }, [])
  const [proCheckout, setProCheckout] = useState(false)
  const [checkoutPlan, setCheckoutPlan] = useState('pro')
  const [cancelDialog, setCancelDialog] = useState(false)
  const [changePlanDialog, setChangePlanDialog] = useState(false)
  const [apiKeyDialog, setApiKeyDialog] = useState(false)
  const [limitDialog, setLimitDialog] = useState(null)
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'warning' })
  const snackQueueRef = useRef([])
  const [selected, setSelected] = useState(new Set())
  const [selectMode, setSelectMode] = useState(false)
  const showSnackbar = useCallback((msg, severity = 'warning') => {
    const item = { message: msg, severity }
    setSnackbar(prev => {
      if (!prev.open && snackQueueRef.current.length === 0) return { ...item, open: true }
      snackQueueRef.current = [...snackQueueRef.current, item]
      return prev
    })
  }, [])

  useEffect(() => { setQuality(q => !isPro ? Math.min(q, FREE_MAX_QUALITY) : q) }, [isPro])
  useEffect(() => { setQuality(getQualityForFormat(format)) }, [format])
  useEffect(() => { localStorage.setItem('format', format) }, [format])
  useEffect(() => { localStorage.setItem(`quality_${format}`, quality) }, [quality, format])

  useEffect(() => {
    const lossless = LOSSLESS_FORMATS.includes(format)
    const q = lossless ? '' : `&q=${Math.round(quality * 100)}`
    const s = format === 'jpeg' && !stripMeta ? '&stripExif=false' : ''
    window.history.replaceState(null, '', `#format=${format}${q}${s}`)
  }, [format, quality, stripMeta])

  const isLoading = (state) => state === requestStateEnum.loading || state === requestStateEnum.stillLoading

  useEffect(() => {
    const loading = isLoading(requestState)
    const pending = files.filter(f => !f.fileconverted && !f.error).length
    if (loading) {
      document.title = `(${pending} converting...) Image Converter`
    } else if (requestState === requestStateEnum.done) {
      document.title = '✅ Image Converter'
      const t = setTimeout(() => { document.title = 'Image Converter' }, 3000)
      return () => clearTimeout(t)
    } else {
      document.title = 'Image Converter'
    }
  }, [requestState, files])

  useEffect(() => {
    if (requestState !== requestStateEnum.done) return
    if (!('Notification' in window)) return
    if (Notification.permission !== 'granted') { Notification.requestPermission(); return }
    const notification = new Notification('Conversion finished', {
      body: `Your files have been converted${files.every(item => item.downloable) ? '' : ', some files may have errors'}`,
      tag: 'convertion', timestamp: Date.now()
    })
    notification.addEventListener('click', () => { window.focus(); notification.close() })
    const t = setTimeout(() => notification.close(), 5000)
    return () => clearTimeout(t)
  }, [requestState, files])

  const convert = useCallback(async (filesToConvert) => {
    if (!Array.isArray(filesToConvert)) filesToConvert = filesRef.current
    const sessionId = getSessionId()
    const idToken = user ? await getIdToken(user) : null
    const pending = filesToConvert.filter(item => !item.fileconverted && !item.error)
    const effectiveQuality = !isPro ? Math.min(quality, FREE_MAX_QUALITY) : quality
    track('conversion_start', { files: pending.length, sessionId })
    setRequestState(requestStateEnum.loading)
    document.body.style.cursor = 'wait'
    const temp = [...filesToConvert]
    const promises = []
    for (const item of temp) {
      if (item.fileconverted || item.error) continue
      item.progress = 0
      item._convStart = Date.now()
      const promise = new Promise((resolve, reject) => {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 60000)
        const formData = new FormData()
        formData.append('image', item)
        const fileFormat = item.overrideFormat || format
        const fileQuality = item.overrideQuality ?? (item.overrideFormat ? getQualityForFormat(item.overrideFormat) : effectiveQuality)
        const fileLossless = LOSSLESS_FORMATS.includes(fileFormat)
        const paramObj = { format: fileFormat, ...(fileLossless ? {} : { quality: fileQuality }), ...(!stripMeta ? { stripExif: false } : {}), ...(resize.w ? { width: resize.w } : {}), ...(resize.h ? { height: resize.h } : {}), ...(!fileLossless ? { bg: bgColor.replace('#', '') } : {}) }
        const params = new URLSearchParams(paramObj)
        fetch(`${API_URL}?${params.toString()}`, { method: 'POST', body: formData, signal: controller.signal, headers: { 'X-Session-Id': getSessionId(), ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) } })
          // eslint-disable-next-line no-extra-semi
          .then(async (res) => {
            if (!res.ok) {
              const err = await res.json()
              if (res.status === 429) { throw new Error('Rate limit reached') }
              throw new Error(err.message || 'Server error')
            }
            const reader = res.body.getReader()
            const decoder = new TextDecoder()
            let buffer = '', currentEvent = '', base64Chunks = ''
            while (true) {
              const { done, value } = await reader.read()
              if (done) break
              buffer += decoder.decode(value, { stream: true })
              const lines = buffer.split('\n')
              buffer = lines.pop()
              for (const line of lines) {
                if (line.startsWith('event:')) {
                  currentEvent = line.slice(6).trim()
                } else if (line.startsWith('data:')) {
                  const data = line.slice(5).trim()
                  if (currentEvent === 'progress') { item.progress = parseInt(data); setFiles(prev => [...prev]) }
                  else if (currentEvent === 'chunk') { base64Chunks += data }
                  else if (currentEvent === 'done') {
                    const blob = await fetch(`data:image/${data};base64,${base64Chunks}`).then(r => r.blob()) // nosec - data URI constructed from server-controlled base64, not user input
                    item.fileconverted = blob; item.downloable = true; item.progress = 100; item.outputFormat = data; item.conversionMs = Date.now() - (item._convStart || Date.now())
                    if (item.convertedUrl) URL.revokeObjectURL(item.convertedUrl)
                    item.convertedUrl = URL.createObjectURL(blob)
                    base64Chunks = ''; setFiles(prev => [...prev]); resolve(item)
                  } else if (currentEvent === 'error') { throw new Error(data) }
                }
              }
            }
          })
          .catch((error) => {
            const msg = error.name === 'AbortError' ? 'Request timed out' : (error.message || 'Network error')
            item.error = msg
            track('conversion_error', { error: msg }); setFiles(prev => [...prev]); reject(msg)
          })
          .finally(() => clearTimeout(timeout))
      })
      promises.push(promise)
    }
    const timeOut = setTimeout(() => {
      setRequestState(requestStateEnum.stillLoading)
      showSnackbar('Service is slow — it may be waking up. Please wait or cancel.', 'warning')
    }, 30000)
    const toConvert = temp.filter(f => !f.error)
    let snackMsg = null, snackSeverity = 'success'
    Promise.allSettled(promises).then((values) => {
      const convertedCount2 = values.filter(v => v.status === 'fulfilled').length
      if (convertedCount2 > 0) track('convert_image', { convertedFiles: convertedCount2, totalFiles: promises.length, sessionId: getSessionId() })
      else track('convert_image_error', { convertedFiles: 0, totalFiles: promises.length, sessionId: getSessionId() })
      if (toConvert.length > 0) {
        const done = toConvert.filter(f => f.downloable)
        const hasOtherErrors = toConvert.some(f => f.error)
        snackMsg = done.length === toConvert.length
          ? `${plural(done.length, 'file')} converted!`
          : hasOtherErrors
            ? 'Conversion done — some files had errors.'
            : `${plural(done.length, 'file')} converted!`
        snackSeverity = done.length > 0 ? 'success' : 'warning'
      }
    }).finally(() => {
      clearTimeout(timeOut); document.body.style.cursor = 'auto'
      setRequestState(requestStateEnum.done)
      if (snackMsg) showSnackbar(snackMsg, snackSeverity)
      const t = setTimeout(() => setRequestState(requestStateEnum.none), 3000)
      return () => clearTimeout(t)
    })
  }, [format, quality, stripMeta, resize, bgColor, showSnackbar, isPro, user])

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Enter' && !e.target.matches('input, textarea')) {
        const pending = files.filter(f => !f.fileconverted && !f.error)
        const loading = isLoading(requestState)
        if (pending.length > 0 && !loading) convert()
      }
      if ((e.key === 'd' || e.key === 'D') && e.ctrlKey && e.shiftKey) {
        if (files.filter(f => f.fileconverted && f.downloable).length >= 2) document.getElementById('bulk-download-btn')?.click()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [files, requestState, convert])

  const finalizeAddFiles = useCallback(async (temp, source) => {
    const maxBytes = getMaxBytes(plan)
    const compressed = await Promise.all(temp.map(async (f) => {
      if (f.fileconverted || isPro || (maxBytes && f.size <= maxBytes)) return f
      const result = await compressToLimit(f, maxBytes)
      if (!result) { showSnackbar(`Could not compress ${f.name} to fit plan limit`, 'warning'); return null }
      result.previewUrl = f.previewUrl || URL.createObjectURL(result); result.wasCompressed = true
      return result
    }))
    const validCompressed = compressed.filter(Boolean)
    const compressedCount = compressed.filter(f => f?.wasCompressed).length
    const heicCount = validCompressed.filter(f => f?.wasHeic).length
    if (compressedCount > 0) showSnackbar(`${plural(compressedCount, 'file')} compressed to fit under ${PLANS[plan]?.maxBytesLabel ?? '2MB'}`, 'info')
    if (heicCount > 0) showSnackbar(`${plural(heicCount, 'HEIC file')} converted to JPEG for compatibility`, 'info')
    track('file_added', { count: validCompressed.length, source, sessionId: getSessionId() })
    if (heicCount > 0) track('heic_converted', { count: heicCount })
    if (compressedCount > 0) track('file_compressed', { count: compressedCount })
    validCompressed.forEach(f => { if (!f.previewUrl) f.previewUrl = URL.createObjectURL(f) })
    setFiles([...validCompressed])
    setAddingFiles(false)
    if (autoConvert) convert(validCompressed)
    listRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }, [autoConvert, convert, showSnackbar, plan])

  const addFiles = useCallback(async (inputFiles, source = 'browse') => {
    const maxBytes = getMaxBytes(plan)
    if (undoRemoveRef.current) { clearTimeout(undoRemoveRef.current.timer); setUndoRemove(null) }
    setAddingFiles(true)
    try {
      const processed = await Promise.all(inputFiles.map(async (f) => {
        if (isHeic(f)) {
          try {
            const libheif = await import('libheif-js')
            const decoder = new libheif.HeifDecoder()
            const arrayBuffer = await f.arrayBuffer()
            const data = decoder.decode(new Uint8Array(arrayBuffer))
            if (!data || data.length === 0) throw new Error('No images decoded')
            const image = data[0]
            const width = image.get_width(), height = image.get_height()
            const canvas = document.createElement('canvas')
            canvas.width = width; canvas.height = height
            const ctx = canvas.getContext('2d')
            const imageData = ctx.createImageData(width, height)
            await new Promise((res, rej) => image.display(imageData, (result) => result ? res() : rej(new Error('Display failed'))))
            ctx.putImageData(imageData, 0, 0)
            const jpeg = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/jpeg', 0.9))
            const converted = new File([jpeg], f.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' })
            converted.previewUrl = URL.createObjectURL(jpeg); converted.wasHeic = true
            return converted
          } catch (e) {
            console.error('HEIC conversion error:', e)
            showSnackbar(`Could not load HEIC file: ${f.name}`, 'error')
            return null
          }
        }
        return f
      }))
      const valid = processed.filter(Boolean)
      fileInputRef.current.value = ''
      const currentFiles = filesRef.current
      const dupeAgainstExisting = valid.filter(v => currentFiles.some(f => isSameFile(f, v)))
      const uniqueValid = valid.filter((v, i) => !valid.slice(0, i).some(u => isSameFile(u, v)))
      const newFiles = uniqueValid.filter(v => !currentFiles.some(f => isSameFile(f, v)))
      if (newFiles.length === 0) { showSnackbar(dupeAgainstExisting.length > 0 ? 'File already exists' : 'No new files to add', 'warning'); setAddingFiles(false); return }
      const temp = [...newFiles, ...currentFiles]
      const pendingTemp = temp.filter(item => !item.fileconverted)
      if (!isPro && pendingTemp.length > FREE_BATCH_LIMIT) {
        const capped = [...temp.filter(f => f.fileconverted), ...pendingTemp.slice(0, FREE_BATCH_LIMIT)]
        const removed = pendingTemp.slice(FREE_BATCH_LIMIT)
        setLimitDialog({ source, temp: capped, removedCount: removed.length, removedNames: removed.map(f => f.name), pendingLimit: FREE_BATCH_LIMIT })
        return
      }
      await finalizeAddFiles(temp, source)
    } catch {
      setAddingFiles(false)
    }
  }, [fileInputRef, finalizeAddFiles, showSnackbar, plan, isPro, openUpgradeDialog])

  const handleLimitKeep = () => {
    setLimitDialog(null)
    setAddingFiles(false)
  }

  const handleLimitReplace = useCallback(() => {
    const { temp, source } = limitDialog
    setLimitDialog(null)
    finalizeAddFiles(temp, source)
  }, [limitDialog, finalizeAddFiles])

  useEffect(() => {
    const handlePaste = (e) => {
      const imageFiles = Array.from(e.clipboardData?.items || [])
        .filter(i => i.type.startsWith('image/')).map(i => i.getAsFile()).filter(Boolean)
      if (imageFiles.length > 0) addFiles(imageFiles, 'paste')
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [addFiles])

  const retryFile = useCallback((index) => {
    setFiles(prev => {
      const temp = [...prev]
      clearConversionState(temp[index])
      delete temp[index].error
      return temp
    })
  }, [])

  const removeFile = useCallback((index) => {
    setFiles(prev => {
      const file = prev[index]
      setUndoRemove({ file, index, timer: setTimeout(() => {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl)
        if (file.convertedUrl) URL.revokeObjectURL(file.convertedUrl)
        setUndoRemove(null)
      }, 5000) })
      return prev.filter((_, i) => i !== index)
    })
  }, [])

  const handleUndoRemove = useCallback(() => {
    if (!undoRemove) return
    clearTimeout(undoRemove.timer)
    setFiles(prev => {
      const next = [...prev]
      next.splice(undoRemove.index, 0, undoRemove.file)
      return next
    })
    setUndoRemove(null)
  }, [undoRemove])

  const undoRemoveRef = useRef(null)
  useEffect(() => { undoRemoveRef.current = undoRemove }, [undoRemove])

  const reconvertAll = useCallback((overrideFormat, overrideQuality) => {
    const updated = filesRef.current.map(f => {
      clearConversionState(f)
      if (overrideFormat !== undefined) f.overrideFormat = overrideFormat
      else delete f.overrideFormat
      if (overrideQuality !== undefined) f.overrideQuality = overrideQuality
      else delete f.overrideQuality
      return f
    })
    setFiles(updated)
    convert(updated)
  }, [convert])

  useEffect(() => {
    if (!preview) return
    const previewFiles = files.filter(f => f.convertedUrl || f.previewUrl)
    const handleArrow = (e) => {
      if (e.key === 'Escape') { setPreview(null); return }
      const idx = previewFiles.indexOf(preview)
      if (e.key === 'ArrowRight' && idx < previewFiles.length - 1) setPreview(previewFiles[idx + 1])
      if (e.key === 'ArrowLeft' && idx > 0) setPreview(previewFiles[idx - 1])
    }
    window.addEventListener('keydown', handleArrow)
    return () => window.removeEventListener('keydown', handleArrow)
  }, [preview, files])

  const loading = isLoading(requestState)
  const pendingCount = files.filter(f => !f.fileconverted && !f.error).length
  const convertedCount = files.filter(f => f.fileconverted).length
  const overallProgress = useMemo(() => {
    const converting = files.filter(f => !f.fileconverted && !f.error)
    if (!loading || converting.length === 0) return 0
    return Math.round(converting.reduce((sum, f) => sum + (f.progress || 0), 0) / converting.length)
  }, [files, loading])

  return (
    <>
      <Box sx={{ '@keyframes pulse': { '0%,100%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(14,165,233,0.4)' }, '50%': { transform: 'scale(1.02)', boxShadow: '0 0 0 6px rgba(14,165,233,0)' } }, '@keyframes shimmer': { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } } }} />
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Stack maxWidth='100dvw' height='100dvh' sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', bgcolor: 'background.default' }}>

          <Box component='header' sx={{ flexShrink: 0, borderBottom: 1, borderColor: 'divider', backgroundColor: alpha(theme.palette.background.default, 0.9), backdropFilter: 'blur(20px)', position: 'sticky', top: 0, zIndex: 10 }}>
            <Stack direction='row' alignItems='center' justifyContent='space-between' px={3} py={1}>
              <Stack direction='row' alignItems='center' gap={1.5}>
                <Box sx={{ width: 30, height: 30, borderRadius: 1.5, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ImageOutlined sx={{ color: '#fff', fontSize: 16 }} />
                </Box>
                <Stack direction='row' alignItems='baseline' gap={0.75}>
                  <Typography fontWeight={700} fontSize={14} letterSpacing={-0.2} color='text.primary'>Image Converter</Typography>
                  <Typography fontSize={11} color='text.secondary' sx={{ display: { xs: 'none', sm: 'block' } }}>WebP · PNG · JPEG · GIF · BMP · HEIC</Typography>
                </Stack>
              </Stack>
              <Stack direction='row' alignItems='center' gap={0.5}>
                <AuthButton user={user} signIn={signIn} signOut={signOut} isPro={isPro} plan={plan} planLoading={planLoading} planExpiring={planExpiring} onCancelPlan={() => setCancelDialog(true)} onChangePlan={() => setChangePlanDialog(true)} onUpgrade={() => openUpgradeDialog()} onApiKey={() => setApiKeyDialog(true)} />
                <IconButton onClick={() => setDarkMode(d => !d)} size='small' sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}>
                  {darkMode ? <LightMode sx={{ fontSize: 16 }} /> : <DarkMode sx={{ fontSize: 16 }} />}
                </IconButton>
              </Stack>
            </Stack>
            {addingFiles && <LinearProgress sx={{ height: 2 }} />}
          </Box>

          <input type='file' accept='image/*,.heic,.heif' multiple id='input-file'
            onChange={(e) => addFiles(getInputFiles(e))} ref={fileInputRef} style={{ display: 'none' }} />

          {dragOver && files.length > 0 && (
            <Box sx={{ position: 'fixed', inset: 0, zIndex: 9999, backgroundColor: alpha(theme.palette.background.default, 0.85), backdropFilter: 'blur(8px)', border: '2px dashed', borderColor: 'primary.main', pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Stack alignItems='center' gap={1.5}>
                <Box sx={{ width: 56, height: 56, borderRadius: 2, border: '1.5px solid', borderColor: 'primary.main', backgroundColor: alpha(theme.palette.primary.main, 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Upload sx={{ fontSize: 28, color: 'primary.main' }} />
                </Box>
                <Typography fontSize={15} fontWeight={600} color='primary'>Drop to add images</Typography>
              </Stack>
            </Box>
          )}

          <Box display={{ xs: 'flex', lg: 'none' }} justifyContent='center' sx={{ flexShrink: 0, px: 2, pt: 1 }}>
            {!isPro && <GoogleAds adSlot='1558281832' />}
          </Box>

          <Box component='main' display='flex' flex={1} sx={{ minHeight: 0, backgroundImage: theme.palette.mode === 'dark' ? 'radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)' : 'radial-gradient(circle, rgba(0,0,0,0.06) 1px, transparent 1px)', backgroundSize: '20px 20px' }}>
            <Box display={{ xs: 'none', lg: 'flex' }} alignItems='flex-start' justifyContent='center' sx={{ width: 280, flexShrink: 0 }} className='ad-wrapper'>
              {!isPro && <GoogleAds adSlot='1558281832' />}
            </Box>
            <Box flex={1} display='flex' flexDirection='column' minWidth={0} sx={{ overflowY: 'auto', minHeight: 0 }} ref={listRef}>

              <FileList files={[files, setFiles]} inputRef={fileInputRef} addFiles={addFiles} loading={loading}
                onRetry={retryFile} onPreview={setPreview} onConvert={(f) => { clearConversionState(f); setFiles(prev => [...prev]); convert([f]) }}
                onRemove={removeFile} filenameTemplate={filenameTemplate} viewMode={viewMode} setViewMode={setViewMode}
                selected={selected} setSelected={setSelected} selectMode={selectMode} setSelectMode={setSelectMode}
                isPro={isPro} onUpgrade={openUpgradeDialog} />
            </Box>
            <Box display={{ xs: 'none', lg: 'flex' }} alignItems='flex-start' justifyContent='center' sx={{ width: 280, flexShrink: 0 }} className='ad-wrapper'>
              {!isPro && <GoogleAds adSlot='5292510382' />}
            </Box>
          </Box>

          <BottomBar files={[files, setFiles]} inputRef={fileInputRef} addFiles={addFiles} converter={convert}
            loading={loading} onDragOver={setDragOver} convertedCount={convertedCount}
            totalCount={files.filter(f => !f.error).length} format={format} setFormat={setFormat}
            quality={quality} setQuality={setQuality} addingFiles={addingFiles} pendingCount={pendingCount}
            overallProgress={overallProgress} autoConvert={autoConvert} setAutoConvert={setAutoConvert}
            stripMeta={stripMeta} setStripMeta={setStripMeta} resize={resize} setResize={setResize}
            reconvertAll={reconvertAll} filenameTemplate={filenameTemplate} setFilenameTemplate={setFilenameTemplate}
            viewMode={viewMode} setViewMode={setViewMode} bgColor={bgColor} setBgColor={setBgColor}
            selected={selected} selectMode={selectMode} isPro={isPro} onUpgrade={() => openUpgradeDialog()} />

          <Box component='footer' sx={{ flexShrink: 0, borderTop: 1, borderColor: 'divider', display: { xs: 'none', sm: 'block' } }}>
            <Typography variant='caption' color='text.disabled' textAlign='center' display='block' py={0.75}>
              Made with ❤️ by{' '}
              <Link href='https://twozer00.dev' target='_blank' rel='noreferrer' color='inherit' underline='hover'><strong>TwoZer00</strong></Link>
              {' '}· {new Date().getFullYear()}
            </Typography>
          </Box>

          <Snackbar
            open={snackbar.open}
            autoHideDuration={4000}
            onClose={(_, reason) => { if (reason !== 'clickaway') setSnackbar(s => ({ ...s, open: false })) }}
            TransitionProps={{ onExited: () => {
              if (snackQueueRef.current.length > 0) {
                const [next, ...rest] = snackQueueRef.current
                snackQueueRef.current = rest
                setSnackbar({ ...next, open: true })
              }
            }}}
            anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
            TransitionComponent={Slide}
          >
            <Alert severity={snackbar.severity} variant='filled' onClose={() => setSnackbar(s => ({ ...s, open: false }))}>
              {snackbar.message}
            </Alert>
          </Snackbar>
          <Snackbar open={Boolean(undoRemove)} autoHideDuration={5000} onClose={() => { clearTimeout(undoRemove?.timer); setUndoRemove(null) }} anchorOrigin={{ vertical: 'top', horizontal: 'center' }} TransitionComponent={Slide}>
            <Alert severity='info' variant='filled' action={<Button color='inherit' size='small' onClick={handleUndoRemove}>Undo</Button>} onClose={() => { clearTimeout(undoRemove?.timer); setUndoRemove(null) }}>
              File removed
            </Alert>
          </Snackbar>

        </Stack>

        <UpgradeDialog open={upgradeDialog} onClose={() => setUpgradeDialog(false)}
          onSignIn={() => {
            setUpgradeDialog(false)
            signIn().then(() => {
              setUpgradeReason(null)
            }).catch(() => {})
          }}
          onUpgrade={(plan) => { setCheckoutPlan(plan); setUpgradeDialog(false); setProCheckout(true) }}
          isGuest={!user} reason={upgradeReason} />

        {user && proCheckout && <ProCheckout open={proCheckout} onClose={() => setProCheckout(false)} user={user} plan={checkoutPlan}
          onSuccess={(confirmedPlan) => { setProCheckout(false); setPlanExpiring(false); showSnackbar(`Subscribed to ${PLANS[confirmedPlan ?? checkoutPlan]?.label ?? checkoutPlan} plan!`, 'success'); if (filesRef.current.filter(f => !f.fileconverted && !f.error).length > 0) convert() }} />}

        <CancelPlanDialog open={cancelDialog} onClose={() => setCancelDialog(false)} plan={plan}
          onConfirm={async () => {
            const [snap, idToken] = await Promise.all([getDoc(doc(db, 'users', user.uid)), getIdToken(user)])
            const subscriptionId = snap.data()?.subscriptionId ?? snap.data()?.stripeSubscriptionId
            const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            await setDoc(doc(db, 'users', user.uid), { plan: 'free', lastPlan: plan, proExpiresAt: expiresAt, subscriptionId: null, stripeSubscriptionId: null }, { merge: true })
            if (subscriptionId) await cancelSubscription(subscriptionId, idToken)
            await user.getIdToken(true)
            setCancelDialog(false)
            showSnackbar('Plan cancelled — you keep access until ' + new Date(expiresAt).toLocaleDateString(), 'info')
          }} />

        {user && changePlanDialog && (
          <ChangePlanDialog open={changePlanDialog} onClose={() => setChangePlanDialog(false)}
            user={user} currentPlan={plan}
            onSuccess={(newPlan) => { setChangePlanDialog(false); showSnackbar(`Switched to ${PLANS[newPlan]?.label ?? newPlan} plan`, 'success') }} />
        )}

        {user && plan === 'power' && apiKeyDialog && (
          <ApiKeyDialog open={apiKeyDialog} onClose={() => setApiKeyDialog(false)} user={user} />
        )}

        {limitDialog && (
          <Dialog open onClose={handleLimitReplace} PaperProps={{ sx: { borderRadius: 3, minWidth: 300, maxWidth: 360 } }}>
            <DialogTitle sx={{ pb: 1 }}>
              <Typography fontWeight={600} fontSize={14}>File limit reached</Typography>
            </DialogTitle>
            <DialogContent sx={{ pt: '0 !important', pb: 1 }}>
              <Typography variant='body2' color='text.secondary' fontSize={13} mb={1.5}>
                Only {limitDialog.pendingLimit} pending files allowed{!user ? ' for guests' : ' on the free plan'}. These {plural(limitDialog.removedCount, 'file')} dropped:
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {limitDialog.removedNames.map(name => (
                  <Typography key={name} fontSize={12} fontWeight={500} noWrap sx={{ px: 1, py: 0.5, borderRadius: 1.5, bgcolor: 'action.hover' }}>{name}</Typography>
                ))}
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
              <Button onClick={handleLimitKeep} size='small' variant='outlined' disableElevation fullWidth sx={{ borderRadius: 2, fontSize: 12 }}>Cancel</Button>
              <Button onClick={() => { handleLimitKeep(); openUpgradeDialog('batch') }} size='small' variant='outlined' color='primary' disableElevation fullWidth sx={{ borderRadius: 2, fontSize: 12 }}>Upgrade</Button>
              <Button onClick={handleLimitReplace} size='small' variant='contained' disableElevation fullWidth sx={{ borderRadius: 2, fontSize: 12 }}>OK</Button>
            </DialogActions>
          </Dialog>
        )}
        {preview && (() => {
          const previewFiles = files.filter(f => f.convertedUrl || f.previewUrl)
          const idx = previewFiles.indexOf(preview)
          return (
            <PreviewModal file={preview} idx={idx} total={previewFiles.length}
              onClose={() => setPreview(null)}
              onPrev={idx > 0 ? () => setPreview(previewFiles[idx - 1]) : null}
              onNext={idx < previewFiles.length - 1 ? () => setPreview(previewFiles[idx + 1]) : null} />
          )
        })()}
      </ThemeProvider>
    </>
  )
}
