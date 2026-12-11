// components/profile/ProfileDialog.js — your name, status and avatar
import React, { useRef, useState } from 'react';
import {
  Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography,
} from '@mui/material';
import * as api from '../../services/api';
import { useProfileStore } from '../../contexts/ProfileContext';
import { extensionOf, IMAGE_TYPES } from '../../utils/files';
import { AVATAR_PRESETS } from '../avatarPresets';
import UserAvatar from '../UserAvatar';
import AvatarCropper from './AvatarCropper';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

// Mounted only while open, so the fields start from the current profile each time
export default function ProfileDialog({ user, onClose }) {
  const { putProfile } = useProfileStore();
  const [fullName, setFullName] = useState(user.fullName || '');
  const [status, setStatus] = useState(user.status || '');
  const [preset, setPreset] = useState(null); // null: unchanged, '': initials, 'preset:x'
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const cropper = useRef(null);
  const input = useRef(null);

  const choosePreset = (value) => {
    setPreset(value);
    setFile(null);
  };

  const chooseFile = (e) => {
    const picked = e.target.files[0];
    e.target.value = '';
    if (!picked) return;
    if (!IMAGE_TYPES.includes(extensionOf(picked.name)) || picked.size > MAX_AVATAR_BYTES) {
      setError('Choose a PNG, JPG, GIF or WebP picture of up to 5 MB.');
      return;
    }
    setError(null);
    setPreset(null);
    setFile(picked);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const picture = file ? await cropper.current.crop() : null;
      putProfile(await api.updateProfile({ fullName, status, ...(preset !== null && { avatar: preset }) }));
      if (picture) putProfile(await api.uploadAvatar(picture));
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save your profile.');
      setSaving(false);
    }
  };

  const shown = preset === null ? user : { ...user, avatar: preset, updatedAt: '9999' };
  const choiceSx = (selected) => ({
    width: 40,
    height: 40,
    borderRadius: '50%',
    border: '2px solid',
    borderColor: selected ? 'primary.main' : 'transparent',
  });

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" data-testid="profile-dialog">
      <Box component="form" onSubmit={save} sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogTitle>Your profile</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            {file ? <AvatarCropper ref={cropper} file={file} /> : <UserAvatar user={shown} size={96} />}
          </Box>
          <Box>
            <Typography variant="caption" color="text.secondary">Pick an avatar</Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
              {Object.entries(AVATAR_PRESETS).map(([name, { emoji, color }]) => (
                <ButtonBase
                  key={name}
                  data-testid={`avatar-preset-${name}`}
                  aria-label={`${name} avatar`}
                  aria-pressed={preset === `preset:${name}`}
                  onClick={() => choosePreset(`preset:${name}`)}
                  sx={{ ...choiceSx(preset === `preset:${name}`), bgcolor: color, fontSize: 20 }}
                >
                  {emoji}
                </ButtonBase>
              ))}
            </Box>
            <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
              <Button size="small" variant="outlined" onClick={() => input.current.click()}>Upload picture</Button>
              <Button size="small" onClick={() => choosePreset('')}>Use initials</Button>
              <input ref={input} type="file" hidden accept={IMAGE_TYPES.join(',')} onChange={chooseFile} data-testid="avatar-file-input" />
            </Box>
          </Box>
          <TextField label="Full name" name="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required inputProps={{ maxLength: 60 }} />
          <TextField
            label="Status or bio"
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            multiline
            minRows={2}
            inputProps={{ maxLength: 160 }}
            helperText={`${status.length}/160`}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving || !fullName.trim()}>Save profile</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
