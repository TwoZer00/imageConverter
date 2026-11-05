import { PropTypes } from 'prop-types'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Stack, Button, Chip, Typography, IconButton, Menu, MenuItem, ListItemIcon, CircularProgress, Slider, LinearProgress, useTheme, alpha, SwipeableDrawer, Divider, TextField, FormControlLabel, Switch, Tooltip, Dialog, DialogTitle, DialogContent } from '@mui/material'
import { Delete, Upload, ErrorOutline, MoreVert, BoltRounded, ChecklistRtl, Rule, Tune, LockOutlined, LockOpenOutlined, RestartAlt, FileDownload, FileUpload, HelpOutline, Share, Close, StarOutlined } from '@mui/icons-material'
import ConfirmDialog from './ConfirmDialog'
import BulkDownload from './BulkDownload'
import { track, FORMATS, LOSSLESS_FORMATS, getDropFiles, triggerDownload } from '../../utils'
import { FREE_MAX_QUALITY } from '../../hooks/useAuth'

const SHORTCUTS = [
  ['↵ Enter', 'Convert pending files'],
  ['Ctrl+V', 'Paste image from clipboard'],
  ['Ctrl+Shift+D', 'Download all as ZIP'],
  ['Ctrl+C', 'Copy hovered file to clipboard'],
  ['Ctrl+,', 'Open / close settings'],
  ['?', 'Show this cheatsheet'],
  ['← →', 'Navigate preview'],
  ['Esc', 'Close preview'],
]

