// middlewares/authMiddleware.js
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import HttpError from '../utils/httpError.js';

// Shared by the REST middleware below and the Socket.IO handshake.
export const decodeToken = (token) => {
  try {
    return jwt.verify(token, env.jwtSecret, { clockTolerance: 10 }); // seconds of clock skew
  } catch (err) {
    throw new HttpError(
      403,
      err.name === 'TokenExpiredError' ? 'Token has expired' : 'Invalid or expired token'
    );
  }
};

export const verifyToken = asyncHandler(async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) throw new HttpError(401, 'Authorization token required');

  const { userId } = decodeToken(token);
  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User not found');

  req.user = user;
  next();
});
