import express from 'express';
import { verifyToken } from '../middlewares/authMiddleware.js';
import Workspace from '../models/Workspace.js';
import { assertObjectId } from '../utils/access.js';
import asyncHandler from '../utils/asyncHandler.js';
import { findOrCreateDirect, listDirects } from '../utils/directMessages.js';
import HttpError from '../utils/httpError.js';

const router = express.Router();

// GET /api/dms - The user's conversations in all workspaces: [{ _id, workspaceId, user }]
// Messages, unread counts, typing and pins work through the normal channel API, using _id.
router.get('/', verifyToken, asyncHandler(async (req, res) => {
  res.status(200).json(await listDirects(req.user._id));
}));

// POST /api/dms - Open the conversation with another member, creating it the first time
router.post('/', verifyToken, asyncHandler(async (req, res) => {
  const { workspaceId, userId: otherUserId } = req.body;
  assertObjectId(workspaceId, 'workspace ID');
  assertObjectId(otherUserId, 'user ID');
  if (req.user._id.equals(otherUserId)) {
    throw new HttpError(400, 'You cannot message yourself');
  }

  const sharedWorkspace = await Workspace.exists({
    _id: workspaceId,
    'members.userId': { $all: [req.user._id, otherUserId] },
  });
  if (!sharedWorkspace) throw new HttpError(403, 'You can only message members of your workspace');

  const direct = await findOrCreateDirect({ workspaceId, userId: req.user._id, otherUserId });
  if (!direct) throw new HttpError(404, 'User not found');
  res.status(200).json(direct);
}));

export default router;
