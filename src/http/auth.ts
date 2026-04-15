import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../env';
import { HttpError } from './errors';

export type AuthUser = {
  id: string;
  email: string;
  role: 'USER' | 'ADMIN';
};

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface Request {
      auth?: AuthUser;
    }
  }
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) throw new HttpError(401, 'UNAUTHENTICATED', 'Missing token');

  const token = header.slice('Bearer '.length);
  try {
    const decoded = jwt.verify(token, env().JWT_SECRET) as {
      sub?: string;
      email?: string;
      role?: 'USER' | 'ADMIN';
    };
    if (!decoded.sub || !decoded.email || !decoded.role) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Invalid token');
    }
    req.auth = { id: decoded.sub, email: decoded.email, role: decoded.role };
    return next();
  } catch {
    throw new HttpError(401, 'UNAUTHENTICATED', 'Invalid token');
  }
}

export function requireAdminKey(req: Request, _res: Response, next: NextFunction) {
  const key = req.header('x-admin-key');
  if (!key || key !== env().ADMIN_API_KEY) {
    throw new HttpError(403, 'FORBIDDEN', 'Invalid admin key');
  }
  next();
}

export function signToken(user: AuthUser) {
  return jwt.sign(
    { email: user.email, role: user.role },
    env().JWT_SECRET,
    { subject: user.id, expiresIn: '7d' },
  );
}

