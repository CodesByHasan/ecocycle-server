import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';

interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

/** Fixed-window limiter keyed by user id (IP as fallback). In-memory, which is fine for one instance. */
export const createRateLimiter = ({
  windowMs,
  max,
  message = 'Too many requests. Please wait a moment and try again.',
}: RateLimitOptions): RequestHandler => {
  const hits = new Map<string, { count: number; resetAt: number }>();

  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs);
  sweep.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.user?.id ?? req.ip ?? 'anonymous';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (entry.count >= max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      next(new AppError(429, message, ERROR_CODES.RATE_LIMITED));
      return;
    }

    entry.count += 1;
    next();
  };
};
