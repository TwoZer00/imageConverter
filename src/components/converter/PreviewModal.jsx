import { PropTypes } from 'prop-types'
import { useState, useRef, useEffect } from 'react'
import { Box, Chip, Dialog, IconButton, Typography, Stack, alpha, useTheme } from '@mui/material'
import { Close, SwapHoriz, Download, KeyboardArrowLeft, KeyboardArrowRight } from '@mui/icons-material'
import { track, getSize, getSizeDiff, getDownloadName } from '../../utils'

const PreviewModal = ({ file, idx, total, onClose, onPrev, onNext }) => {
  const theme = useTheme()
  const sliderXRef = useRef(50)
  const [showSplit, setShowSplit] = useState(false)
  const [dims, setDims] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const panStartRef = useRef(null)
  const containerRef = useRef()
  const draggingRef = useRef(false)
  const hasBoth = file.convertedUrl && file.previewUrl

  // Reset zoom/pan when file changes
  useEffect(() => { setZoom(1); setPan({ x: 0, y: 0 }) }, [file])

  // Load image dimensions
  useEffect(() => {
    const src = file.convertedUrl || file.previewUrl
    if (!src) return
    const img = new Image()
    img.onload = () => setDims({ w: img.naturalWidth, h: img.naturalHeight })
    img.src = src
  }, [file])

  const onSliderMouseDown = (e) => {
    e.stopPropagation()
    e.preventDefault()
    draggingRef.current = true
    const move = (ev) => {
      if (!draggingRef.current) return
      const rect = containerRef.current?.getBoundingClientRect()
      if (!rect) return
      const clientX = ev.touches ? ev.touches[0].clientX : ev.clientX
      const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))
      sliderXRef.current = pct
      const overlay = containerRef.current.querySelector('[data-split-overlay]')
      const line = containerRef.current.querySelector('[data-split-line]')
      const handle = containerRef.current.querySelector('[data-split-handle]')
      if (overlay) overlay.style.width = `${pct}%`
      if (line) line.style.left = `${pct}%`
      if (handle) handle.style.left = `${pct}%`
    }
    const up = (ev) => {
      if (!draggingRef.current) return
      draggingRef.current = false
      const rect = containerRef.current?.getBoundingClientRect()
      if (rect) {
        const clientX = ev.changedTouches ? ev.changedTouches[0].clientX : ev.clientX
        const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100))
        sliderXRef.current = pct
        // trigger re-render to sync initial split position
        setShowSplit(v => v)
      }
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', up)
  }

  const handleImageMouseDown = (e) => {
    if (zoom <= 1) return
    e.preventDefault()
    panStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y }
    const move = (ev) => {
      if (!panStartRef.current) return
      setPan({ x: panStartRef.current.px + ev.clientX - panStartRef.current.mx, y: panStartRef.current.py + ev.clientY - panStartRef.current.my })
    }
    const up = () => { panStartRef.current = null; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  const wheelContainerRef = useRef()
  useEffect(() => {
    const el = wheelContainerRef.current
    if (!el) return
    const handler = (e) => { e.preventDefault(); setZoom(z => Math.min(4, Math.max(1, z - e.deltaY * 0.001))) }
    el.addEventListener('wheel', handler, { passive: false })
    return () => el.removeEventListener('wheel', handler)
  }, [])

  const handleZoomClick = () => {
    if (showSplit) return
    if (zoom > 1) { setZoom(1); setPan({ x: 0, y: 0 }) } else { setZoom(2); setPan({ x: 0, y: 0 }) }
  }

  return (
    <Dialog open maxWidth='lg' fullWidth onClose={onClose}
      PaperProps={{ sx: { m: 1, overflow: 'hidden', backgroundColor: theme.palette.mode === 'dark' ? '#0a0a0a' : '#111', borderRadius: 4, border: `1px solid ${alpha(theme.palette.common.white, 0.08)}` } }}>
      <Box display='flex' flexDirection='column' sx={{ maxHeight: '95vh' }}>

        {/* Image area */}
        <Box ref={containerRef} position='relative' flex={1}
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', userSelect: 'none', minHeight: 300 }}>

          {showSplit && hasBoth
            ? (
              <>
                <Box component='img' src={file.convertedUrl} alt='converted'
                  sx={{ width: '100%', maxHeight: '80vh', objectFit: 'contain', display: 'block' }} />
                <Box data-split-overlay='' sx={{ position: 'absolute', inset: 0, overflow: 'hidden', width: `${sliderXRef.current}%` }}>
                  <Box component='img' src={file.previewUrl} alt='original'
                    sx={{ position: 'absolute', top: 0, left: 0, height: '100%', width: containerRef.current?.offsetWidth || 800, maxWidth: 'none', objectFit: 'contain', display: 'block' }} />
                </Box>
                <Box data-split-line='' sx={{ position: 'absolute', top: 0, bottom: 0, left: `${sliderXRef.current}%`, width: 2, background: 'linear-gradient(to bottom, rgba(255,255,255,0.9), rgba(255,255,255,0.5))', boxShadow: '0 0 12px rgba(255,255,255,0.4)', zIndex: 3, transform: 'translateX(-50%)' }} />
                <Box data-split-handle='' onMouseDown={onSliderMouseDown} onTouchStart={onSliderMouseDown}
                  sx={{ position: 'absolute', top: '50%', left: `${sliderXRef.current}%`, transform: 'translate(-50%,-50%)', width: 40, height: 40, borderRadius: '50%', backgroundColor: '#fff', boxShadow: '0 2px 12px rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'ew-resize', zIndex: 4, border: '2px solid rgba(0,0,0,0.1)' }}>
                  <SwapHoriz sx={{ fontSize: 20, color: '#333' }} />
                </Box>
                <Chip label='Before' size='small' sx={{ position: 'absolute', left: 12, bottom: 12, fontSize: 10, height: 22, borderRadius: 1.5, backdropFilter: 'blur(6px)', backgroundColor: alpha(theme.palette.common.black, 0.6), color: '#fff', border: `1px solid ${alpha(theme.palette.common.white, 0.15)}` }} />
                <Chip label='After' size='small' sx={{ position: 'absolute', right: 12, bottom: 12, fontSize: 10, height: 22, borderRadius: 1.5, backdropFilter: 'blur(6px)', backgroundColor: alpha(theme.palette.primary.main, 0.85), color: '#fff' }} />
              </>
            )
            : (
              <Box ref={wheelContainerRef} onMouseDown={handleImageMouseDown}
                sx={{ overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', maxHeight: '80vh', cursor: zoom > 1 ? 'grab' : 'zoom-in' }}
                onClick={handleZoomClick}>
                <Box component='img' src={file.convertedUrl || file.previewUrl} alt={file.name}
                  sx={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain', display: 'block', transform: `scale(${zoom}) translate(${pan.x / zoom}px, ${pan.y / zoom}px)`, transformOrigin: 'center', transition: zoom === 1 ? 'transform 0.2s' : 'none', userSelect: 'none', pointerEvents: 'none' }} />
              </Box>
            )
          }

          {/* Nav arrows */}
          {onPrev && (
            <IconButton onClick={onPrev}
              sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', zIndex: 10, backgroundColor: alpha(theme.palette.common.white, 0.08), backdropFilter: 'blur(8px)', color: '#fff', border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`, '&:hover': { backgroundColor: alpha(theme.palette.common.white, 0.18) } }}>
              <KeyboardArrowLeft />
            </IconButton>
          )}
          {onNext && (
            <IconButton onClick={onNext}
              sx={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', zIndex: 10, backgroundColor: alpha(theme.palette.common.white, 0.08), backdropFilter: 'blur(8px)', color: '#fff', border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`, '&:hover': { backgroundColor: alpha(theme.palette.common.white, 0.18) } }}>
              <KeyboardArrowRight />
            </IconButton>
          )}

          {/* Close */}
          <IconButton onClick={onClose}
            sx={{ position: 'absolute', right: 12, top: 12, backgroundColor: alpha(theme.palette.common.white, 0.08), backdropFilter: 'blur(8px)', color: '#fff', border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`, '&:hover': { backgroundColor: alpha(theme.palette.common.white, 0.18) } }}>
            <Close sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>

        {/* Bottom toolbar — always visible */}
        <Box sx={{ borderTop: `1px solid ${alpha(theme.palette.common.white, 0.07)}`, backgroundColor: alpha(theme.palette.common.white, 0.03), px: 2, py: 1.25 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent='space-between' gap={1}>

            {/* File info */}
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: 12, fontWeight: 600, color: alpha(theme.palette.common.white, 0.85), mb: 0.25 }}>{file.name}</Typography>
              <Stack direction='row' alignItems='center' gap={1} flexWrap='wrap'>
                {dims && (
                  <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.35) }}>{dims.w} × {dims.h}px</Typography>
                )}
                {file.fileconverted
                  ? (
                    <Stack direction='row' alignItems='center' gap={0.5}>
                      <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.35) }}>{getSize(file.size)}</Typography>
                      <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.25) }}>→</Typography>
                      {(() => {
                        const d = getSizeDiff(file, file.fileconverted)
                        return (
                          <>
                            <Typography sx={{ fontSize: 10, fontWeight: 700, color: d > 0 ? theme.palette.success.light : theme.palette.error.light }}>
                              {getSize(file.fileconverted.size)}
                            </Typography>
                            <Chip label={d > 0 ? `↓${d}%` : `↑${Math.abs(d)}%`} size='small'
                              sx={{ fontSize: 9, height: 15, borderRadius: 1, fontWeight: 700, backgroundColor: d > 0 ? alpha(theme.palette.success.main, 0.15) : alpha(theme.palette.error.main, 0.15), color: d > 0 ? theme.palette.success.light : theme.palette.error.light }} />
                          </>
                        )
                      })()}
                    </Stack>
                  )
                  : <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.35) }}>{getSize(file.size)}</Typography>
                }
                {total > 1 && (
                  <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.25) }}>{idx + 1} / {total}</Typography>
                )}
              </Stack>
            </Box>

            {/* Actions */}
            <Stack direction='row' alignItems='center' gap={1} flexShrink={0}>
              {hasBoth && (
                <Chip
                  icon={<SwapHoriz sx={{ fontSize: '13px !important', color: showSplit ? '#fff !important' : `${alpha(theme.palette.common.white, 0.5)} !important` }} />}
                  label={showSplit ? 'Hide compare' : 'Compare'}
                  size='small'
                  onClick={() => setShowSplit(v => !v)}
                  sx={{
                    cursor: 'pointer', fontSize: 11, height: 26, borderRadius: 2,
                    backgroundColor: showSplit ? alpha(theme.palette.primary.main, 0.8) : alpha(theme.palette.common.white, 0.08),
                    color: showSplit ? '#fff' : alpha(theme.palette.common.white, 0.6),
                    border: `1px solid ${showSplit ? alpha(theme.palette.primary.main, 0.5) : alpha(theme.palette.common.white, 0.12)}`,
                    '&:hover': { backgroundColor: showSplit ? alpha(theme.palette.primary.main, 0.9) : alpha(theme.palette.common.white, 0.14) }
                  }}
                />
              )}
              {file.downloable && (
                <Chip
                  icon={<Download sx={{ fontSize: '13px !important', color: `${alpha(theme.palette.common.white, 0.6)} !important` }} />}
                  label='Download'
                  size='small'
                  component='a'
                  href={file.convertedUrl}
                  download={getDownloadName(file)}
                  onClick={() => track('file_download', { format: file.outputFormat || 'webp', size_kb: Math.round(file.fileconverted?.size / 1024) })}
                  sx={{
                    cursor: 'pointer', fontSize: 11, height: 26, borderRadius: 2,
                    backgroundColor: alpha(theme.palette.common.white, 0.08), color: alpha(theme.palette.common.white, 0.6),
                    border: `1px solid ${alpha(theme.palette.common.white, 0.12)}`,
                    '&:hover': { backgroundColor: alpha(theme.palette.common.white, 0.14), color: '#fff' },
                    textDecoration: 'none'
                  }}
                />
              )}
            </Stack>
          </Stack>

          {/* Keyboard hints */}
          <Stack direction='row' gap={1.5} mt={0.75} flexWrap='wrap'>
            {(onPrev || onNext) && (
              <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.2) }}>
                <kbd style={{ fontFamily: 'inherit', backgroundColor: alpha(theme.palette.common.white, 0.08), borderRadius: 3, padding: '1px 4px', fontSize: 9 }}>←</kbd>
                {' '}<kbd style={{ fontFamily: 'inherit', backgroundColor: alpha(theme.palette.common.white, 0.08), borderRadius: 3, padding: '1px 4px', fontSize: 9 }}>→</kbd>
                {' '}navigate
              </Typography>
            )}
            <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.2) }}>
              <kbd style={{ fontFamily: 'inherit', backgroundColor: alpha(theme.palette.common.white, 0.08), borderRadius: 3, padding: '1px 4px', fontSize: 9 }}>Esc</kbd>
              {' '}close
            </Typography>
            {!showSplit && (
              <Typography sx={{ fontSize: 10, color: alpha(theme.palette.common.white, 0.2) }}>
                {zoom > 1 ? 'click to reset zoom · scroll to zoom' : 'click to zoom · scroll to zoom'}
              </Typography>
            )}
          </Stack>
        </Box>
      </Box>
    </Dialog>
  )
}
PreviewModal.propTypes = {
  file: PropTypes.object.isRequired,
  idx: PropTypes.number.isRequired,
  total: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
  onPrev: PropTypes.func,
  onNext: PropTypes.func
}

export default PreviewModal
