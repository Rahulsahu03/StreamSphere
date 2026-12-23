import { Router } from 'express';
import { prisma, SubscriptionStatus, PlaybackSessionStatus } from '@streamsphere/database';
import { AppError, ErrorCode, subscribePlanSchema } from '@streamsphere/shared';
import { requireAuth } from '../middleware/auth';
import { sandboxPaymentAdapter, sandboxEmailAdapter } from '../lib/integrations';
import { verifyWebhookSignature } from '../lib/crypto';

export const subscriptionsRouter = Router();

subscriptionsRouter.get('/plans', async (_req, res, next) => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { priceCents: 'asc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const subscription = await prisma.subscription.findFirst({
      where: { userId: req.user!.id },
      orderBy: { currentPeriodEnd: 'desc' },
      include: { plan: true },
    });
    res.json({ subscription });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.post('/subscribe', requireAuth, async (req, res, next) => {
  try {
    const data = subscribePlanSchema.parse(req.body);
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: data.planId } });
    if (!plan || !plan.isActive) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Subscription plan not found');
    }

    const checkout = await sandboxPaymentAdapter.createSandboxCheckout(
      req.user!.id,
      plan.id,
      plan.priceCents,
      data.paymentMethodToken
    );
    if (!checkout.success) {
      throw new AppError(402, ErrorCode.VALIDATION_ERROR, checkout.error || 'Sandbox payment failed');
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime() + plan.billingIntervalDays * 86400 * 1000);

    const subscription = await prisma.$transaction(async (tx) => {
      // Mark previous active subscriptions as canceled
      await tx.subscription.updateMany({
        where: { userId: req.user!.id, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
        data: { status: SubscriptionStatus.CANCELED, cancelAtPeriodEnd: false },
      });

      const created = await tx.subscription.create({
        data: {
          userId: req.user!.id,
          planId: plan.id,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          provider: 'sandbox',
          externalSubId: checkout.externalSubId,
        },
        include: { plan: true },
      });

      await tx.notification.create({
        data: {
          userId: req.user!.id,
          type: 'SUBSCRIPTION',
          title: `Subscribed to ${plan.name}`,
          message: `Your sandbox ${plan.name} subscription is active until ${periodEnd.toDateString()}.`,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user!.id,
          action: 'SUBSCRIPTION_ACTIVATED',
          resource: 'Subscription',
          resourceId: created.id,
          requestId: req.requestId,
          details: { planTier: plan.tier, amountCents: plan.priceCents },
        },
      });

      return created;
    });

    await sandboxEmailAdapter.sendEmail(
      req.user!.email,
      `StreamSphere ${plan.name} Subscription Activated`,
      `Your ${plan.name} plan is now active.`
    );

    res.status(201).json({ subscription, paymentMode: 'SANDBOX_MOCK' });
  } catch (err) {
    next(err);
  }
});

subscriptionsRouter.post('/cancel', requireAuth, async (req, res, next) => {
  try {
    const active = await prisma.subscription.findFirst({
      where: { userId: req.user!.id, status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] } },
      orderBy: { currentPeriodEnd: 'desc' },
    });
    if (!active) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'No active subscription found');
    }

    const updated = await prisma.subscription.update({
      where: { id: active.id },
      data: { cancelAtPeriodEnd: true },
      include: { plan: true },
    });
    res.json({ subscription: updated });
  } catch (err) {
    next(err);
  }
});

/**
 * Payment Webhook Endpoint (Assessment 08)
 * Verifies HMAC signature and guarantees idempotency via providerEventId unique constraint.
 */
subscriptionsRouter.post('/webhooks/payment', async (req, res, next) => {
  try {
    const rawBody = JSON.stringify(req.body || {});
    const sig = req.header('X-Webhook-Signature');
    if (!verifyWebhookSignature(rawBody, sig)) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, 'Invalid webhook signature');
    }

    const eventId = String(req.body?.eventId || '');
    const eventType = String(req.body?.eventType || '');
    const externalSubId = String(req.body?.externalSubId || '');

    if (!eventId || !eventType) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'eventId and eventType are required');
    }

    // Idempotency check
    const existing = await prisma.webhookEvent.findUnique({ where: { providerEventId: eventId } });
    if (existing) {
      res.json({ ok: true, duplicate: true, eventId });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.webhookEvent.create({
        data: {
          provider: 'sandbox_payment',
          providerEventId: eventId,
          eventType,
          payload: req.body,
          signature: sig || null,
          status: 'PROCESSED',
        },
      });

      if (eventType === 'subscription.expired' && externalSubId) {
        const sub = await tx.subscription.findUnique({ where: { externalSubId } });
        if (sub) {
          await tx.subscription.update({
            where: { id: sub.id },
            data: { status: SubscriptionStatus.EXPIRED, currentPeriodEnd: new Date() },
          });
          // Revoke active playback sessions immediately
          await tx.playbackSession.updateMany({
            where: { userId: sub.userId, status: PlaybackSessionStatus.ACTIVE },
            data: { status: PlaybackSessionStatus.REVOKED, revokedAt: new Date(), revokeReason: 'SUBSCRIPTION_EXPIRED' },
          });
        }
      }
    });

    res.json({ ok: true, duplicate: false, eventId });
  } catch (err) {
    next(err);
  }
});
