import { UserRole, UserStatus } from '../constants/roles';

export interface ValidatedRequestData {
  params?: unknown;
  query?: unknown;
  body?: unknown;
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: UserRole;
  status: UserStatus;
}

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      validated?: ValidatedRequestData;
      user?: AuthenticatedUser;
    }
  }
}

export {};
