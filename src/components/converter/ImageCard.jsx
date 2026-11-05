import { PropTypes } from 'prop-types'
import { useEffect, useState } from 'react'
import { Box, Stack, Chip, Typography, IconButton, LinearProgress, Tooltip, useTheme, alpha, Menu, MenuItem, Slider, Button } from '@mui/material'
import { Clear, Download, Refresh, Edit, Autorenew, CheckCircle, ZoomIn, ContentCopy, SwapHoriz, CheckBox, CheckBoxOutlineBlank, StarOutlined } from '@mui/icons-material'
import InputFilename from './InputFilename'
import { track, getSize, FORMATS, LOSSLESS_FORMATS, getSizeDiff, applyFilenameTemplate, safeName } from '../../utils'
import { FREE_MAX_QUALITY } from '../../hooks/useAuth'

const SizeDiff = ({ file, sizeDiff, onOpenMenu }) => (
  <>
    <Typography variant='caption' color='text.disabled' sx={{ fontSize: 10 }}>{getSize(file.size)}</Typography>
    <Typography variant='caption' color='text.disabled' sx={{ fontSize: 10 }}>→</Typography>
    <Typography variant='caption' sx={{ fontSize: 10, fontWeight: 700, color: sizeDiff > 0 ? 'success.main' : 'error.main' }}>{getSize(file.fileconverted.size)}</Typography>
    <Chip label={sizeDiff > 0 ? `↓${sizeDiff}%` : `↑${Math.abs(sizeDiff)}%`} size='small'
      title={sizeDiff <= 0 ? 'Output is larger — try a different format' : undefined}
      sx={{ fontSize: 9, height: 15, borderRadius: 1, fontWeight: 700, px: 0.25, backgroundColor: sizeDiff > 0 ? 'rgba(46,125,50,0.15)' : 'rgba(211,47,47,0.15)', color: sizeDiff > 0 ? 'success.main' : 'error.main' }} />
    {sizeDiff <= 0 && onOpenMenu && (
      <Tooltip title='Output is larger — try PNG or a lossless format'>
        <Chip label='try PNG?' size='small' onClick={onOpenMenu}
          sx={{ fontSize: 9, height: 15, borderRadius: 1, fontWeight: 700, px: 0.25, cursor: 'pointer', backgroundColor: 'rgba(237,108,2,0.15)', color: 'warning.main' }} />
      </Tooltip>
    )}
  </>
)
SizeDiff.propTypes = { file: PropTypes.object.isRequired, sizeDiff: PropTypes.number.isRequired, onOpenMenu: PropTypes.func }

const ShimmerOverlay = ({ theme }) => (
  <Box sx={{
    position: 'absolute', inset: 0,
    background: `linear-gradient(90deg, transparent 0%, ${alpha(theme.palette.background.paper, 0.5)} 50%, transparent 100%)`,
    backgroundSize: '200% 100%', animation: 'shimmer 1.4s infinite'
  }} />
)
ShimmerOverlay.propTypes = { theme: PropTypes.object.isRequired }

