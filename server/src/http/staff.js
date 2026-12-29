import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (text) => createHash('sha256').update(text).digest();

/** True when the request carries the staff token. Compared in constant time. */
export function isStaff(req) {
  const { staffToken } = req.app.locals.settings;
  if (!staffToken) return false;
  return timingSafeEqual(digest(req.get('Authorization') ?? ''), digest(`Bearer ${staffToken}`));
}
