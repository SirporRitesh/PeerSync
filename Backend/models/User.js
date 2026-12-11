import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import createWorkspace from '../utils/createWorkspace.js';
import HttpError from '../utils/httpError.js';

const userSchema = new mongoose.Schema({
  fullName: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, trim: true, lowercase: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
  password: { type: String, required: true },
  status: { type: String, trim: true, maxlength: 160, default: '' }, // status line or short bio
  avatar: { type: String, default: '' }, // '', 'preset:<name>' or an /uploads/ path
  // ⭐️ Add starredMessages array
  starredMessages: [
    {
      messageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', required: true },
      workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
      channelId: { type: mongoose.Schema.Types.ObjectId, ref: 'Channel', required: true },
      starredAt: { type: Date, default: Date.now }
    }
  ]
}, { timestamps: true });

userSchema.statics.signup = async function (userData) {
  const { fullName, username, email, password, workspaceName } = userData;

  // Validate core user fields
  const required = [fullName, username, email, password];
  if (required.some((value) => !value || typeof value !== 'string')) {
    throw new HttpError(400, 'Full name, username, email, and password are required.');
  }
  if (workspaceName && typeof workspaceName !== 'string') {
    throw new HttpError(400, 'Workspace name must be text.');
  }

  const existingUserByEmail = await this.findOne({ email });
  const existingUserByUsername = await this.findOne({ username });

  if (existingUserByEmail) {
    throw new HttpError(400, 'Email already exists');
  }
  if (existingUserByUsername) {
    throw new HttpError(400, 'Username already taken');
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const newUser = new this({
    fullName,
    username,
    email,
    password: hashedPassword,
  });
  const savedUser = await newUser.save();

  let workspace = null;

  // Create Initial Workspace ONLY IF workspaceName is provided
  if (workspaceName) {
    workspace = await createWorkspace({
      name: workspaceName,
      description: `${fullName}'s initial workspace`,
      userId: savedUser._id,
    });
  }

  const token = jwt.sign(
    { userId: savedUser._id, username: savedUser.username },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return {
    message: 'User created successfully.',
    token,
    user: {
      id: savedUser._id,
      username: savedUser.username,
      fullName: savedUser.fullName,
      email: savedUser.email
    },
    workspace: workspace ? {
      id: workspace._id,
      name: workspace.name,
      inviteCode: workspace.inviteCode
    } : null
  };
};

userSchema.statics.login = async function (email, password) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new HttpError(400, 'Email and password are required');
  }
  const sanitizedEmail = email.trim().toLowerCase();
  const user = await this.findOne({ email: sanitizedEmail });
  if (!user) {
    throw new HttpError(400, 'Invalid credentials');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new HttpError(400, 'Invalid credentials');
  }

  const token = jwt.sign(
    { userId: user._id, username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

  return {
    message: 'Login successful',
    token,
    user: {
      id: user._id,
      username: user.username,
      fullName: user.fullName,
      email: user.email
    }
  };
};

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;