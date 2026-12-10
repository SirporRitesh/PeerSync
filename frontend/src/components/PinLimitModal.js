import React from 'react';
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography } from '@mui/material';

export default function PinLimitModal({ open, onClose, onConfirm }) {
  return (
    <Dialog open={open} onClose={onClose}>
      <DialogTitle>Pin Limit Reached</DialogTitle>
      <DialogContent>
        <Typography>
          This conversation already has 3 pinned messages. Do you want to replace the oldest pin?
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button onClick={onConfirm} variant="contained" color="primary">Replace Oldest</Button>
      </DialogActions>
    </Dialog>
  );
}