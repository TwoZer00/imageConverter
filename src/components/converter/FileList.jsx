import { PropTypes } from 'prop-types'
import { useState, useMemo, useCallback } from 'react'
import { Box, Stack, Chip, Typography, useTheme, alpha, Skeleton, IconButton, Tooltip, Menu, MenuItem } from '@mui/material'
import { ImageOutlined, IndeterminateCheckBox, CheckBox, CheckBoxOutlineBlank, Sort, Delete, GridView, ViewList } from '@mui/icons-material'
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import ImageCard from './ImageCard'
import { getDropFiles } from '../../utils'
import { FREE_MAX_QUALITY } from '../../hooks/useAuth'

const SORT_OPTIONS = [
  { value: 'default', label: 'Default order' },
  { value: 'name', label: 'Name' },
  { value: 'size_asc', label: 'Size (small first)' },
  { value: 'size_desc', label: 'Size (large first)' },
  { value: 'status', label: 'Status' },
]

const SortableCard = ({ id, selected, onSelect, selectMode, isPro, onUpgrade, ...props }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <Box ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      sx={{ position: 'relative' }}
      {...attributes} {...(selectMode ? {} : listeners)}>
      <ImageCard {...props} selectMode={selectMode} selected={selected} onSelect={onSelect} isPro={isPro} onUpgrade={onUpgrade} />
    </Box>
  )
}
SortableCard.propTypes = { id: PropTypes.string.isRequired, selected: PropTypes.bool, onSelect: PropTypes.func, selectMode: PropTypes.bool, isPro: PropTypes.bool, onUpgrade: PropTypes.func }

