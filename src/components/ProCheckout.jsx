import { useState } from 'react'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Stack, CircularProgress, Alert, Box } from '@mui/material'
import PropTypes from 'prop-types'
import { subscribe, syncUser } from '../services/payments'
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { PLANS } from '../hooks/useAuth'

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY)

const PLAN_AMOUNTS = { pro: 400, power: 700 }

function CheckoutForm ({ user, plan, onSuccess, onClose }) {
  const config = PLANS[plan]
  const stripe = useStripe()
  const elements = useElements()
  const [loading, setLoading] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!stripe || !elements) return
    setLoading(true)
    setError(null)
    try {
      const { error: submitError } = await elements.submit()
      if (submitError) throw new Error(submitError.message)

      const { paymentMethod, error: pmError } = await stripe.createPaymentMethod({ elements })
      if (pmError) throw new Error(pmError.message)

      const [userSnap, idToken] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        user.getIdToken()
      ])
      const existingCustomerId = userSnap.data()?.stripeCustomerId || null

      await subscribe(paymentMethod.id, config.stripePlanId, plan, existingCustomerId, idToken)
      if (import.meta.env.DEV) {
        await syncUser(idToken)
        const result = await user.getIdToken(true).then(() => user.getIdTokenResult())
        onSuccess(result.claims.plan ?? plan)
      } else {
        setLoading(false)
        setWaiting(true)
        // Poll until the custom claim is set by the webhook (up to 30s)
        let confirmedPlan = null
        for (let i = 0; i < 10; i++) {
          await new Promise(r => setTimeout(r, 3000))
          const result = await user.getIdToken(true).then(() => user.getIdTokenResult())
          if (result.claims.plan === 'pro' || result.claims.plan === 'power') {
            confirmedPlan = result.claims.plan
            break
          }
        }
        if (!confirmedPlan) throw new Error('Payment processed but plan activation is taking longer than expected. Please refresh the page.')
        onSuccess(confirmedPlan)
      }
    } catch (err) {
      setError(err.message)
      setWaiting(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap={2}>
        <Box sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
          <PaymentElement />
        </Box>
        {error && <Alert severity='error' sx={{ fontSize: 12 }}>{error}</Alert>}
        {waiting && <Alert severity='info' sx={{ fontSize: 12 }}>Confirming payment… this may take a few seconds.</Alert>}
        <Stack direction='row' gap={1}>
          <Button onClick={onClose} size='small' sx={{ flex: 1, fontSize: 12, borderRadius: 2 }} disabled={loading}>Cancel</Button>
          <Button type='submit' variant='contained' disableElevation size='small'
            disabled={!stripe || loading || waiting} sx={{ flex: 1, fontSize: 12, borderRadius: 2 }}
            startIcon={(loading || waiting) ? <CircularProgress size={13} color='inherit' /> : null}>
            {waiting ? 'Confirming…' : loading ? 'Processing…' : `Subscribe — ${config.price}/mo`}
          </Button>
        </Stack>
      </Stack>
    </form>
  )
}

CheckoutForm.propTypes = { user: PropTypes.object.isRequired, plan: PropTypes.string.isRequired, onSuccess: PropTypes.func.isRequired, onClose: PropTypes.func.isRequired }

export default function ProCheckout ({ open, onClose, user, onSuccess, plan = 'pro' }) {
  const config = PLANS[plan]
  const [key, setKey] = useState(0)

  const handleClose = () => { setKey(k => k + 1); onClose() }
  const handleSuccess = (confirmedPlan) => { setKey(k => k + 1); onSuccess(confirmedPlan) }

  return (
    <Dialog open={open} onClose={handleClose} PaperProps={{ sx: { borderRadius: 3, minWidth: 340, maxWidth: 400 } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography fontWeight={700} fontSize={15}>Upgrade to {config.label}</Typography>
        <Typography fontSize={12} color='text.secondary'>
          Unlimited conversions · Files up to {config.maxBytesLabel} · {Object.entries({ zip: 'ZIP download', noAds: 'No ads', api: 'API access' }).filter(([k]) => config.features[k]).map(([, v]) => v).join(' · ')}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Elements key={key} stripe={stripePromise} options={{ mode: 'subscription', amount: PLAN_AMOUNTS[plan], currency: 'usd', paymentMethodCreation: 'manual' }}>
          <CheckoutForm user={user} plan={plan} onSuccess={handleSuccess} onClose={handleClose} />
        </Elements>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 1.5 }}>
        <Typography variant='caption' color='text.disabled'>Secured by Stripe · Cancel anytime</Typography>
      </DialogActions>
    </Dialog>
  )
}

ProCheckout.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  user: PropTypes.object,
  onSuccess: PropTypes.func.isRequired,
  plan: PropTypes.string
}
