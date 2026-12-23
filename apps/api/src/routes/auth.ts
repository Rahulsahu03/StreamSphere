import { Router } from 'express';
import { randomUUID } from 'crypto';
import { prisma, UserRole } from '@streamsphere/database';
import { AppError, ErrorCode, loginSchema, registerSchema } from '@streamsphere/shared';
import { config } from '../config';
import { hashPassword, sha256, signAccessToken, verifyPassword } from '../lib/crypto';
import { requireAuth, requireCsrf } from '../middleware/auth';

export const authRouter = Router();

const REFRESH_COOKIE = 'ss_refresh_token';
const CSRF_COOKIE = 'ss_csrf';

function setAuthCookies(res: any, refreshToken: string) {
  const isProd = config.nodeEnv === 'production';
  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: config.jwtRefreshExpiresInDays * 86400 * 1000,
    path: '/api/v1/auth',
  });
  const csrf = randomUUID();
  res.cookie(CSRF_COOKIE, csrf, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    maxAge: config.jwtRefreshExpiresInDays * 86400 * 1000,
    path: '/',
  });
  return csrf;
}

authRouter.get('/csrf', (_req, res) => {
  const csrf = randomUUID();
  res.cookie(CSRF_COOKIE, csrf, {
    httpOnly: false,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    path: '/',
  });
  res.json({ csrfToken: csrf });
});

authRouter.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError(409, ErrorCode.CONFLICT, 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(data.password);
    const roleDef = await prisma.roleDefinition.findUnique({ where: { name: UserRole.VIEWER } });

    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        displayName: data.displayName,
        role: UserRole.VIEWER,
        roleId: roleDef?.id,
      },
    });

    // Assign Free plan by default
    const freePlan = await prisma.subscriptionPlan.findUnique({ where: { tier: 'FREE' } });
    if (freePlan) {
      await prisma.subscription.create({
        data: {
          userId: user.id,
          planId: freePlan.id,
          status: 'ACTIVE',
          currentPeriodEnd: new Date(Date.now() + 365 * 86400 * 1000),
          externalSubId: `sbx_free_${user.id}`,
        },
      });
    }

    const rawRefresh = randomUUID() + '.' + randomUUID();
    await prisma.refreshSession.create({
      data: {
        userId: user.id,
        tokenHash: sha256(rawRefresh),
        tokenFamily: randomUUID(),
        userAgent: req.header('User-Agent') || null,
        ipAddress: req.ip || null,
        expiresAt: new Date(Date.now() + config.jwtRefreshExpiresInDays * 86400 * 1000),
      },
    });

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role as any,
      displayName: user.displayName,
    });
    const csrfToken = setAuthCookies(res, rawRefresh);

    res.status(201).json({
      accessToken,
      refreshToken: rawRefresh,
      csrfToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (!user || !user.isActive) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Invalid email or password');
    }
    if (user.isDemo && !config.enableDemoAccounts) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Demo accounts are disabled in production');
    }

    const ok = await verifyPassword(user.passwordHash, data.password);
    if (!ok) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Invalid email or password');
    }

    // Register or update device if fingerprint provided
    let deviceId: string | null = null;
    if (data.deviceFingerprint) {
      const dev = await prisma.device.upsert({
        where: { userId_fingerprint: { userId: user.id, fingerprint: data.deviceFingerprint } },
        update: { lastActiveAt: new Date(), isRevoked: false },
        create: {
          userId: user.id,
          name: data.deviceName || 'Web Browser',
          type: data.deviceType || 'WEB',
          fingerprint: data.deviceFingerprint,
        },
      });
      deviceId = dev.id;
    }

    const rawRefresh = randomUUID() + '.' + randomUUID();
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
      prisma.refreshSession.create({
        data: {
          userId: user.id,
          tokenHash: sha256(rawRefresh),
          tokenFamily: randomUUID(),
          deviceId,
          userAgent: req.header('User-Agent') || null,
          ipAddress: req.ip || null,
          expiresAt: new Date(Date.now() + config.jwtRefreshExpiresInDays * 86400 * 1000),
        },
      }),
      prisma.auditLog.create({
        data: {
          actorId: user.id,
          action: 'USER_LOGIN',
          resource: 'Auth',
          requestId: req.requestId,
          ipAddress: req.ip || null,
        },
      }),
    ]);

    const accessToken = signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role as any,
      displayName: user.displayName,
    });
    const csrfToken = setAuthCookies(res, rawRefresh);

    res.json({
      accessToken,
      refreshToken: rawRefresh,
      csrfToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const incomingToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE];
    if (!incomingToken) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Refresh token missing');
    }

    // Enforce CSRF when using cookie-based refresh
    if (!req.body?.refreshToken && req.cookies?.[REFRESH_COOKIE]) {
      const cookieCsrf = req.cookies?.[CSRF_COOKIE];
      const headerCsrf = req.header('X-CSRF-Token');
      if (!cookieCsrf || !headerCsrf || cookieCsrf !== headerCsrf) {
        throw new AppError(403, ErrorCode.CSRF_INVALID, 'Invalid CSRF token');
      }
    }

    const tokenHash = sha256(incomingToken);
    const session = await prisma.refreshSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session) {
      throw new AppError(401, ErrorCode.TOKEN_INVALID, 'Invalid refresh token');
    }

    // Reuse detection: if already revoked, revoke entire tokenFamily!
    if (session.revokedAt) {
      await prisma.refreshSession.updateMany({
        where: { tokenFamily: session.tokenFamily, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'REFRESH_TOKEN_REUSE_DETECTED' },
      });
      throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Refresh token reuse detected; family revoked');
    }

    if (session.expiresAt < new Date() || !session.user.isActive) {
      throw new AppError(401, ErrorCode.TOKEN_EXPIRED, 'Refresh session expired');
    }

    // Rotate refresh token atomically
    const newRawRefresh = randomUUID() + '.' + randomUUID();
    const newSession = await prisma.$transaction(async (tx) => {
      const created = await tx.refreshSession.create({
        data: {
          userId: session.userId,
          tokenHash: sha256(newRawRefresh),
          tokenFamily: session.tokenFamily,
          deviceId: session.deviceId,
          userAgent: req.header('User-Agent') || null,
          ipAddress: req.ip || null,
          expiresAt: new Date(Date.now() + config.jwtRefreshExpiresInDays * 86400 * 1000),
        },
      });
      await tx.refreshSession.update({
        where: { id: session.id },
        data: {
          revokedAt: new Date(),
          revokeReason: 'ROTATED',
          replacedByTokenId: created.id,
        },
      });
      return created;
    });

    const accessToken = signAccessToken({
      sub: session.user.id,
      email: session.user.email,
      role: session.user.role as any,
      displayName: session.user.displayName,
    });
    const csrfToken = setAuthCookies(res, newRawRefresh);

    res.json({
      accessToken,
      refreshToken: newRawRefresh,
      csrfToken,
      sessionId: newSession.id,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const incomingToken = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE];
    if (incomingToken) {
      await prisma.refreshSession.updateMany({
        where: { tokenHash: sha256(incomingToken), revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'USER_LOGOUT' },
      });
    }
    res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        avatarUrl: true,
        createdAt: true,
        subscriptions: {
          where: { status: { in: ['ACTIVE', 'TRIALING', 'EXPIRED', 'CANCELED'] } },
          orderBy: { currentPeriodEnd: 'desc' },
          take: 1,
          include: { plan: true },
        },
      },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
