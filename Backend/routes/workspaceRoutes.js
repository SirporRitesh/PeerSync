// routes/workspaceRoutes.js
import express from 'express';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Workspace from '../models/Workspace.js'; // Correct import
import authenticateUser from '../middlewares/authenticateUser.js';

const router = express.Router();

// Utility to generate a random invite code
const generateInviteCode = () => {
  return Math.random().toString(36).substring(2, 10).toUpperCase();
};

// Fetch all workspaces for the authenticated user
router.get('/', authenticateUser, async (req, res) => {
  try {
    const workspaces = await Workspace.find({ 'members.userId': req.user._id })
      .populate('channels')
      .populate('members.userId', 'email');
    res.status(200).json(workspaces); // Returns an array of workspaces
  } catch (err) {
    console.error('Error fetching workspaces:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create a new workspace
router.post('/', authenticateUser, async (req, res) => {
  try {
    if (!req.user) {
      console.log('req.user is undefined');
      return res.status(401).json({ message: 'User not authenticated' });
    }

    const { name, description } = req.body;
    if (!name) {
      return res.status(400).json({ message: 'Workspace name is required' });
    }

    const workspace = new Workspace({
      name,
      description,
      createdBy: req.user._id,
      inviteCode: generateInviteCode(),
      members: [{ userId: req.user._id, role: 'Admin' }],
      channels: [],
    });

    const savedWorkspace = await workspace.save();
    console.log('Workspace created:', savedWorkspace);
    res.status(201).json({ message: 'Workspace created', workspace: savedWorkspace });
  } catch (err) {
    console.error('Error creating workspace:', err);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
});

// Fetch workspace details
router.get('/:id', authenticateUser, async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid workspace ID' });
  }
  try {
    const workspace = await Workspace.findById(req.params.id)
      .populate('channels') // Ensure this populates the channels
      .populate('members.userId', 'username firstName lastName email _id'); // Populate more user fields

    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found' });
    }

    // Log populated channels for debugging
    console.log(`API GET /workspace/:id Sending workspace with channels: ${JSON.stringify(workspace.channels, null, 2)}`);

    res.status(200).json(workspace);
  } catch (err) {
    console.error('Error fetching workspace:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get channels
router.get('/:id/channels', authenticateUser, async (req, res) => {
  try {
    const workspace = await Workspace.findOne({ _id: req.params.id }).populate('channels');
    if (!workspace) {
      return res.status(404).json({ message: 'Workspace not found' });
    }
    if (!workspace.members.some(member => member.userId.toString() === req.user._id.toString())) {
      return res.status(403).json({ message: 'You are not a member of this workspace' });
    }
    res.status(200).json(workspace.channels);
  } catch (err) {
    console.error('Error fetching channels:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Invite user
router.post('/invite', authenticateUser, async (req, res) => {
  const { workspaceId, inviteCode } = req.body;

  try {
    console.log('Invite request:', { workspaceId, inviteCode });
    const userId = req.user._id;
    console.log('Authenticated user ID:', userId);
    const workspace = await Workspace.findOne({ _id: workspaceId, inviteCode });
    console.log('Workspace found:', workspace);

    if (!workspace) {
      return res.status(400).json({ message: 'Invalid invite code or workspace not found' });
    }

    if (workspace.members.some(member => member.userId.toString() === userId.toString())) {
      return res.status(400).json({ message: 'You are already a member of this workspace' });
    }

    workspace.members.push({ userId, role: 'Member' });
    await workspace.save();

    res.status(200).json({ message: 'You have successfully joined the workspace' });
  } catch (err) {
    console.error('Error inviting user:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Join workspace
router.post('/join', authenticateUser, async (req, res) => {
  const { inviteCode } = req.body;

  // add to channel missing
  try {
    const userId = req.user._id;
    const workspace = await Workspace.findOne({ inviteCode: inviteCode.toUpperCase() });

    if (!workspace) {
      return res.status(400).json({ message: 'Invalid invite code or workspace not found' });
    }
    if (workspace.members.some(member => member.userId.equals(userId))) {
      return res.status(400).json({ message: 'You are already a member of this workspace' });
    }

    workspace.members.push({ userId, role: 'Member' });
    await workspace.save();

    // Return the joined workspace so frontend can update context if needed
    const populatedWorkspace = await Workspace.findById(workspace._id)
      .populate('channels')
      .populate('members.userId', 'username _id firstName lastName');
    res.status(200).json({ message: 'Successfully joined workspace', workspace: populatedWorkspace });
  } catch (err) {
    console.error('Error joining workspace:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Add user to workspace by username or email (admin only)
router.post('/:workspaceId/members/add', authenticateUser, async (req, res) => {
  const { workspaceId } = req.params;
  const { identifier } = req.body; // username or email
  const adminUserId = req.user._id;

  try {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace) return res.status(404).json({ message: 'Workspace not found.' });

    // Check if requester is an admin
    const isAdmin = workspace.members.some(
      member => member.userId.equals(adminUserId) && member.role === 'Admin'
    );
    if (!isAdmin) return res.status(403).json({ message: 'Only admins can add members.' });

    const userToAdd = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() }
      ]
    });

    if (!userToAdd) return res.status(404).json({ message: 'User not found.' });

    if (workspace.members.some(member => member.userId.equals(userToAdd._id))) {
      return res.status(400).json({ message: 'User is already a member of this workspace.' });
    }

    workspace.members.push({ userId: userToAdd._id, role: 'Member' });
    await workspace.save();

    const populatedWorkspace = await Workspace.findById(workspaceId)
      .populate('channels')
      .populate('members.userId', 'username _id firstName lastName email');

    res.status(200).json({ message: `User ${userToAdd.username} added to workspace.`, workspace: populatedWorkspace });
  } catch (err) {
    console.error("Error adding member to workspace:", err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Leave a workspace
router.delete('/:workspaceId/members/me', authenticateUser, async (req, res) => {
  const { workspaceId } = req.params;
  const userId = req.user._id;

  try {
    console.log(`[API Leave Workspace] User ${userId} attempting to leave workspace ${workspaceId}`);
    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      console.log(`[API Leave Workspace] Workspace not found: ${workspaceId}`);
      return res.status(404).json({ message: "Workspace not found." });
    }

    // Check if user is the creator/only admin (policy: cannot leave if last admin)
    const isAdmin = workspace.members.some(m => m.userId.equals(userId) && m.role === 'Admin');
    const adminCount = workspace.members.filter(m => m.role === 'Admin').length;

    if (isAdmin && adminCount <= 1 && workspace.members.length > 1) {
      console.log(`[API Leave Workspace] User ${userId} is the last admin of workspace ${workspaceId}`);
      return res.status(400).json({ message: "You cannot leave as you are the only admin. Assign another admin first or delete the workspace." });
    }

    // Remove the member
    const updateResult = await Workspace.updateOne(
      { _id: workspaceId },
      { $pull: { members: { userId: userId } } }
    );

    if (updateResult.modifiedCount === 0) {
      console.log(`[API Leave Workspace] User ${userId} was not found in members list of ${workspaceId} or already removed.`);
      return res.status(404).json({ message: "You are not a member of this workspace." });
    }

    console.log(`[API Leave Workspace] User ${userId} successfully removed from workspace ${workspaceId}`);

    // Optional: If last member leaves, delete workspace
    // const updatedWorkspace = await Workspace.findById(workspaceId);
    // if (updatedWorkspace && updatedWorkspace.members.length === 0) {
    //   await Workspace.findByIdAndDelete(workspaceId);
    //   console.log(`[API Leave Workspace] Workspace ${workspaceId} deleted as last member left.`);
    // }

    res.status(200).json({ message: "Successfully left the workspace." });

  } catch (err) {
    console.error("[API Leave Workspace] Error:", err);
    res.status(500).json({ message: "Server error while leaving workspace." });
  }
});

export default router;