const BottomBar = ({ files, converter, loading, inputRef, addFiles, onDragOver, convertedCount, totalCount, format, setFormat, quality, setQuality, addingFiles, pendingCount, overallProgress, autoConvert, setAutoConvert, stripMeta, setStripMeta, resize, setResize, reconvertAll, filenameTemplate, setFilenameTemplate, viewMode, setViewMode, bgColor, setBgColor, selected, selectMode, isPro, onUpgrade }) => {
  const theme = useTheme()
  const [data, setData] = files
  const [anchorEl, setAnchorEl] = useState(null)
  const CONFIRM_CLOSED = { open: false, message: '', action: null }
  const [confirm, setConfirm] = useState(CONFIRM_CLOSED)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [reconvertDialog, setReconvertDialog] = useState(false)
  const [reconvertFmt, setReconvertFmt] = useState(null)
  const [reconvertQuality, setReconvertQuality] = useState(0.85)
  const settingsImportRef = useRef(null)
  const open = Boolean(anchorEl)
  const lossless = LOSSLESS_FORMATS.includes(format)

  const showConfirm = useCallback((message, action) => setConfirm({ open: true, message, action }), [])
  const handleConfirmClose = useCallback(() => setConfirm(CONFIRM_CLOSED), [])
  const handleConfirmOk = useCallback(() => { confirm.action?.(); setConfirm(CONFIRM_CLOSED) }, [confirm.action])

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const openShortcuts = useCallback(() => setShortcutsOpen(true), [])
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === ',' && e.ctrlKey) { e.preventDefault(); setSettingsOpen(v => !v) }
      if (e.key === '?') setShortcutsOpen(v => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onDragOverWindow = (e) => { e.preventDefault(); onDragOver?.(true) }
    const onDragLeaveWindow = (e) => { if (!e.relatedTarget) onDragOver?.(false) }
    const onDropWindow = (e) => {
      e.preventDefault(); onDragOver?.(false)
      addFiles(getDropFiles(e), 'drop')
    }
    if (data.length > 0) {
      window.addEventListener('dragover', onDragOverWindow)
      window.addEventListener('dragleave', onDragLeaveWindow)
      window.addEventListener('drop', onDropWindow)
    }
    return () => {
      window.removeEventListener('dragover', onDragOverWindow)
      window.removeEventListener('dragleave', onDragLeaveWindow)
      window.removeEventListener('drop', onDropWindow)
      onDragOver?.(false)
    }
  }, [data.length, addFiles, onDragOver])

  const handleResizeW = (val) => {
    const w = val.replace(/\D/g, '')
    if (resize.lock && w) setResize(r => ({ ...r, w, h: r._origRatio ? String(Math.round(parseInt(w) / r._origRatio)) : r.h }))
    else setResize(r => ({ ...r, w }))
  }
  const handleResizeH = (val) => {
    const h = val.replace(/\D/g, '')
    if (resize.lock && h) setResize(r => ({ ...r, h, w: r._origRatio ? String(Math.round(parseInt(h) * r._origRatio)) : r.w }))
    else setResize(r => ({ ...r, h }))
  }

  const clearFiles = (filter, label) => {
    showConfirm(label, () => { setData(data.filter(filter)); inputRef.current.value = '' })
    setAnchorEl(null)
  }

  const handleExportSettings = () => {
    const settings = { format, quality, autoConvert, stripMeta, filenameTemplate, bgColor, viewMode }
    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    triggerDownload(url, 'image-converter-settings.json')
    URL.revokeObjectURL(url)
  }

  const handleImportSettings = (e) => {
    const file = e.target.files?.[0]; if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const s = JSON.parse(ev.target.result)
        if (s.format) setFormat(s.format)
        if (s.quality) setQuality(s.quality)
        if (s.autoConvert !== undefined) setAutoConvert(s.autoConvert)
        if (s.stripMeta !== undefined) setStripMeta(s.stripMeta)
        if (s.filenameTemplate) setFilenameTemplate(s.filenameTemplate)
        if (s.bgColor) setBgColor(s.bgColor)
        if (s.viewMode) setViewMode(s.viewMode)
      } catch {}
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  const handleResetSettings = () => {
    setFormat('webp'); setQuality(0.85); setAutoConvert(false); setStripMeta(false)
    setFilenameTemplate('{name}'); setBgColor('#ffffff'); setViewMode('grid'); setResize({ w: '', h: '', lock: true })
  }

  const handleShareLink = () => navigator.clipboard.writeText(window.location.href)

  const handleReconvert = useCallback(() => {
    setReconvertDialog(false)
    reconvertAll(reconvertFmt || undefined, reconvertFmt && !LOSSLESS_FORMATS.includes(reconvertFmt) ? reconvertQuality : undefined)
  }, [reconvertFmt, reconvertQuality, reconvertAll])

  const allDone = convertedCount === totalCount && totalCount > 0
  const hasNonDefaultSettings = format !== 'webp' || Math.round(quality * 100) !== 85 || stripMeta || resize.w || resize.h || bgColor !== '#ffffff' || filenameTemplate !== '{name}'

  const settingsContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Stack direction='row' alignItems='center' justifyContent='space-between' px={2.5} py={1.25} sx={{ borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}>
        <Typography fontWeight={700} fontSize={13}>Settings</Typography>
        <IconButton size='small' onClick={closeSettings} sx={{ color: 'text.disabled', '&:hover': { color: 'text.primary' } }}><Close sx={{ fontSize: 16 }} /></IconButton>
      </Stack>
      <Box sx={{ px: 2.5, py: 2, display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto', flex: 1 }}>

      <Box>
        <Typography variant='caption' color='text.secondary' sx={{ mb: 0.75, display: 'block' }}>Format</Typography>
        <Stack direction='row' gap={0.5} flexWrap='wrap'>
          {FORMATS.map(f => (
            <Chip key={f} label={f.toUpperCase()} size='small'
              onClick={() => { setFormat(f); track('format_selected', { format: f }) }}
              disabled={loading} color={format === f ? 'primary' : 'default'} variant={format === f ? 'filled' : 'outlined'}
              sx={{ fontSize: 11, fontWeight: 600, cursor: 'pointer', height: 26, letterSpacing: 0.5 }} />
          ))}
        </Stack>
      </Box>

      {!lossless && (
        <Box sx={{ pr: 1 }}>
          <Stack direction='row' alignItems='center' justifyContent='space-between'>
            <Typography variant='caption' color='text.secondary' sx={{ mb: 0.75, display: 'block' }}>Quality — {Math.round(quality * 100)}%</Typography>
            {!isPro && (
              <Tooltip title='Max 80% on free — upgrade for 100%'>
                <IconButton size='small' onClick={onUpgrade} sx={{ mb: 0.75, p: 0.25, color: 'text.disabled' }}>
                  <StarOutlined sx={{ fontSize: 13 }} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
          <Slider value={quality} min={0.1} max={isPro ? 1 : FREE_MAX_QUALITY} step={0.05} onChange={(_, v) => setQuality(v)} disabled={loading} size='small' sx={{ color: 'primary.main' }} />
        </Box>
      )}

      <Divider />

      <Box>
        <Typography variant='caption' color='text.secondary' sx={{ mb: 0.75, display: 'block' }}>Resize (px, optional)</Typography>
        <Stack direction='row' alignItems='center' gap={1}>
          <TextField size='small' placeholder='W' value={resize.w} onChange={e => handleResizeW(e.target.value)}
            inputProps={{ inputMode: 'numeric', style: { fontSize: 12, padding: '6px 8px' } }} sx={{ width: 72 }} />
          <Typography color='text.disabled' fontSize={12}>×</Typography>
          <TextField size='small' placeholder='H' value={resize.h} onChange={e => handleResizeH(e.target.value)}
            inputProps={{ inputMode: 'numeric', style: { fontSize: 12, padding: '6px 8px' } }} sx={{ width: 72 }} />
          <Tooltip title={resize.lock ? 'Aspect ratio locked' : 'Aspect ratio unlocked'}>
            <IconButton size='small' onClick={() => setResize(r => ({ ...r, lock: !r.lock }))} sx={{ color: resize.lock ? 'primary.main' : 'text.disabled' }}>
              {resize.lock ? <LockOutlined sx={{ fontSize: 16 }} /> : <LockOpenOutlined sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      <Box>
        <Typography variant='caption' color='text.secondary' sx={{ mb: 0.75, display: 'block' }}>Background color (transparency → JPEG/BMP)</Typography>
        <Stack direction='row' alignItems='center' gap={1}>
          <Box component='input' type='color' value={bgColor} onChange={e => setBgColor(e.target.value)}
            sx={{ width: 36, height: 28, border: '1px solid', borderColor: 'divider', borderRadius: 1, cursor: 'pointer', p: 0.25, bgcolor: 'transparent' }} />
          <Typography variant='caption' color='text.secondary' sx={{ fontSize: 11 }}>{bgColor}</Typography>
        </Stack>
      </Box>

      <Divider />

      <Box>
        <Typography variant='caption' color='text.secondary' sx={{ mb: 0.75, display: 'block' }}>Output filename template</Typography>
        <TextField size='small' value={filenameTemplate} onChange={e => setFilenameTemplate(e.target.value)}
          placeholder='{name}' fullWidth
          inputProps={{ style: { fontSize: 12, padding: '6px 8px' } }}
          FormHelperTextProps={{ sx: { fontSize: 10, mx: 0 } }} />
        <Stack direction='row' gap={0.5} mt={0.75} flexWrap='wrap'>
          {['{name}', '{n}', '{n3}', '{n4}', '{date}', '{time}', '{ext}'].map(token => {
            const proToken = !['{name}', '{ext}'].includes(token)
            const locked = proToken && !isPro
            return (
              <Chip key={token} label={token} size='small' variant='outlined'
                onClick={() => locked ? onUpgrade?.() : setFilenameTemplate(t => t.includes(token) ? t : t + token)}
                icon={locked ? <StarOutlined style={{ fontSize: 10 }} /> : undefined}
                sx={{ fontSize: 10, height: 20, cursor: 'pointer', fontFamily: 'monospace', opacity: locked ? 0.5 : 1 }} />
            )
          })}
        </Stack>
        <Typography sx={{ fontSize: 10, color: 'text.disabled', mt: 0.5 }}>
          {'{name}'} original · {'{n}'}/{'{n3}'}/{'{n4}'} number · {'{date}'} YYYYMMDD · {'{time}'} HHMMSS · {'{ext}'} format
        </Typography>
      </Box>

      <Divider />

      <Stack gap={1}>
        <FormControlLabel
          control={<Switch size='small' checked={autoConvert} onChange={e => setAutoConvert(e.target.checked)} />}
          label={
            <Box>
              <Typography fontSize={13}>Auto-convert on drop</Typography>
              <Typography fontSize={10} color='text.disabled'>Start converting immediately when files are added</Typography>
            </Box>
          }
          sx={{ m: 0, alignItems: 'flex-start', '& .MuiSwitch-root': { mt: 0.25 } }}
        />
      {format === 'jpeg' && (
        <FormControlLabel
          control={<Switch size='small' checked={stripMeta} onChange={e => setStripMeta(e.target.checked)} />}
          label={
            <Box>
              <Typography fontSize={13}>Strip EXIF metadata</Typography>
              <Typography fontSize={10} color='text.disabled'>Only applies when input and output are both JPEG</Typography>
            </Box>
          }
          sx={{ m: 0, alignItems: 'flex-start', '& .MuiSwitch-root': { mt: 0.25 } }}
        />
      )}
      </Stack>

      <Divider />

      {convertedCount > 0 && (
        <>
          <Button size='small' variant='outlined' startIcon={<BoltRounded sx={{ fontSize: 14 }} />}
            disabled={loading} onClick={() => { setReconvertFmt(null); setReconvertQuality(0.85); setReconvertDialog(true) }} sx={{ fontSize: 11 }}>
            Re-convert all
          </Button>
          <Divider />
        </>
      )}

      <Stack gap={1}>
        <Stack direction='row' gap={1}>
          <Button size='small' variant='outlined' startIcon={<FileDownload sx={{ fontSize: 14 }} />} onClick={handleExportSettings} sx={{ fontSize: 11, flex: 1 }}>Export</Button>
          <Button size='small' variant='outlined' startIcon={<FileUpload sx={{ fontSize: 14 }} />} onClick={() => settingsImportRef.current?.click()} sx={{ fontSize: 11, flex: 1 }}>Import</Button>
          <input ref={settingsImportRef} type='file' accept='.json' style={{ display: 'none' }} onChange={handleImportSettings} />
        </Stack>
        <Button size='small' variant='outlined' startIcon={<Share sx={{ fontSize: 14 }} />} onClick={handleShareLink} sx={{ fontSize: 11 }}>Copy share link</Button>
        <Button size='small' variant='outlined' color='error' startIcon={<RestartAlt sx={{ fontSize: 14 }} />} onClick={handleResetSettings} sx={{ fontSize: 11 }}>Reset all settings</Button>
      </Stack>
      </Box>
    </Box>
  )

  return (
    <Box sx={{ flexShrink: 0, borderTop: 1, borderColor: 'divider', backgroundColor: alpha(theme.palette.background.paper, 0.97), backdropFilter: 'blur(20px)', px: 2, py: 1.25 }}>
      {loading && (
        <Box sx={{ mb: 1 }}>
          <LinearProgress variant={overallProgress > 0 ? 'determinate' : 'indeterminate'} value={overallProgress} sx={{ height: 2, borderRadius: 0 }} />
        </Box>
      )}
      <Stack direction='row' alignItems='center' justifyContent='space-between' gap={1} flexWrap='wrap'>

        {/* Left: primary actions */}
        <Stack direction='row' alignItems='center' gap={1}>
          <Button disableElevation disabled={loading || addingFiles} variant='text' size='small'
            startIcon={addingFiles ? <CircularProgress size={13} color='inherit' /> : <Upload sx={{ fontSize: 15 }} />}
            onClick={() => inputRef.current.click()}
            sx={{ textWrap: 'nowrap', fontSize: 12, color: 'text.secondary', '&:hover': { color: 'text.primary', backgroundColor: 'action.hover' } }}>
            {addingFiles ? 'Loading…' : 'Add files'}
          </Button>

          <Button disableElevation variant='contained' size='small'
            startIcon={loading ? <CircularProgress size={13} color='inherit' /> : <BoltRounded sx={{ fontSize: 15 }} />}
            disabled={loading || pendingCount === 0}
            onClick={converter}
            sx={{ textWrap: 'nowrap', fontSize: 12, fontWeight: 700, px: 2, '&:not(:disabled)': pendingCount > 0 && !loading ? { animation: 'pulse 1.8s ease-in-out 3' } : {} }}>
            {loading ? `Converting ${convertedCount}/${totalCount}…` : `Convert${pendingCount > 1 ? ` (${pendingCount})` : ''}`}
          </Button>

          {data.length > 0 && !loading && (
            <BulkDownload files={data} selectedFiles={selectMode ? data.filter((_, i) => selected.has(i)) : []} filenameTemplate={filenameTemplate} />
          )}
        </Stack>

        {/* Right: utility actions */}
        <Stack direction='row' alignItems='center' gap={0.75}>
          <Tooltip title='Keyboard shortcuts (?)'>
            <IconButton size='small' onClick={openShortcuts} sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 0.5, color: 'text.disabled', '&:hover': { color: 'text.primary', borderColor: 'text.secondary' } }}>
              <HelpOutline sx={{ fontSize: 15 }} />
            </IconButton>
          </Tooltip>

          <Tooltip title='Settings (Ctrl+,)'>
            <IconButton size='small' onClick={openSettings} sx={{ border: 1, borderColor: hasNonDefaultSettings ? 'primary.main' : 'divider', borderRadius: 1.5, p: 0.5, color: hasNonDefaultSettings ? 'primary.main' : 'text.disabled', '&:hover': { color: 'text.primary', borderColor: 'text.secondary' } }}>
              <Tune sx={{ fontSize: 15 }} />
            </IconButton>
          </Tooltip>

          {data.length > 0 && (
            <>
              <Divider orientation='vertical' flexItem sx={{ height: 20, alignSelf: 'center', mx: 0.25 }} />
              <Tooltip title='Clear all files'>
                <span>
                  <IconButton size='small' disabled={loading}
                    onClick={() => showConfirm('Clear all files?', () => { setData([]); inputRef.current.value = '' })}
                    sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 0.5, color: 'text.disabled', '&:hover': { color: 'error.main', borderColor: 'error.main' } }}>
                    <Delete sx={{ fontSize: 15 }} />
                  </IconButton>
                </span>
              </Tooltip>
              <IconButton size='small' disabled={loading}
                onClick={(e) => setAnchorEl(v => v ? null : e.currentTarget)}
                sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 0.5, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                <MoreVert sx={{ fontSize: 15 }} />
              </IconButton>
              <Menu anchorEl={anchorEl} open={open} onClose={() => setAnchorEl(null)}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
                <MenuItem onClick={() => clearFiles(f => !f.fileconverted, 'Clear converted files?')} disabled={!data.some(f => f.fileconverted)}>
                  <ListItemIcon><ChecklistRtl fontSize='small' /></ListItemIcon>Clear converted
                </MenuItem>
                <MenuItem onClick={() => clearFiles(f => f.fileconverted, 'Clear non-converted files?')} disabled={!data.some(f => !f.fileconverted)}>
                  <ListItemIcon><Rule fontSize='small' /></ListItemIcon>Clear non-converted
                </MenuItem>
                <MenuItem onClick={() => clearFiles(f => !f.error, 'Clear files with errors?')} disabled={!data.some(f => f.error)}>
                  <ListItemIcon><ErrorOutline fontSize='small' /></ListItemIcon>Clear errors
                </MenuItem>
              </Menu>
            </>
          )}
        </Stack>
      </Stack>

      {data.length > 0 && !loading && (
        <Typography color={allDone ? 'success.main' : 'text.disabled'} display='block' mt={0.75} sx={{ fontSize: 11 }}>
          {allDone ? '✓ All done — Ctrl+Shift+D to download all' : pendingCount > 0 ? '↵ Enter to convert · Ctrl+V to paste · ? for shortcuts' : 'Add more files or clear to start over'}
        </Typography>
      )}

      <SwipeableDrawer anchor='bottom' open={settingsOpen} onOpen={openSettings} onClose={closeSettings}
        disableSwipeToOpen PaperProps={{ sx: { borderTopLeftRadius: '16px', borderTopRightRadius: '16px', maxHeight: '85vh' } }}
        sx={{ display: { xs: 'block', md: 'none' } }}>
        <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: 'action.disabled', mx: 'auto', mt: 1.5, mb: 0.5 }} />
        {settingsContent}
      </SwipeableDrawer>

      <SwipeableDrawer anchor='right' open={settingsOpen} onOpen={openSettings} onClose={closeSettings}
        disableSwipeToOpen PaperProps={{ sx: { width: 300, overflowY: 'auto' } }}
        sx={{ display: { xs: 'none', md: 'block' } }}>
        {settingsContent}
      </SwipeableDrawer>

      <Dialog open={shortcutsOpen} onClose={closeShortcuts} PaperProps={{ sx: { borderRadius: 3, minWidth: 320 } }}>
        <DialogTitle sx={{ pb: 1 }}><Typography fontWeight={700} fontSize={14}>Keyboard shortcuts</Typography></DialogTitle>
        <DialogContent sx={{ pt: '0 !important', pb: 2 }}>
          <Stack gap={0.75}>
            {SHORTCUTS.map(([key, label]) => (
              <Stack key={key} direction='row' alignItems='center' justifyContent='space-between' gap={2}>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{label}</Typography>
                <Box component='kbd' sx={{ fontFamily: 'inherit', fontSize: 11, backgroundColor: alpha(theme.palette.text.primary, 0.07), border: `1px solid ${alpha(theme.palette.text.primary, 0.15)}`, borderRadius: 1.5, px: 1, py: 0.25, whiteSpace: 'nowrap', color: 'text.primary' }}>{key}</Box>
              </Stack>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={confirm.open} message={confirm.message} onConfirm={handleConfirmOk} onCancel={handleConfirmClose} />

      <Dialog open={reconvertDialog} onClose={() => setReconvertDialog(false)} PaperProps={{ sx: { borderRadius: 3, minWidth: 280 } }}>
        <DialogTitle sx={{ pb: 1 }}><Typography fontWeight={600} fontSize={14}>Re-convert all</Typography></DialogTitle>
        <DialogContent sx={{ pt: '0 !important', pb: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography variant='caption' color='text.secondary' sx={{ display: 'block' }}>Override format (leave unset to use global)</Typography>
          <Stack direction='row' gap={0.5} flexWrap='wrap'>
            {FORMATS.map(f => (
              <Chip key={f} label={f.toUpperCase()} size='small'
                onClick={() => setReconvertFmt(v => v === f ? null : f)}
                color={reconvertFmt === f ? 'secondary' : 'default'} variant={reconvertFmt === f ? 'filled' : 'outlined'}
                sx={{ fontSize: 11, fontWeight: 600, cursor: 'pointer', height: 26 }} />
            ))}
          </Stack>
          {reconvertFmt && !LOSSLESS_FORMATS.includes(reconvertFmt) && (
            <Box>
              <Typography variant='caption' color='text.secondary' sx={{ display: 'block', mb: 0.5 }}>Quality — {Math.round(reconvertQuality * 100)}%</Typography>
              <Slider value={reconvertQuality} min={0.1} max={1} step={0.05} onChange={(_, v) => setReconvertQuality(v)} size='small' sx={{ color: 'secondary.main' }} />
            </Box>
          )}
        </DialogContent>
        <Box sx={{ px: 2.5, pb: 2, display: 'flex', gap: 1 }}>
          <Button size='small' variant='outlined' onClick={() => setReconvertDialog(false)} sx={{ flex: 1, fontSize: 12, borderRadius: 2 }}>Cancel</Button>
          <Button size='small' variant='contained' disableElevation onClick={handleReconvert} sx={{ flex: 1, fontSize: 12, borderRadius: 2 }}>Convert</Button>
        </Box>
      </Dialog>
    </Box>
  )
}
BottomBar.propTypes = {
  files: PropTypes.array.isRequired, converter: PropTypes.func.isRequired, addFiles: PropTypes.func.isRequired,
  loading: PropTypes.bool, inputRef: PropTypes.object.isRequired, onDragOver: PropTypes.func,
  convertedCount: PropTypes.number, totalCount: PropTypes.number, format: PropTypes.string.isRequired,
  setFormat: PropTypes.func.isRequired, quality: PropTypes.number.isRequired, setQuality: PropTypes.func.isRequired,
  addingFiles: PropTypes.bool, pendingCount: PropTypes.number, overallProgress: PropTypes.number,
  autoConvert: PropTypes.bool, setAutoConvert: PropTypes.func.isRequired,
  stripMeta: PropTypes.bool, setStripMeta: PropTypes.func.isRequired,
  resize: PropTypes.object.isRequired, setResize: PropTypes.func.isRequired,
  reconvertAll: PropTypes.func.isRequired,
  filenameTemplate: PropTypes.string, setFilenameTemplate: PropTypes.func.isRequired,
  viewMode: PropTypes.string, setViewMode: PropTypes.func.isRequired,
  bgColor: PropTypes.string, setBgColor: PropTypes.func.isRequired,
  selected: PropTypes.instanceOf(Set),
  selectMode: PropTypes.bool,
  isPro: PropTypes.bool,
  onUpgrade: PropTypes.func
}

export default BottomBar
