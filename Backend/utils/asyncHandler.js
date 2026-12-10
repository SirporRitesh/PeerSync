// utils/asyncHandler.js — Express 4 ignores rejected promises; forward them to the error handler.
const asyncHandler = (fn) => (req, res, next) => fn(req, res, next).catch(next);

export default asyncHandler;