const FormatMenu = ({ anchorEl, onClose, file, onFormatOverride, onConvert, stopDrag, perFileQuality, onQualityChange, setFmtAnchor, isPro, onUpgrade }) => (
  <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={onClose}
    onClick={e => e.stopPropagation()} onPointerDown={stopDrag}
    anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
    transformOrigin={{ vertical: 'top', horizontal: 'left' }}>
    <MenuItem dense disabled sx={{ fontSize: 11, opacity: '1 !important', fontWeight: 700 }}>
      {file.fileconverted ? 'Re-convert as' : 'Override format'}
    </MenuItem>
    {FORMATS.map(f => (
      <MenuItem key={f} dense selected={file.overrideFormat === f}
        onClick={() => onFormatOverride(f, !!file.fileconverted)}
        sx={{ fontSize: 12 }}>{f.toUpperCase()}</MenuItem>
    ))}
    {file.overrideFormat && (
      <MenuItem dense onClick={() => {
        if (file.fileconverted) { file.overrideFormat = undefined; setFmtAnchor(null); onConvert(file) }
        else onFormatOverride(null)
      }} sx={{ fontSize: 12, color: 'text.secondary' }}>
        {file.fileconverted ? 'Re-convert (global format)' : 'Use global format'}
      </MenuItem>
    )}
    {file.overrideFormat && !LOSSLESS_FORMATS.includes(file.overrideFormat) && (
      <Box sx={{ px: 2, py: 1, minWidth: 180 }}>
        <Stack direction='row' alignItems='center' justifyContent='space-between'>
          <Typography variant='caption' color='text.secondary' sx={{ fontSize: 10, mb: 0.5 }}>Quality — {Math.round(perFileQuality * 100)}%</Typography>
          {!isPro && (
            <Tooltip title='Max 80% on free — upgrade for 100%'>
              <IconButton size='small' onClick={onUpgrade} sx={{ mb: 0.5, p: 0.25, color: 'text.disabled' }}><StarOutlined sx={{ fontSize: 11 }} /></IconButton>
            </Tooltip>
          )}
        </Stack>
        <Slider value={perFileQuality} min={0.1} max={isPro ? 1 : FREE_MAX_QUALITY} step={0.05} onChange={(_, v) => onQualityChange(v)} size='small' sx={{ color: 'secondary.main' }} />
        {file.fileconverted && (
          <Button size='small' variant='contained' disableElevation fullWidth
            onClick={() => { setFmtAnchor(null); onConvert(file) }}
            sx={{ fontSize: 11, borderRadius: 1.5, mt: 0.5 }}>Convert</Button>
        )}
      </Box>
    )}
  </Menu>
)
FormatMenu.propTypes = {
  anchorEl: PropTypes.object, onClose: PropTypes.func.isRequired, file: PropTypes.object.isRequired,
  onFormatOverride: PropTypes.func.isRequired, onConvert: PropTypes.func.isRequired,
  stopDrag: PropTypes.func.isRequired, perFileQuality: PropTypes.number.isRequired,
  onQualityChange: PropTypes.func.isRequired, setFmtAnchor: PropTypes.func.isRequired,
  isPro: PropTypes.bool, onUpgrade: PropTypes.func
}

