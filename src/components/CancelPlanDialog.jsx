import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, CircularProgress, Alert } from '@mui/material'
import PropTypes from 'prop-types'
import { PLANS } from '../hooks/useAuth'

export default function CancelPlanDialog ({ open, onClose, onConfirm, plan = 'pro' }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleConfirm = async () => {
    setLoading(true)
    setError(null)
    try {
      await onConfirm()
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { borderRadius: 3, minWidth: 300, maxWidth: 340 } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography fontWeight={700} fontSize={15}>Cancel {PLANS[plan]?.label ?? 'Pro'} plan</Typography>
      </DialogTitle>
      <DialogContent>
        <Typography fontSize={13} color='text.secondary'>
          You'll lose access to unlimited conversions, larger file sizes, and bulk ZIP downloads at the end of your billing period.
        </Typography>
        {error && <Alert severity='error' sx={{ fontSize: 12, mt: 1 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
        <Button onClick={onClose} size='small' sx={{ flex: 1, fontSize: 12, borderRadius: 2 }} disabled={loading}>Keep Pro</Button>
        <Button onClick={handleConfirm} size='small' variant='contained' color='error' disableElevation
          disabled={loading} startIcon={loading ? <CircularProgress size={13} color='inherit' /> : null}
          sx={{ flex: 1, fontSize: 12, borderRadius: 2 }}>
          {loading ? 'Cancelling…' : 'Cancel plan'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

CancelPlanDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  plan: PropTypes.string
}
