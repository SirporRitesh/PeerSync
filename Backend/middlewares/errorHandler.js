// middlewares/errorHandler.js — the single place where errors become HTTP responses.
import mongoose from 'mongoose';
import HttpError from '../utils/httpError.js';

export const notFound = (req, res, next) =>
  next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));

const toClientError = (err) => {
  if (err instanceof HttpError) return err;
  if (err instanceof mongoose.Error.CastError) return new HttpError(400, `Invalid ${err.path}`);
  if (err instanceof mongoose.Error.ValidationError) return new HttpError(400, err.message);
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    return new HttpError(409, `That ${field} is already in use`);
  }
  // Client errors raised by Express itself, e.g. malformed or oversized JSON bodies.
  if (err.expose && err.status < 500) return new HttpError(err.status, err.message);
  return null;
};

// Express identifies error handlers by their four arguments, so `next` must stay.
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const clientError = toClientError(err);
  if (clientError) {
    return res.status(clientError.status).json({ message: clientError.message });
  }

  // Unexpected: log the details, but don't leak them to the client.
  console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ message: 'Server error' });
};
