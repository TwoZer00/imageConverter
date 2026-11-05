import { useState, useEffect } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Stack, CircularProgress, Alert, Box, IconButton, Tooltip } from '@mui/material'
import { ContentCopy, Refresh, DeleteOutline } from '@mui/icons-material'
import PropTypes from 'prop-types'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { generateApiKey, revokeApiKey } from '../services/payments'

const BASE_URL = import.meta.env.VITE_API_URL

export default function ApiKeyDialog ({ open, onClose, user }) {
  const [apiKey, setApiKey] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!open || !user) return
    getDoc(doc(db, 'users', user.uid)).then(snap => {
      setApiKey(snap.data()?.apiKey || null)
    })
  }, [open, user])

  const handleGenerate = async () => {
    setLoading(true)
    setError(null)
    try {
      const idToken = await user.getIdToken()
      const { apiKey: key } = await generateApiKey(idToken)
      setApiKey(key)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleRevoke = async () => {
    setLoading(true)
    setError(null)
    try {
      const idToken = await user.getIdToken()
      await revokeApiKey(idToken)
      setApiKey(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const curlExample = apiKey
    ? `curl -X POST ${BASE_URL}/api/image/converter?format=jpeg \\\n  -H "Authorization: ApiKey ${apiKey}" \\\n  -F "image=@photo.png"`
    : ''

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { borderRadius: 3, minWidth: 360, maxWidth: 480 } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography fontWeight={700} fontSize={15}>API Access</Typography>
        <Typography fontSize={12} color='text.secondary'>Power plan · Use your API key to call the converter directly</Typography>
      </DialogTitle>
      <DialogContent>
        <Stack gap={2}>
          {error && <Alert severity='error' sx={{ fontSize: 12 }}>{error}</Alert>}

          <Box>
            <Typography fontSize={12} color='text.secondary' mb={0.75}>Your API key</Typography>
            {apiKey ? (
              <Stack direction='row' alignItems='center' gap={1}>
                <Box sx={{ flex: 1, fontFamily: 'monospace', fontSize: 12, px: 1.5, py: 1, borderRadius: 1.5, bgcolor: 'action.hover', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {apiKey}
                </Box>
                <Tooltip title={copied ? 'Copied!' : 'Copy'}>
                  <IconButton size='small' onClick={() => handleCopy(apiKey)}><ContentCopy sx={{ fontSize: 15 }} /></IconButton>
                </Tooltip>
                <Tooltip title='Regenerate'>
                  <IconButton size='small' onClick={handleGenerate} disabled={loading}><Refresh sx={{ fontSize: 15 }} /></IconButton>
                </Tooltip>
                <Tooltip title='Revoke'>
                  <IconButton size='small' onClick={handleRevoke} disabled={loading} sx={{ color: 'error.main' }}><DeleteOutline sx={{ fontSize: 15 }} /></IconButton>
                </Tooltip>
              </Stack>
            ) : (
              <Button size='small' variant='outlined' onClick={handleGenerate} disabled={loading}
                startIcon={loading ? <CircularProgress size={13} color='inherit' /> : null}
                sx={{ fontSize: 12, borderRadius: 2 }}>
                {loading ? 'Generating…' : 'Generate API key'}
              </Button>
            )}
          </Box>

          {apiKey && (
            <Box>
              <Stack direction='row' alignItems='center' justifyContent='space-between' mb={0.75}>
                <Typography fontSize={12} color='text.secondary'>Example</Typography>
                <Tooltip title={copied ? 'Copied!' : 'Copy'}>
                  <IconButton size='small' onClick={() => handleCopy(curlExample)}><ContentCopy sx={{ fontSize: 13 }} /></IconButton>
                </Tooltip>
              </Stack>
              <Box sx={{ fontFamily: 'monospace', fontSize: 11, px: 1.5, py: 1.25, borderRadius: 1.5, bgcolor: 'action.hover', whiteSpace: 'pre-wrap', wordBreak: 'break-all', color: 'text.secondary' }}>
                {curlExample}
              </Box>
            </Box>
          )}

          <Typography fontSize={11} color='text.disabled'>
            Generating a new key does not revoke the previous one. Use Revoke to invalidate it.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2 }}>
        <Button onClick={onClose} size='small' variant='contained' disableElevation sx={{ fontSize: 12, borderRadius: 2 }}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}

ApiKeyDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  user: PropTypes.object.isRequired
}
