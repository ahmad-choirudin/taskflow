import type { RequestHandler } from 'express';
import { HttpError } from '../errors.ts';

// In-memory: cukup untuk satu instance server.
export function rateLimit(max: number, windowMs: number): RequestHandler {
  const hits = new Map<string, { count: number; reset: number }>();
  return (req, _res, next) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    let entry = hits.get(key);
    if (!entry || entry.reset < now) hits.set(key, (entry = { count: 0, reset: now + windowMs }));
    if (++entry.count > max) throw new HttpError(429, 'Terlalu banyak percobaan, coba lagi nanti');
    next();
  };
}
