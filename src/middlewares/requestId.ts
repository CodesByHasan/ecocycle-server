import crypto from 'node:crypto';
import { NextFunction, Request, Response } from 'express';

const SAFE_REQUEST_ID_REGEX = /^[A-Za-z0-9_-]{8,64}$/;

/** Assigns or preserves X-Request-Id so logs and error responses can be correlated. */
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const incoming = req.header('x-request-id');
  const requestId =
    incoming && SAFE_REQUEST_ID_REGEX.test(incoming)
      ? incoming
      : `req_${crypto.randomUUID().replace(/-/g, '')}`;

  req.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
};
