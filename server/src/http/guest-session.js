import { randomUUID } from 'node:crypto';
import { z } from 'zod';

const COOKIE_NAME = 'guest_id';
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const guestIdSchema = z.uuid();

/**
 * Tells guests apart without accounts. Each browser gets a random id in an httpOnly cookie,
 * and orders belong to that id, so nobody can list or open the orders of another guest.
 */
export function guestSession(req, res, next) {
  const saved = guestIdSchema.safeParse(req.cookies[COOKIE_NAME]);
  if (saved.success) {
    req.guestId = saved.data;
    return next();
  }

  req.guestId = randomUUID();
  res.cookie(COOKIE_NAME, req.guestId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: ONE_YEAR_MS,
  });
  next();
}
