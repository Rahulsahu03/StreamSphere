import { Router } from 'express';
import { prisma, SubscriptionStatus, PlaybackSessionStatus } from '@streamsphere/database';
import { AppError, ErrorCode, supportActionSchema } from '@streamsphere/shared';
import { requireAuth, requirePermission } from '../middleware/auth';

export const supportRouter = Router();

supportRouter.get('/requests', requireAuth, async (req, res, next) => {
  try {
    const isSupport = ['SUBSCRIPTION_SUPPORT', 'ADMIN'].includes(req.user!.role);
    const requests = await prisma.supportRequest.findMany({
      where: isSupport ? undefined : { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            subscriptions: { orderBy: { currentPeriodEnd: 'desc' }, take: 1, include: { plan: true } },
          },
        },
      },
    });
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

supportRouter.post('/requests', requireAuth, async (req, res, next) => {
  try {
    const subject = String(req.body?.subject || '').trim();
    const description = String(req.body?.description || '').trim();
    if (subject.length < 4 || description.length < 10) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Subject and detailed description required');
    }
    const request = await prisma.supportRequest.create({
      data: { userId: req.user!.id, subject, description },
    });
    res.status(201).json({ request });
  } catch (err) {
    next(err);
  }
});

supportRouter.get('/subscribers', requireAuth, requirePermission('subscription:support_read'), async (_req, res, next) => {
  try {
    const subscribers = await prisma.user.findMany({
      where: { role: 'VIEWER' },
      select: {
        id: true,
        email: true,
        displayName: true,
        subscriptions: { orderBy: { currentPeriodEnd: 'desc' }, take: 1, include: { plan: true } },
        _count: { select: { devices: true, playbackSessions: true } },
      },
      take: 50,
    });
    res.json({ subscribers });
  } catch (err) {
    next(err);
  }
});

supportRouter.post('/users/:userId/action', requireAuth, requirePermission('subscription:support_action'), async (req, res, next) => {
  try {
    const data = supportActionSchema.parse(req.body);
    const targetUserId = String(req.params.userId);
    const days = data.days ?? 14;

    await prisma.$transaction(async (tx) => {
      if (data.action === 'EXTEND_TRIAL' || data.action === 'SANDBOX_RENEW') {
        const sub = await tx.subscription.findFirst({
          where: { userId: targetUserId },
          orderBy: { currentPeriodEnd: 'desc' },
        });
        if (!sub) throw new AppError(404, ErrorCode.NOT_FOUND, 'No subscription found for user');
        const base = sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date();
        await tx.subscription.update({
          where: { id: sub.id },
          data: {
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: new Date(base.getTime() + days * 86400 * 1000),
          },
        });
      } else if (data.action === 'CANCEL_SUBSCRIPTION') {
        await tx.subscription.updateMany({
          where: { userId: targetUserId, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
          data: { status: SubscriptionStatus.CANCELED },
        });
        await tx.playbackSession.updateMany({
          where: { userId: targetUserId, status: PlaybackSessionStatus.ACTIVE },
          data: { status: PlaybackSessionStatus.REVOKED, revokedAt: new Date(), revokeReason: 'SUPPORT_CANCELED' },
        });
      } else if (data.action === 'RESET_DEVICES') {
        await tx.device.updateMany({
          where: { userId: targetUserId },
          data: { isRevoked: true },
        });
      } else if (data.action === 'GRANT_COMP_ENTITLEMENT') {
        await tx.entitlement.create({
          data: {
            userId: targetUserId,
            tier: 'PREMIUM',
            source: 'COMP',
            grantedBy: req.user!.email,
            expiresAt: new Date(Date.now() + days * 86400 * 1000),
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: `SUPPORT_${data.action}`,
          resource: 'User',
          resourceId: targetUserId,
          requestId: req.requestId,
          details: { reason: data.reason, days },
        },
      });
    });

    res.json({ ok: true, action: data.action });
  } catch (err) {
    next(err);
  }
});
