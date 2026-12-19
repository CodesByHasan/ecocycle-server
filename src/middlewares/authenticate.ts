import { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import env from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { USER_STATUSES } from '../constants/roles';
import { User } from '../modules/user/user.model';
import { AppError } from '../utils/AppError';

// jose is ESM-only; load it dynamically from this CommonJS build.
type JoseModule = typeof import('jose', { with: { 'resolution-mode': 'import' } });
type RemoteJwksFn = ReturnType<JoseModule['createRemoteJWKSet']>;

let joseModulePromise: Promise<JoseModule> | null = null;
let cachedJwks: RemoteJwksFn | null = null;

const getJoseAndJwks = async (): Promise<{ jwtVerify: JoseModule['jwtVerify']; jwks: RemoteJwksFn }> => {
  if (!joseModulePromise) joseModulePromise = import('jose');
  const jose = await joseModulePromise;
  if (!cachedJwks) cachedJwks = jose.createRemoteJWKSet(new URL(env.BETTER_AUTH_JWKS_URL));
  return { jwtVerify: jose.jwtVerify, jwks: cachedJwks };
};

const extractBearerJwt = (req: Request): string | null => {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
};

/**
 * Verifies the Better Auth JWT (JWKS) and loads the live user from MongoDB, so a
 * deactivated account is rejected even while its short-lived token is still valid.
 */
export const authenticate = async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
  try {
    const token = extractBearerJwt(req);
    if (!token) {
      throw new AppError(401, 'Authentication required', ERROR_CODES.AUTH_UNAUTHORIZED);
    }

    let userId: string | undefined;
    try {
      const { jwtVerify, jwks } = await getJoseAndJwks();
      const { payload } = await jwtVerify(token, jwks, {
        issuer: env.BETTER_AUTH_URL,
        audience: env.BETTER_AUTH_URL,
      });
      userId = typeof payload.sub === 'string' ? payload.sub : undefined;
    } catch {
      throw new AppError(401, 'Invalid or expired JWT token', ERROR_CODES.AUTH_UNAUTHORIZED);
    }

    if (!userId || !mongoose.isValidObjectId(userId)) {
      throw new AppError(401, 'Invalid JWT subject', ERROR_CODES.AUTH_UNAUTHORIZED);
    }

    const user = await User.findById(userId);
    if (!user) {
      throw new AppError(401, 'Authenticated user not found', ERROR_CODES.AUTH_UNAUTHORIZED);
    }

    if (user.status !== USER_STATUSES.ACTIVE) {
      await mongoose.connection.db
        ?.collection('sessions')
        .deleteMany({ userId: { $in: [user._id, user._id.toString()] } as never });
      throw new AppError(403, 'Account is deactivated', ERROR_CODES.AUTH_ACCOUNT_INACTIVE);
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: user.phone ?? null,
      image: user.image ?? null,
      role: user.role,
      status: user.status,
    };

    next();
  } catch (error) {
    next(error);
  }
};
