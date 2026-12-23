import { NextFunction, Request, Response } from 'express';
import { prisma } from '@streamsphere/database';
import { AppError, ErrorCode, Permission, UserRole, hasPermission } from '@streamsphere/shared';
import { verifyAccessToken } from '../lib/crypto';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractBearerToken(req: Request): string | null {
  const auth = req.header('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Authentication required');
    }
    const payload = verifyAccessToken(token);
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, displayName: true, isActive: true },
    });
    if (!dbUser || !dbUser.isActive) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Account is inactive or not found');
    }
    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role as UserRole,
      displayName: dbUser.displayName,
    };
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    next(new AppError(401, ErrorCode.TOKEN_INVALID, 'Invalid or expired access token'));
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      displayName: payload.displayName,
    };
  } catch {
    // Ignore invalid optional token
  }
  next();
}

export function requirePermission(permission: Permission) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, ErrorCode.UNAUTHORIZED, 'Authentication required'));
    }
    if (!hasPermission(req.user.role, permission)) {
      return next(new AppError(403, ErrorCode.FORBIDDEN, `Missing permission: ${permission}`));
    }
    next();
  };
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError(401, ErrorCode.UNAUTHORIZED, 'Authentication required'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, ErrorCode.FORBIDDEN, 'Insufficient role permissions'));
    }
    next();
  };
}

export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  const cookieToken = req.cookies?.ss_csrf;
  const headerToken = req.header('X-CSRF-Token');
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return next(new AppError(403, ErrorCode.CSRF_INVALID, 'Invalid or missing CSRF token'));
  }
  next();
}
