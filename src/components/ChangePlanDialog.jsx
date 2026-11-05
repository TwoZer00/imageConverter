import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Stack, CircularProgress, Alert, Box } from '@mui/material'
import PropTypes from 'prop-types'
import { changePlan } from '../services/payments'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { PLANS as AUTH_PLANS } from '../hooks/useAuth'

export default function ChangePlanDialog ({ open, onClose, user, currentPlan, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const targetPlan = currentPlan === 'pro' ? 'power' : 'pro'
  const target = { label: AUTH_PLANS[targetPlan].label, price: AUTH_PLANS[targetPlan].price, maxSize: AUTH_PLANS[targetPlan].maxBytesLabel, planId: AUTH_PLANS[targetPlan].stripePlanId }
  const current = { label: AUTH_PLANS[currentPlan]?.label ?? AUTH_PLANS.pro.label, price: AUTH_PLANS[currentPlan]?.price ?? AUTH_PLANS.pro.price, maxSize: AUTH_PLANS[currentPlan]?.maxBytesLabel ?? AUTH_PLANS.pro.maxBytesLabel }

  const handleConfirm = async () => {
    setLoading(true)
    setError(null)
    try {
      const [snap, idToken] = await Promise.all([getDoc(doc(db, 'users', user.uid)), user.getIdToken()])
      const subscriptionId = snap.data()?.subscriptionId ?? snap.data()?.stripeSubscriptionId
      if (!subscriptionId) throw new Error('Subscription ID not found. Try refreshing the page.')
      await changePlan(subscriptionId, target.planId, idToken)
      await user.getIdToken(true)
      onSuccess(targetPlan)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { borderRadius: 3, minWidth: 300, maxWidth: 360 } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography fontWeight={700} fontSize={15}>
          {targetPlan === 'power' ? 'Upgrade to Power' : 'Downgrade to Pro'}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Stack gap={1.5}>
          <Stack direction='row' gap={1}>
            <Box flex={1} sx={{ p: 1.5, borderRadius: 2, bgcolor: 'action.hover', opacity: 0.6 }}>
              <Typography fontSize={12} fontWeight={600}>{current.label} (current)</Typography>
              <Typography fontSize={11} color='text.secondary'>{current.price} · {current.maxSize}</Typography>
            </Box>
            <Box flex={1} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'primary.main' }}>
              <Typography fontSize={12} fontWeight={600} color='primary'>{target.label} (new)</Typography>
              <Typography fontSize={11} color='text.secondary'>{target.price} · {target.maxSize}</Typography>
            </Box>
          </Stack>
          <Typography fontSize={12} color='text.secondary'>
            {targetPlan === 'power'
              ? 'Prorated charges apply immediately.'
              : 'Downgrade takes effect at next billing cycle.'}
          </Typography>
          {error && <Alert severity='error' sx={{ fontSize: 12 }}>{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
        <Button onClick={onClose} size='small' sx={{ flex: 1, fontSize: 12, borderRadius: 2 }} disabled={loading}>Cancel</Button>
        <Button onClick={handleConfirm} size='small' variant='contained' disableElevation
          disabled={loading} startIcon={loading ? <CircularProgress size={13} color='inherit' /> : null}
          sx={{ flex: 1, fontSize: 12, borderRadius: 2 }}>
          {loading ? 'Switching…' : `Switch to ${target.label}`}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

ChangePlanDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  user: PropTypes.object.isRequired,
  currentPlan: PropTypes.string.isRequired,
  onSuccess: PropTypes.func.isRequired
}
