import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { UserRole } from '../constants/roles';
import { AppError } from '../utils/AppError';

/** Deny-by-default guard restricting a route to the listed roles. */
export const authorizeRoles = (...allowedRoles: UserRole[]): RequestHandler => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'You do not have permission to access this resource', ERROR_CODES.FORBIDDEN));
      return;
    }

    next();
  };
};
