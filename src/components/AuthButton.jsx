import { useState } from 'react'
import { Avatar, Button, CircularProgress, IconButton, Menu, MenuItem, Typography, Stack, Divider, ListItemIcon } from '@mui/material'
import { Google, Logout, CancelOutlined, WorkspacePremium, SwapHoriz, Key } from '@mui/icons-material'
import PropTypes from 'prop-types'
import { PLANS } from '../hooks/useAuth'

export default function AuthButton ({ user, signIn, signOut, isPro, plan, planLoading, planExpiring, onCancelPlan, onChangePlan, onUpgrade, onApiKey }) {
  const [anchor, setAnchor] = useState(null)

  if (user === undefined || planLoading) return <CircularProgress size={18} />

  if (user) return (
    <>
      {!isPro && (
        <Button size='small' variant='contained' disableElevation onClick={onUpgrade}
          sx={{ fontSize: 12, borderRadius: 2, fontWeight: 600, py: 0.5 }}>
          Upgrade
        </Button>
      )}
      <IconButton onClick={e => setAnchor(e.currentTarget)} size='small' sx={{ p: 0 }}>
        <Avatar src={user.photoURL} sx={{ width: 28, height: 28, fontSize: 12 }}>
          {user.displayName?.[0]}
        </Avatar>
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { borderRadius: 2, minWidth: 200, mt: 0.5 } }}>
        <Stack px={2} py={1} gap={0.25}>
          <Typography fontSize={13} fontWeight={600} noWrap>{user.displayName}</Typography>
          <Typography fontSize={11} color='text.secondary' noWrap>{user.email}</Typography>
          <Stack direction='row' alignItems='center' gap={0.5} mt={0.5}>
            {isPro && <WorkspacePremium sx={{ fontSize: 13, color: 'primary.main' }} />}
            <Typography fontSize={11} color={isPro ? 'primary.main' : 'text.secondary'} fontWeight={600}>
              {isPro
                ? (planExpiring ? `${PLANS[plan]?.label ?? plan} (cancels soon)` : PLANS[plan]?.label ?? plan)
                : 'Free'}
            </Typography>
          </Stack>
        </Stack>
        <Divider />
        {plan === 'power' && (
          <MenuItem onClick={() => { setAnchor(null); onApiKey() }} sx={{ fontSize: 13, gap: 1 }}>
            <ListItemIcon><Key fontSize='small' /></ListItemIcon>
            API access
          </MenuItem>
        )}
        {isPro && !planExpiring && (
          <MenuItem onClick={() => { setAnchor(null); onChangePlan() }} sx={{ fontSize: 13, gap: 1 }}>
            <ListItemIcon><SwapHoriz fontSize='small' /></ListItemIcon>
            {plan === 'power' ? 'Downgrade to Pro' : 'Upgrade to Power'}
          </MenuItem>
        )}
        {isPro && !planExpiring && (
          <MenuItem onClick={() => { setAnchor(null); onCancelPlan() }} sx={{ fontSize: 13, color: 'error.main', gap: 1 }}>
            <ListItemIcon><CancelOutlined fontSize='small' sx={{ color: 'error.main' }} /></ListItemIcon>
            Cancel plan
          </MenuItem>
        )}
        <MenuItem onClick={() => { setAnchor(null); signOut() }} sx={{ fontSize: 13, gap: 1 }}>
          <ListItemIcon><Logout fontSize='small' /></ListItemIcon>
          Sign out
        </MenuItem>
      </Menu>
    </>
  )

  return (
    <Stack direction='row' gap={1}>
      <Button size='small' variant='contained' disableElevation onClick={onUpgrade}
        sx={{ fontSize: 12, borderRadius: 2, fontWeight: 600, py: 0.5 }}>
        Upgrade
      </Button>
      <Button size='small' variant='outlined' startIcon={<Google sx={{ fontSize: '14px !important' }} />}
        onClick={signIn} sx={{ fontSize: 12, borderRadius: 2, textTransform: 'none', fontWeight: 600, py: 0.5 }}>
        Sign in
      </Button>
    </Stack>
  )
}

AuthButton.propTypes = {
  user: PropTypes.object,
  signIn: PropTypes.func.isRequired,
  signOut: PropTypes.func.isRequired,
  isPro: PropTypes.bool,
  plan: PropTypes.string,
  planLoading: PropTypes.bool,
  planExpiring: PropTypes.bool,
  onCancelPlan: PropTypes.func.isRequired,
  onChangePlan: PropTypes.func.isRequired,
  onUpgrade: PropTypes.func.isRequired,
  onApiKey: PropTypes.func.isRequired
}
