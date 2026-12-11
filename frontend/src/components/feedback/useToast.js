// components/feedback/useToast.js — toast.success / toast.error / toast.info
import { useMemo } from 'react';
import { useSnackbar } from 'notistack';

export default function useToast() {
  const { enqueueSnackbar } = useSnackbar();
  return useMemo(
    () => ({
      success: (message) => enqueueSnackbar(message, { variant: 'success' }),
      error: (message) => enqueueSnackbar(message, { variant: 'error' }),
      info: (message) => enqueueSnackbar(message, { variant: 'info' }),
    }),
    [enqueueSnackbar]
  );
}
