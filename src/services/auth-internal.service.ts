import env from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError } from '../utils/AppError';

export interface CreateAuthUserInput {
  name: string;
  email: string;
  password: string;
  phone: string;
}

interface InternalAuthResponse {
  success?: boolean;
  message?: string;
  userId?: string;
}

/**
 * Creates the credential account through the Better Auth instance hosted by Next.js.
 * Express never hashes passwords or writes Better Auth accounts itself.
 */
export const createAuthUser = async (input: CreateAuthUserInput): Promise<{ userId: string }> => {
  if (!env.AUTH_INTERNAL_SECRET || !env.AUTH_INTERNAL_URL) {
    throw new AppError(503, 'Operator provisioning is not configured', ERROR_CODES.SERVICE_UNAVAILABLE);
  }

  let response: Response;
  try {
    response = await fetch(`${env.AUTH_INTERNAL_URL}/api/internal/operators`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-internal-secret': env.AUTH_INTERNAL_SECRET },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new AppError(503, 'Authentication service is unavailable. Please try again.', ERROR_CODES.SERVICE_UNAVAILABLE);
  }

  const body = (await response.json().catch(() => null)) as InternalAuthResponse | null;

  if (response.status === 409) {
    throw new AppError(409, 'Email is already registered', ERROR_CODES.DUPLICATE_RESOURCE);
  }
  if (response.status === 400 || response.status === 422) {
    throw new AppError(400, body?.message ?? 'The operator account could not be created', ERROR_CODES.VALIDATION_ERROR);
  }
  if (!response.ok || !body?.userId) {
    throw new AppError(503, 'Authentication service could not create the operator account', ERROR_CODES.SERVICE_UNAVAILABLE);
  }

  return { userId: body.userId };
};
