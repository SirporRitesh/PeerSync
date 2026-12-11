// components/feedback/ToastProvider.js — the app's one toast system (notistack, styled with PeerSync tokens)
import React from 'react';
import { MaterialDesignContent, SnackbarProvider } from 'notistack';
import { styled, useMediaQuery } from '@mui/material';
import { v } from '../../theme/tokens';

const Toast = styled(MaterialDesignContent)(({ theme }) => {
  const variant = (color) => ({
    backgroundColor: v('surfaceRaised'),
    color: v('text'),
    border: `1px solid ${v('border')}`,
    borderLeft: `3px solid ${color}`,
    borderRadius: 10,
    boxShadow: v('shadow'),
    fontFamily: theme.typography.fontFamily,
    fontSize: '0.875rem',
    fontWeight: 500,
    '& #notistack-snackbar svg': { color },
  });
  return {
    '&.notistack-MuiContent-success': variant(v('success')),
    '&.notistack-MuiContent-error': variant(v('danger')),
    '&.notistack-MuiContent-info': variant(v('primary')),
    '&.notistack-MuiContent-default': variant(v('primary')),
  };
});

const components = { success: Toast, error: Toast, info: Toast, default: Toast };

export default function ToastProvider({ children }) {
  const narrow = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  return (
    <SnackbarProvider
      maxSnack={3}
      autoHideDuration={3500}
      Components={components}
      anchorOrigin={narrow ? { vertical: 'top', horizontal: 'center' } : { vertical: 'bottom', horizontal: 'right' }}
    >
      {children}
    </SnackbarProvider>
  );
}
