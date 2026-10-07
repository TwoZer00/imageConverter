import { PropTypes } from 'prop-types'
import { Button, Dialog, DialogTitle, DialogActions, DialogContent, Typography, Stack } from '@mui/material'
import { WarningAmberRounded } from '@mui/icons-material'

const ConfirmDialog = ({ open, message, description, onConfirm, onCancel }) => (
  <Dialog open={open} onClose={onCancel} PaperProps={{ sx: { borderRadius: 3, minWidth: 300, maxWidth: 360 } }}>
    <DialogTitle sx={{ pb: 1 }}>
      <Stack direction='row' alignItems='center' gap={1}>
        <WarningAmberRounded sx={{ fontSize: 20, color: 'warning.main', flexShrink: 0 }} />
        <Typography fontWeight={600} fontSize={14}>{message}</Typography>
      </Stack>
    </DialogTitle>
    {description && (
      <DialogContent sx={{ pt: '0 !important', pb: 1 }}>
        <Typography variant='body2' color='text.secondary' fontSize={13}>{description}</Typography>
      </DialogContent>
    )}
    <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
      <Button onClick={onCancel} size='small' variant='outlined' sx={{ borderRadius: 2, fontSize: 12, flex: 1 }}>Cancel</Button>
      <Button onClick={onConfirm} color='error' variant='contained' disableElevation size='small' sx={{ borderRadius: 2, fontSize: 12, flex: 1 }}>Confirm</Button>
    </DialogActions>
  </Dialog>
)
ConfirmDialog.propTypes = {
  open: PropTypes.bool.isRequired,
  message: PropTypes.string.isRequired,
  description: PropTypes.string,
  onConfirm: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired
}

export default ConfirmDialog
