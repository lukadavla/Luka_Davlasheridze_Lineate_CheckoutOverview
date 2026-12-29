/** An error the client is meant to see. Anything else is reported as a plain 500. */
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const forbidden = (message) => new AppError(403, 'FORBIDDEN', message);

export const notFound = (what) => new AppError(404, 'NOT_FOUND', `${what} not found.`);

export const conflict = (code, message, details) => new AppError(409, code, message, details);