const ImageCard = ({ file, index, loading, onPreview, onConvert, onRetry, onRemove, editingIndex, setEditingIndex, files, filenameTemplate, viewMode, selectMode, selected, onSelect, isPro, onUpgrade }) => {
  const theme = useTheme()
  const [, setFiles] = files
  const [hovered, setHovered] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [copied, setCopied] = useState(false)
  const [panelFocused, setPanelFocused] = useState(false)
  const [fmtAnchor, setFmtAnchor] = useState(null)
  const [errorExpanded, setErrorExpanded] = useState(false)
  const [perFileQuality, setPerFileQuality] = useState(() => file.overrideQuality ?? 0.85)

  useEffect(() => {
    if (!file.fileconverted) return
    const handleKey = (e) => {
      if (e.key === 'c' && e.ctrlKey && hovered) { e.preventDefault(); handleCopy(e) }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [hovered, file.fileconverted])

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), index * 60)
    return () => clearTimeout(t)
  }, [index])

  const sizeDiff = file.fileconverted ? getSizeDiff(file, file.fileconverted) : null
  const isPending = !file.fileconverted && !file.error && !loading
  const accentColor = file.error
    ? theme.palette.error.main
    : file.fileconverted
      ? theme.palette.success.main
      : theme.palette.primary.main

  const [imgSrc, setImgSrc] = useState(file.convertedUrl || file.previewUrl || null)
  useEffect(() => {
    setImgSrc(file.convertedUrl || file.previewUrl || null)
  }, [file.convertedUrl, file.previewUrl])

  const handleCopy = async (e) => {
    e.stopPropagation()
    if (!file.fileconverted) return
    const markCopied = () => { setCopied(true); setTimeout(() => setCopied(false), 2000) }
    try {
      await navigator.clipboard.write([new ClipboardItem({ [file.fileconverted.type]: file.fileconverted })])
      track('file_copy', { format: file.outputFormat })
      markCopied()
    } catch {
      await navigator.clipboard.writeText(file.convertedUrl)
      markCopied()
    }
  }

  const handleFormatOverride = (fmt, triggerConvert = false) => {
    const newFmt = fmt === (file.overrideFormat || null) ? undefined : fmt
    file.overrideFormat = newFmt
    setFiles(prev => [...prev])
    if (triggerConvert && (!newFmt || LOSSLESS_FORMATS.includes(newFmt))) { setFmtAnchor(null); onConvert(file); return }
    if (!newFmt || LOSSLESS_FORMATS.includes(newFmt)) setFmtAnchor(null)
  }

  const stopDrag = (e) => e.stopPropagation()

  const handleQualityOverride = (val) => {
    setPerFileQuality(val)
    setFiles(prev => { const next = [...prev]; next[index].overrideQuality = val; return next })
  }

  const downloadName = safeName(applyFilenameTemplate(file, index, filenameTemplate)).replace(/[^a-zA-Z0-9._-]/g, '_') + `.${file.outputFormat || 'webp'}`

  const convTime = file.conversionMs ? (file.conversionMs / 1000).toFixed(1) + 's' : null

  if (viewMode === 'list') {
    return (
      <Box sx={{
        display: 'flex', alignItems: 'center', gap: 1.5,
        borderRadius: 1.5, overflow: 'hidden', px: 1.5, py: 0.75,
        border: '1px solid',
        borderColor: file.error ? alpha(theme.palette.error.main, 0.3) : file.fileconverted ? alpha(theme.palette.success.main, 0.3) : 'divider',
        backgroundColor: 'background.paper',
        position: 'relative',
        opacity: mounted ? 1 : 0, transition: 'opacity 0.2s',
        '&::before': {
          content: '""',
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
          backgroundColor: file.error ? 'error.main' : file.fileconverted ? 'success.main' : 'transparent',
          borderRadius: '2px 0 0 2px'
        }
      }}>
        {selectMode && (
          <IconButton size='small' onClick={e => { e.stopPropagation(); onSelect?.() }}
            sx={{ p: 0.25, flexShrink: 0 }}>
            {selected ? <CheckBox sx={{ fontSize: 18, color: 'primary.main' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: 18 }} />}
          </IconButton>
        )}

        <Box sx={{ width: 48, height: 48, borderRadius: 1.5, overflow: 'hidden', flexShrink: 0, cursor: 'zoom-in', position: 'relative' }}
          onClick={() => onPreview(file)}>
          <Box component='img' src={imgSrc} alt={file.name}
            sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          {loading && !file.fileconverted && !file.error && <ShimmerOverlay theme={theme} />}
        </Box>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 12, fontWeight: 500, color: 'text.primary', lineHeight: 1.3 }}>{file.name}</Typography>
          <Stack direction='row' alignItems='center' gap={0.5} mt={0.25}>
            {file.fileconverted
              ? <SizeDiff file={file} sizeDiff={sizeDiff} />
              : file.error
                ? <Typography variant='caption' color='error' sx={{ fontSize: 10 }}>{file.error}</Typography>
                : <Typography variant='caption' color='text.disabled' sx={{ fontSize: 10 }}>{getSize(file.size)}</Typography>
            }
          </Stack>
        </Box>

        <Chip
          label={(file.outputFormat || file.overrideFormat || (file.type || '').split('/')[1] || '?').toUpperCase()}
          size='small'
          sx={{ fontSize: 9, height: 18, borderRadius: 1.5, fontWeight: 700, backgroundColor: file.fileconverted ? alpha(theme.palette.primary.main, 0.85) : file.overrideFormat ? alpha(theme.palette.secondary.main, 0.85) : alpha(theme.palette.text.primary, 0.1), color: file.fileconverted || file.overrideFormat ? '#fff' : 'text.secondary', cursor: !file.fileconverted ? 'pointer' : 'default' }}
          onClick={!file.fileconverted ? (e) => { e.stopPropagation(); setFmtAnchor(e.currentTarget) } : undefined}
        />

        <Stack direction='row' flexShrink={0}>
          {file.fileconverted && (
            <Tooltip title='Re-convert'>
              <IconButton size='small' onClick={(e) => { e.stopPropagation(); setFmtAnchor(e.currentTarget) }} sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                <Autorenew sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          )}
          {file.error && (
            <Tooltip title='Retry'>
              <IconButton size='small' onClick={(e) => { e.stopPropagation(); onRetry(index) }} sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                <Refresh sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title='Download'>
            <span>
              <IconButton size='small' disabled={!file.downloable} component='a' href={file.convertedUrl}
                download={downloadName}
                sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'primary.main' }, '&.Mui-disabled': { opacity: 0.3 } }}>
                <Download sx={{ fontSize: 14 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title='Remove'>
            <IconButton size='small' onClick={() => onRemove(index)}
              sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'error.main' } }}>
              <Clear sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
        </Stack>

        <FormatMenu anchorEl={fmtAnchor} onClose={() => setFmtAnchor(null)} file={file}
          onFormatOverride={handleFormatOverride} onConvert={onConvert} stopDrag={stopDrag}
          perFileQuality={perFileQuality} onQualityChange={handleQualityOverride} setFmtAnchor={setFmtAnchor}
          isPro={isPro} onUpgrade={onUpgrade} />
      </Box>
    )
  }

  return (
    <Box
      sx={{
        borderRadius: 1.5, overflow: 'hidden',
        position: 'relative', aspectRatio: '4/3',
        border: '1px solid',
        borderColor: file.fileconverted
          ? alpha(theme.palette.success.main, 0.4)
          : file.error
            ? alpha(theme.palette.error.main, 0.4)
            : 'divider',
        backgroundColor: theme.palette.mode === 'dark' ? '#1e2028' : '#f8f9fa',
        transition: 'border-color 0.2s, opacity 0.3s, transform 0.3s, box-shadow 0.2s',
        opacity: mounted ? 1 : 0,
        transform: mounted ? 'translateY(0)' : 'translateY(10px)',
        cursor: 'zoom-in',
        '&:hover': {
          borderColor: file.fileconverted
            ? alpha(theme.palette.success.main, 0.7)
            : file.error
              ? alpha(theme.palette.error.main, 0.7)
              : alpha(theme.palette.primary.main, 0.5),
          boxShadow: `0 4px 20px ${alpha(theme.palette.common.black, 0.12)}`
        }
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => { e.stopPropagation(); onPreview(file) }}
    >
      {/* Status bar — top */}
      <Box sx={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 2, zIndex: 5,
        backgroundColor: accentColor,
        opacity: file.fileconverted || file.error ? 1 : 0,
        transition: 'opacity 0.25s'
      }} />

      {/* Image */}
      <Box component='img' src={imgSrc} alt={file.name}
        sx={{
          position: 'absolute', inset: 0, width: '100%', height: '100%',
          objectFit: 'contain', display: 'block',
          transition: 'transform 0.3s ease',
          transform: hovered && !loading ? 'scale(1.04)' : 'scale(1)'
        }}
      />

      {loading && !file.fileconverted && !file.error && <ShimmerOverlay theme={theme} />}

      {/* Select checkbox */}
      {selectMode && (
        <Box sx={{ position: 'absolute', top: 6, left: 6, zIndex: 9 }} onClick={e => { e.stopPropagation(); onSelect?.() }}>
          <IconButton size='small' sx={{ p: 0.25, backgroundColor: alpha(theme.palette.background.paper, 0.85), backdropFilter: 'blur(4px)', border: '1px solid', borderColor: 'divider', '&:hover': { backgroundColor: 'background.paper' } }}>
            {selected ? <CheckBox sx={{ fontSize: 16, color: 'primary.main' }} /> : <CheckBoxOutlineBlank sx={{ fontSize: 16, color: 'text.disabled' }} />}
          </IconButton>
        </Box>
      )}

      {/* Top-right badges */}
      <Box sx={{ position: 'absolute', top: 6, right: 6, zIndex: 6, display: 'flex', gap: 0.5, alignItems: 'center' }}>
        {file.fileconverted && (
          <Chip label={file.outputFormat?.toUpperCase() || 'WEBP'} size='small'
            sx={{ fontSize: 9, height: 17, borderRadius: 1, fontWeight: 700, backgroundColor: alpha(theme.palette.background.paper, 0.9), color: 'primary.main', border: '1px solid', borderColor: alpha(theme.palette.primary.main, 0.3) }} />
        )}
        {file.error && (
          <Chip label='ERROR' size='small'
            sx={{ fontSize: 9, height: 17, borderRadius: 1, fontWeight: 700, backgroundColor: alpha(theme.palette.error.main, 0.1), color: 'error.main', border: '1px solid', borderColor: alpha(theme.palette.error.main, 0.3) }} />
        )}
        {convTime && (
          <Chip label={convTime} size='small'
            sx={{ fontSize: 9, height: 17, borderRadius: 1, fontWeight: 600, backgroundColor: alpha(theme.palette.background.paper, 0.85), color: 'text.disabled', border: '1px solid', borderColor: 'divider' }} />
        )}
      </Box>

      <FormatMenu anchorEl={fmtAnchor} onClose={() => setFmtAnchor(null)} file={file}
        onFormatOverride={handleFormatOverride} onConvert={onConvert} stopDrag={stopDrag}
        perFileQuality={perFileQuality} onQualityChange={handleQualityOverride} setFmtAnchor={setFmtAnchor}
        isPro={isPro} onUpgrade={onUpgrade} />

      {/* Zoom hint */}
      {!loading && (
        <Box sx={{
          position: 'absolute', inset: 0, zIndex: 4,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          opacity: hovered ? 1 : 0, transition: 'opacity 0.15s', pointerEvents: 'none',
          backgroundColor: alpha(theme.palette.common.black, 0.15)
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, backgroundColor: alpha(theme.palette.background.paper, 0.92), borderRadius: 1, px: 1.25, py: 0.5, border: '1px solid', borderColor: 'divider' }}>
            <ZoomIn sx={{ fontSize: 13, color: 'text.secondary' }} />
            <Typography sx={{ fontSize: 11, color: 'text.secondary', fontWeight: 600 }}>Preview</Typography>
          </Box>
        </Box>
      )}

      {/* Info panel */}
      <Box sx={{
        position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 7,
        backgroundColor: alpha(theme.palette.background.paper, 0.96),
        borderTop: '1px solid', borderColor: 'divider',
        transform: { xs: 'translateY(0)', sm: hovered || editingIndex === index || panelFocused ? 'translateY(0)' : 'translateY(100%)' },
        transition: 'transform 0.2s ease',
        px: 1.25, pt: 0.6, pb: 0.6,
      }}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setPanelFocused(true)}
        onMouseLeave={() => setPanelFocused(false)}
      >
        {editingIndex === index
          ? <InputFilename file={[file, setFiles]} index={index} placeholder={file.name || 'no filename'} />
          : (
            <Tooltip title={file.name} placement='top'>
              <Typography noWrap sx={{ fontSize: 11, fontWeight: 500, color: 'text.primary', cursor: 'text', mb: 0.4, lineHeight: 1.3 }}
                onClick={() => setEditingIndex(index)}>
                {file.name}
              </Typography>
            </Tooltip>
          )
        }

        <Stack direction='row' alignItems='center' justifyContent='space-between'>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minWidth: 0, flexWrap: 'wrap' }}>
            {file.fileconverted
              ? <SizeDiff file={file} sizeDiff={sizeDiff} onOpenMenu={(e) => { e.stopPropagation(); setFmtAnchor(e.currentTarget) }} />
              : file.error
                ? (
                  <Tooltip title={file.error} placement='top'>
                    <Typography variant='caption' color='error' sx={{ fontSize: 10, cursor: 'pointer', maxWidth: errorExpanded ? 'none' : 120, overflow: 'hidden', textOverflow: errorExpanded ? 'unset' : 'ellipsis', whiteSpace: errorExpanded ? 'normal' : 'nowrap' }}
                      onClick={() => setErrorExpanded(v => !v)}>
                      {file.error}
                    </Typography>
                  </Tooltip>
                )
                : <Typography variant='caption' color='text.disabled' sx={{ fontSize: 10 }}>{getSize(file.size)}</Typography>
            }
          </Box>

          <Stack direction='row' flexShrink={0}>
            {file.fileconverted && (
              <Tooltip title='Re-convert'>
                <IconButton size='small' onClick={(e) => { e.stopPropagation(); setFmtAnchor(e.currentTarget) }} sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                  <Autorenew sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            {file.fileconverted && (
              <Tooltip title={copied ? 'Copied!' : 'Copy to clipboard'}>
                <IconButton size='small' onClick={handleCopy} sx={{ p: 0.3, color: copied ? 'success.main' : 'text.disabled', '&:hover': { color: 'primary.main' } }}>
                  <ContentCopy sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            {!file.fileconverted && !file.error && (
              <Tooltip title='Override format for this file'>
                <Chip
                  label={file.overrideFormat ? file.overrideFormat.toUpperCase() : 'Format'}
                  size='small'
                  icon={<SwapHoriz sx={{ fontSize: '12px !important' }} />}
                  onClick={(e) => { e.stopPropagation(); setFmtAnchor(e.currentTarget) }}
                  color={file.overrideFormat ? 'secondary' : 'default'}
                  variant={file.overrideFormat ? 'filled' : 'outlined'}
                  sx={{ fontSize: 9, height: 18, borderRadius: 1, fontWeight: 700, cursor: 'pointer' }}
                />
              </Tooltip>
            )}
            {file.error && (
              <Tooltip title='Retry'>
                <IconButton size='small' onClick={(e) => { e.stopPropagation(); onRetry(index) }} sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                  <Refresh sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title='Rename'>
              <IconButton size='small' onClick={(e) => { e.stopPropagation(); setEditingIndex(editingIndex === index ? null : index) }}
                sx={{ p: 0.3, color: editingIndex === index ? 'primary.main' : 'text.disabled', '&:hover': { color: 'text.primary' } }}>
                <Edit sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title='Download'>
              <span>
                <IconButton size='small' disabled={!file.downloable} component='a' href={file.convertedUrl}
                  download={downloadName}
                  onClick={() => track('file_download', { format: file.outputFormat || 'webp', size_kb: Math.round(file.fileconverted?.size / 1024) })}
                  sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'primary.main' }, '&.Mui-disabled': { opacity: 0.3 } }}>
                  <Download sx={{ fontSize: 14 }} />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title='Remove'>
              <IconButton size='small' onClick={() => onRemove(index)}
                sx={{ p: 0.3, color: 'text.disabled', '&:hover': { color: 'error.main' } }}>
                <Clear sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Box>

      {/* Progress bar */}
      {loading && !file.fileconverted && !file.error && (
        <Box sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 8 }}>
          <LinearProgress variant={file.progress > 0 ? 'determinate' : 'indeterminate'} value={file.progress || 0} sx={{ height: 2, '& .MuiLinearProgress-bar': { transition: 'transform 0.1s linear' } }} />
        </Box>
      )}
    </Box>
  )
}
ImageCard.propTypes = {
  file: PropTypes.object.isRequired,
  index: PropTypes.number.isRequired,
  loading: PropTypes.bool,
  onPreview: PropTypes.func.isRequired,
  onConvert: PropTypes.func.isRequired,
  onRetry: PropTypes.func.isRequired,
  onRemove: PropTypes.func.isRequired,
  editingIndex: PropTypes.number,
  setEditingIndex: PropTypes.func.isRequired,
  files: PropTypes.array.isRequired,
  filenameTemplate: PropTypes.string,
  viewMode: PropTypes.string,
  selectMode: PropTypes.bool,
  selected: PropTypes.bool,
  onSelect: PropTypes.func,
  isPro: PropTypes.bool,
  onUpgrade: PropTypes.func
}

export default ImageCard
