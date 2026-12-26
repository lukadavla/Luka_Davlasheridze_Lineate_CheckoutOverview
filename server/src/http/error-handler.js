import { AppError, notFound } from './errors.js';

export function handleUnknownRoute(req) {
  throw notFound(`${req.method} ${req.originalUrl}`);
}

/** Turns every error into the same shape: { error: { code, message, details } }. */
// Express recognises error handlers by their four parameters, so "next" has to stay.
export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    const { status, code, message, details } = error;
    return res.status(status).json({ error: { code, message, details } });
  }

  // Raised by Express itself, for example when the request body is not valid JSON.
  if (error.status >= 400 && error.status < 500) {
    const message = 'The request could not be read.';
    return res.status(error.status).json({ error: { code: 'BAD_REQUEST', message } });
  }

  console.error(error);
  const message = 'Something went wrong on our side. Try again in a moment.';
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message } });
}
