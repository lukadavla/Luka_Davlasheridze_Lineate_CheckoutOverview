import { rateLimit } from 'express-rate-limit';
import { AppError } from './errors.js';

/** Stops one address from placing orders in bulk and holding all the stock. */
export function limitOrders(limit) {
  return rateLimit({
    windowMs: 10 * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => {
      const message = 'Too many orders from this address. Try again in a few minutes.';
      next(new AppError(429, 'TOO_MANY_REQUESTS', message));
    },
  });
}
