// utils/httpError.js — an error whose message is safe to send to the client.
export default class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
