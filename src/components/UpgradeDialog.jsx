import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Stack, Box, Chip } from '@mui/material'
import { CheckCircle } from '@mui/icons-material'
import PropTypes from 'prop-types'
import { PLANS } from '../hooks/useAuth'

const FEATURE_LABELS = {
  batchLimit: (plan) => plan.batchLimit ? `${plan.batchLimit} files per batch` : 'Unlimited batch size',
  maxBytes: (plan) => `${plan.maxBytesLabel} max file size`,
  maxQuality: (plan) => `Max ${Math.round(plan.maxQuality * 100)}% quality`,
  noAds: () => 'No ads',
  fullTemplates: () => 'Full filename templates',
  api: () => 'API access'
}

function PlanCard ({ planKey, onUpgrade }) {
  const plan = PLANS[planKey]
  const isPaid = planKey !== 'free'
  return (
    <Box sx={{
      flex: 1, borderRadius: 2.5, p: 1.75, border: '1.5px solid',
      borderColor: plan.highlight ? 'primary.main' : 'divider',
      bgcolor: plan.highlight ? 'rgba(14,165,233,0.07)' : 'action.hover',
      position: 'relative', display: 'flex', flexDirection: 'column', gap: 1.25,
      outline: plan.highlight ? '3px solid' : 'none',
      outlineColor: 'rgba(14,165,233,0.15)',
      outlineOffset: 0
    }}>
      {plan.badge && (
        <Chip label={plan.badge} size='small' sx={{
          position: 'absolute', top: -11, left: '50%', transform: 'translateX(-50%)',
          fontSize: 9, height: 20, fontWeight: 700, letterSpacing: 0.3,
          bgcolor: plan.highlight ? 'primary.main' : 'text.secondary',
          color: '#fff', borderRadius: 1
        }} />
      )}

      <Stack gap={0}>
        <Typography fontSize={11} fontWeight={700} color={plan.highlight ? 'primary.main' : 'text.secondary'} textTransform='uppercase' letterSpacing={0.5}>
          {plan.label}
        </Typography>
        <Stack direction='row' alignItems='baseline' gap={0.4}>
          <Typography fontSize={22} fontWeight={800} color='text.primary' lineHeight={1.1}>{plan.price}</Typography>
          <Typography fontSize={10} color='text.secondary'>{plan.priceSub}</Typography>
        </Stack>
      </Stack>

      <Stack gap={0.5}>
        {Object.entries(FEATURE_LABELS).map(([key, labelFn]) => {
          const enabled = key === 'batchLimit' || key === 'maxBytes' || key === 'maxQuality'
            ? true
            : plan.features[key]
          return (
            <Stack key={key} direction='row' alignItems='center' gap={0.5}>
              {enabled
                ? <CheckCircle sx={{ fontSize: 13, color: 'success.main' }} />
                : <Box sx={{ width: 13, height: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Box sx={{ width: 6, height: 1.5, bgcolor: 'text.disabled', borderRadius: 1 }} />
                  </Box>}
              <Typography fontSize={11} color={enabled ? 'text.primary' : 'text.disabled'}>{labelFn(plan)}</Typography>
            </Stack>
          )
        })}
      </Stack>

      {isPaid && (
        <Button onClick={() => onUpgrade(planKey)} size='small' variant={plan.highlight ? 'contained' : 'outlined'}
          disableElevation fullWidth
          sx={{ mt: 'auto', fontSize: 11, borderRadius: 2, fontWeight: 700, py: 0.6 }}>
          Get {plan.label}
        </Button>
      )}
    </Box>
  )
}

PlanCard.propTypes = { planKey: PropTypes.string.isRequired, onUpgrade: PropTypes.func.isRequired }

export default function UpgradeDialog ({ open, onClose, onSignIn, onUpgrade, reason }) {
  const titles = {
    batch: 'Convert more at once',
    quality: 'Get full quality',
    templates: 'Unlock filename templates',
    default: 'Upgrade your plan'
  }
  const title = titles[reason] ?? titles.default

  return (
    <Dialog open={open} onClose={onClose} PaperProps={{ sx: { borderRadius: 3, minWidth: 360, maxWidth: 520 } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography fontWeight={700} fontSize={15}>{title}</Typography>
        <Typography fontSize={12} color='text.secondary'>Upgrade to remove limits and support the project.</Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: 1.5, pb: 2, overflow: 'visible' }}>
        <Stack direction='row' gap={1.25} sx={{ overflow: 'visible', pt: 0.75 }}>
          {Object.keys(PLANS).map(key => (
            <PlanCard key={key} planKey={key} onUpgrade={onUpgrade} />
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
        <Button onClick={onClose} size='small' sx={{ fontSize: 12, borderRadius: 2 }}>Maybe later</Button>
        {!onSignIn && (
          <Button onClick={onSignIn} size='small' variant='outlined'
            sx={{ fontSize: 12, borderRadius: 2 }}>Sign in</Button>
        )}
      </DialogActions>
    </Dialog>
  )
}

UpgradeDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSignIn: PropTypes.func,
  onUpgrade: PropTypes.func.isRequired,
  reason: PropTypes.string
}
