// routes/users.js — your own profile. Changes are announced to everyone who shares a workspace.
import express from 'express';
import User from '../models/User.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import { emitProfileUpdated } from '../socket/notify.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';
import { AVATAR_PRESETS, toProfile } from '../utils/profile.js';
import { avatarUpload, IMAGE_EXTENSIONS, removeFiles, saveFiles } from '../utils/uploads.js';

const router = express.Router();

const MAX_NAME = 60;
const MAX_STATUS = 160;

const readText = (value, label, max) => {
  if (typeof value !== 'string' || value.trim().length > max) {
    throw new HttpError(400, `${label} must be text of up to ${max} characters`);
  }
  return value.trim();
};

// Applies the change, tidies up a replaced picture, and tells teammates
const save = async (req, changes) => {
  const previous = req.user.avatar;
  const user = await User.findByIdAndUpdate(req.user._id, changes, { new: true, runValidators: true });
  if (changes.avatar !== undefined && changes.avatar !== previous) await removeFiles([previous]);
  const profile = toProfile(user);
  await emitProfileUpdated(req.io, profile);
  return profile;
};

router.get('/me', verifyToken, (req, res) => res.status(200).json(toProfile(req.user)));

// Change your name, status, or switch to a preset avatar ('' goes back to initials)
router.patch('/me', verifyToken, asyncHandler(async (req, res) => {
  const { fullName, status, avatar } = req.body;
  const changes = {};
  if (fullName !== undefined) {
    changes.fullName = readText(fullName, 'Full name', MAX_NAME);
    if (!changes.fullName) throw new HttpError(400, 'Full name is required');
  }
  if (status !== undefined) changes.status = readText(status, 'Status', MAX_STATUS);
  if (avatar !== undefined) {
    // Uploaded pictures are only set by the route below, so nobody can claim another file
    const isPreset = AVATAR_PRESETS.some((name) => avatar === `preset:${name}`);
    if (avatar !== '' && !isPreset) throw new HttpError(400, 'Unknown avatar');
    changes.avatar = avatar;
  }
  res.status(200).json(await save(req, changes));
}));

// Upload a picture (multipart field "avatar"); the client crops it square first
router.post('/me/avatar', verifyToken, avatarUpload, asyncHandler(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Choose a picture to upload');
  const [file] = await saveFiles([req.file], IMAGE_EXTENSIONS);
  res.status(200).json(await save(req, { avatar: file.url }));
}));

export default router;
