import express from 'express';
import User from '../models/User.js';
import { verifyToken } from '../middlewares/authMiddleware.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = express.Router();

// Signup route
router.post('/signup', asyncHandler(async (req, res) => {
  res.status(201).json(await User.signup(req.body));
}));

// Login route
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  res.status(200).json(await User.login(email, password));
}));

// Get user info route
router.get('/user', verifyToken, (req, res) => {
  const { _id, username, firstName, lastName, email } = req.user;
  res.status(200).json({ id: _id, username, firstName, lastName, email });
});

export default router;