const FileList = ({ files, inputRef, addFiles, loading, onRetry, onPreview, onConvert, onRemove, filenameTemplate, viewMode, setViewMode, selected, setSelected, selectMode, setSelectMode, isPro, onUpgrade }) => {
  const theme = useTheme()
  const [data, setData] = files
  const [editingIndex, setEditingIndex] = useState(null)
  const [dragOver, setDragOver] = useState(false)
  const [sortBy, setSortBy] = useState('default')
  const [sortAnchor, setSortAnchor] = useState(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  const handleRemove = (index) => {
    setSelected(s => { const n = new Set(s); n.delete(index); return n })
    onRemove(index)
    inputRef.current.value = ''
  }

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id || sortBy !== 'default') return
    const oldIdx = data.findIndex(f => `${f.name}-${f.lastModified}` === active.id)
    const newIdx = data.findIndex(f => `${f.name}-${f.lastModified}` === over.id)
    if (oldIdx !== -1 && newIdx !== -1) setData(arrayMove(data, oldIdx, newIdx))
  }

  const sortedData = useMemo(() => {
    if (sortBy === 'default') return data
    const copy = [...data]
    if (sortBy === 'name') copy.sort((a, b) => a.name.localeCompare(b.name))
    if (sortBy === 'size_asc') copy.sort((a, b) => a.size - b.size)
    if (sortBy === 'size_desc') copy.sort((a, b) => b.size - a.size)
    if (sortBy === 'status') copy.sort((a, b) => {
      const rank = f => f.error ? 2 : f.fileconverted ? 1 : 0
      return rank(a) - rank(b)
    })
    return copy
  }, [data, sortBy])

  const errorIndices = data.map((f, i) => f.error ? i : -1).filter(i => i !== -1)
  const allSelected = selected.size === data.length && data.length > 0
  const someSelected = selected.size > 0 && !allSelected
  const allErrorsSelected = errorIndices.length > 0 && errorIndices.every(i => selected.has(i))

  const toggleSelectAll = () => {
    if (allSelected) setSelected(new Set())
    else setSelected(new Set(data.map((_, i) => i)))
  }

  const handleBatchRemove = () => {
    const indices = [...selected].sort((a, b) => b - a)
    indices.forEach(i => onRemove(i))
    setSelected(new Set())
    setSelectMode(false)
  }

  const dropProps = {
    onDragOver: (e) => { e.preventDefault() },
    onDrop: (e) => { e.preventDefault(); e.stopPropagation(); addFiles(getDropFiles(e), 'drop') }
  }

  const emptyDropProps = {
    onDragOver: (e) => { e.preventDefault(); setDragOver(true) },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false) },
    onDrop: (e) => { e.preventDefault(); setDragOver(false); addFiles(getDropFiles(e), 'drop') }
  }

  const handleSelect = useCallback((realIndex) => {
    setSelected(s => { const n = new Set(s); n.has(realIndex) ? n.delete(realIndex) : n.add(realIndex); return n })
  }, [setSelected])

  if (data.length === 0) {
    return (
      <Box {...emptyDropProps} onClick={() => inputRef.current.click()}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1, height: '100%', cursor: 'pointer', p: 3 }}>
        <Box sx={{
          width: '100%', maxWidth: 440,
          border: '1.5px dashed',
          borderColor: dragOver ? 'primary.main' : alpha(theme.palette.text.primary, 0.12),
          borderRadius: 3,
          py: 6, px: 4,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5,
          transition: 'all 0.15s ease',
          backgroundColor: dragOver ? alpha(theme.palette.primary.main, 0.04) : alpha(theme.palette.background.paper, 0.5),
          transform: dragOver ? 'scale(1.01)' : 'scale(1)',
        }}>
          <Box sx={{
            width: 64, height: 64, borderRadius: 2,
            background: dragOver
              ? `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.15)}, ${alpha(theme.palette.secondary.main, 0.15)})`
              : alpha(theme.palette.text.primary, 0.04),
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid', borderColor: dragOver ? alpha(theme.palette.primary.main, 0.3) : alpha(theme.palette.text.primary, 0.08)
          }}>
            <ImageOutlined sx={{ fontSize: 32, color: dragOver ? 'primary.main' : alpha(theme.palette.text.primary, 0.2), transition: 'color 0.15s' }} />
          </Box>
          <Box textAlign='center'>
            <Typography fontWeight={600} fontSize={15} color={dragOver ? 'primary' : 'text.primary'} sx={{ mb: 0.5 }}>
              {dragOver ? 'Drop to add' : 'Drop images here'}
            </Typography>
            <Typography color='text.secondary' fontSize={12}>or click to browse &middot; paste from clipboard</Typography>
          </Box>

          <Stack direction='row' gap={0.5} flexWrap='wrap' justifyContent='center'>
            {['JPEG', 'PNG', 'GIF', 'WEBP', 'BMP', 'HEIC'].map(fmt => (
              <Chip key={fmt} label={fmt} size='small' variant='outlined'
                sx={{ fontSize: 10, height: 20, borderRadius: 1, fontWeight: 600, letterSpacing: 0.3, borderColor: alpha(theme.palette.text.primary, 0.12), color: 'text.secondary' }} />
            ))}
          </Stack>

          <Stack direction='row' gap={2} flexWrap='wrap' justifyContent='center'>
            {[['↵ Enter', 'convert'], ['Ctrl+V', 'paste'], ['Ctrl+Shift+D', 'download all']].map(([key, label]) => (
              <Typography key={key} variant='caption' color='text.disabled' sx={{ fontSize: 10 }}>
                <kbd style={{ fontFamily: 'inherit', backgroundColor: alpha(theme.palette.text.primary, 0.06), border: `1px solid ${alpha(theme.palette.text.primary, 0.1)}`, borderRadius: 3, padding: '1px 5px', fontSize: 9 }}>{key}</kbd>
                {' '}{label}
              </Typography>
            ))}
          </Stack>
        </Box>
      </Box>
    )
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sortedData.map(f => `${f.name}-${f.lastModified}`)} strategy={rectSortingStrategy}>
        {/* Toolbar */}
        <Stack direction='row' alignItems='center' mb={2} gap={1} px={2} pt={1} pb={1}
          sx={{ borderBottom: 1, borderColor: 'divider', backgroundColor: 'background.paper', flexWrap: 'wrap', flexShrink: 0 }}>
          <Tooltip title={selectMode ? 'Exit select mode' : 'Select files'}>
            <Chip
              icon={<CheckBoxOutlineBlank sx={{ fontSize: '14px !important' }} />}
              label='Select'
              size='small'
              onClick={() => { setSelectMode(v => !v); setSelected(new Set()) }}
              color={selectMode ? 'primary' : 'default'}
              variant={selectMode ? 'filled' : 'outlined'}
              sx={{ fontSize: 11, height: 26, cursor: 'pointer', fontWeight: 600 }}
            />
          </Tooltip>

          {selectMode && (
            <>
              <IconButton size='small' onClick={toggleSelectAll}
                sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 0.5, color: 'text.secondary' }}>
                {allSelected ? <CheckBox sx={{ fontSize: 16, color: 'primary.main' }} /> : someSelected ? <IndeterminateCheckBox sx={{ fontSize: 16 }} /> : <CheckBoxOutlineBlank sx={{ fontSize: 16 }} />}
              </IconButton>
              <Typography variant='caption' color='text.secondary' sx={{ fontSize: 11 }}>{selected.size} selected</Typography>
              {errorIndices.length > 0 && (
                <Tooltip title={allErrorsSelected ? 'Deselect errors' : 'Select errors'}>
                  <Chip
                    label='Errors'
                    size='small'
                    onClick={() => {
                      if (allErrorsSelected) setSelected(s => { const n = new Set(s); errorIndices.forEach(i => n.delete(i)); return n })
                      else setSelected(s => { const n = new Set(s); errorIndices.forEach(i => n.add(i)); return n })
                    }}
                    color={allErrorsSelected ? 'error' : 'default'}
                    variant={allErrorsSelected ? 'filled' : 'outlined'}
                    sx={{ fontSize: 11, height: 26, cursor: 'pointer', fontWeight: 600 }}
                  />
                </Tooltip>
              )}
              {selected.size > 0 && (
                <Tooltip title='Remove selected'>
                  <IconButton size='small' onClick={handleBatchRemove}
                    sx={{ border: 1, borderColor: 'error.main', borderRadius: 1.5, p: 0.5, color: 'error.main' }}>
                    <Delete sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              )}
            </>
          )}

          <Box flex={1} />

          <Tooltip title={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}>
            <IconButton size='small' onClick={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
              sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 0.5, color: 'text.secondary' }}>
              {viewMode === 'grid' ? <ViewList sx={{ fontSize: 16 }} /> : <GridView sx={{ fontSize: 16 }} />}
            </IconButton>
          </Tooltip>

          <Tooltip title='Sort'>
            <IconButton size='small' onClick={e => setSortAnchor(e.currentTarget)}
              sx={{ border: 1, borderColor: sortBy !== 'default' ? 'primary.main' : 'divider', borderRadius: 1.5, p: 0.5, color: sortBy !== 'default' ? 'primary.main' : 'text.disabled' }}>
              <Sort sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Menu anchorEl={sortAnchor} open={Boolean(sortAnchor)} onClose={() => setSortAnchor(null)}>
            {SORT_OPTIONS.map(o => (
              <MenuItem key={o.value} dense selected={sortBy === o.value} onClick={() => { setSortBy(o.value); setSortAnchor(null) }} sx={{ fontSize: 12 }}>
                {o.label}
              </MenuItem>
            ))}
          </Menu>
        </Stack>
        <Box {...dropProps} sx={viewMode === 'list'
          ? { display: 'flex', flexDirection: 'column', gap: 1, px: 2, pb: 2, width: '100%' }
          : { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)', xl: 'repeat(5, 1fr)' }, gap: 2, px: 2, pb: 2, width: '100%' }
        }>
          {sortedData.map((file, index) => {
            const realIndex = data.indexOf(file)
            return (
              <SortableCard
                key={`${file.name}-${file.lastModified}`}
                id={`${file.name}-${file.lastModified}`}
                file={file} index={realIndex} loading={loading}
                onPreview={onPreview} onConvert={onConvert} onRetry={onRetry} onRemove={handleRemove}
                editingIndex={editingIndex} setEditingIndex={setEditingIndex} files={[data, setData]}
                selectMode={selectMode} selected={selected.has(realIndex)}
                onSelect={() => handleSelect(realIndex)}
                filenameTemplate={filenameTemplate} viewMode={viewMode}
                isPro={isPro} onUpgrade={onUpgrade}
              />
            )
          })}

          {/* Skeleton cards while adding */}
          {loading && data.filter(f => !f.fileconverted && !f.error).length === 0 && (
            Array.from({ length: 2 }).map((_, i) => (
              <Box key={`sk-${i}`} sx={{ borderRadius: 3.5, overflow: 'hidden', aspectRatio: viewMode === 'list' ? 'unset' : '4/3', height: viewMode === 'list' ? 64 : undefined }}>
                <Skeleton variant='rectangular' width='100%' height='100%' sx={{ borderRadius: 3.5 }} />
              </Box>
            ))
          )}

          {/* Add more card */}
          <Box component='label' htmlFor='input-file'
            sx={{
              borderRadius: 2,
              border: '2px dashed',
              borderColor: alpha(theme.palette.text.primary, 0.1),
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1,
              aspectRatio: viewMode === 'list' ? 'unset' : '4/3',
              height: viewMode === 'list' ? 56 : undefined,
              cursor: 'pointer', transition: 'all 0.2s',
              '&:hover': { borderColor: alpha(theme.palette.primary.main, 0.4), backgroundColor: alpha(theme.palette.primary.main, 0.03) }
            }}>
            <Typography variant='caption' sx={{ color: 'text.disabled', fontWeight: 500, fontSize: 12 }}>
              + Add more images
            </Typography>
          </Box>
        </Box>


      </SortableContext>
    </DndContext>
  )
}
FileList.propTypes = {
  files: PropTypes.array.isRequired,
  inputRef: PropTypes.object.isRequired,
  addFiles: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  onRetry: PropTypes.func,
  onPreview: PropTypes.func,
  onConvert: PropTypes.func,
  onRemove: PropTypes.func.isRequired,
  filenameTemplate: PropTypes.string,
  viewMode: PropTypes.string,
  setViewMode: PropTypes.func,
  selected: PropTypes.instanceOf(Set),
  setSelected: PropTypes.func,
  selectMode: PropTypes.bool,
  setSelectMode: PropTypes.func,
  isPro: PropTypes.bool,
  onUpgrade: PropTypes.func
}

export default FileList
