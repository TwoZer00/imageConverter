import { PropTypes } from 'prop-types'
import { useState } from 'react'
import { Box, Button, CircularProgress, Divider, TextField } from '@mui/material'
import { DownloadForOffline } from '@mui/icons-material'
import { track, safeName, triggerDownload, getDownloadName } from '../../utils'

const BulkDownload = ({ files, selectedFiles, filenameTemplate }) => {
  const converted = (selectedFiles && selectedFiles.length >= 2 ? selectedFiles : files).filter(f => f.fileconverted && f.downloable)
  const [zipping, setZipping] = useState(false)
  const [zipName, setZipName] = useState('converted-images')
  if (converted.length < 2) return null

  const handleDownloadAll = async () => {
    setZipping(true)
    try {
      track('bulk_download', { count: converted.length })
      const { default: JSZip } = await import('jszip')
      const zip = new JSZip()
      converted.forEach((f, i) => zip.file(getDownloadName(f, i, filenameTemplate), f.fileconverted))
      const blob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(blob)
      triggerDownload(url, `${safeName(zipName) || 'converted-images'}.zip`)
      setTimeout(() => URL.revokeObjectURL(url), 100)
    } finally {
      setZipping(false)
    }
  }

  return (
    <>
      <Divider orientation='vertical' flexItem sx={{ height: 24, alignSelf: 'center' }} />
      <TextField size='small' value={zipName} onChange={e => setZipName(e.target.value.slice(0, 60))}
        inputProps={{ style: { fontSize: 12, padding: '5px 10px' }, maxLength: 60 }}
        sx={{ width: 160 }}
        InputProps={{ endAdornment: <Box component='span' sx={{ fontSize: 11, color: 'text.disabled', whiteSpace: 'nowrap' }}>.zip</Box> }}
      />
      <Button id='bulk-download-btn' variant='contained' disableElevation size='small'
        startIcon={zipping ? <CircularProgress size={13} color='inherit' /> : <DownloadForOffline sx={{ fontSize: 16 }} />}
        onClick={handleDownloadAll} disabled={zipping}
        sx={{ textWrap: 'nowrap', borderRadius: 2, fontSize: 12, fontWeight: 700 }}>
        {zipping ? 'Preparing…' : `Download all (${converted.length})`}
      </Button>
    </>
  )
}
BulkDownload.propTypes = { files: PropTypes.array.isRequired, selectedFiles: PropTypes.array, filenameTemplate: PropTypes.string }

export default BulkDownload
