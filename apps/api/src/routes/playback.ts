import { Router } from 'express';
import { randomUUID } from 'crypto';
import {
  prisma,
  PlanTier,
  PlaybackSessionStatus,
  SubscriptionStatus,
  ContentStatus,
} from '@streamsphere/database';
import {
  AppError,
  ErrorCode,
  playbackAuthorizeSchema,
  progressSyncSchema,
} from '@streamsphere/shared';
import { requireAuth } from '../middleware/auth';
import { signPlaybackToken, verifyPlaybackToken } from '../lib/crypto';
import { cdnSignedUrlMock } from '../lib/integrations';
import { storageAdapter } from '../lib/storage';
import { config } from '../config';

export const playbackRouter = Router();

const TIER_RANK: Record<PlanTier, number> = {
  FREE: 0,
  STANDARD: 1,
  PREMIUM: 2,
};

export async function verifyCurrentEntitlement(userId: string, contentId: string, requiredTier: PlanTier) {
  const now = new Date();

  // 1. Free tier content is always entitled for active users
  if (requiredTier === PlanTier.FREE) {
    return { allowed: true, maxQuality: '720p', maxConcurrentStreams: 2, maxDevices: 3 };
  }

  // 2. Check explicit non-revoked, non-expired entitlement (e.g. comp or purchase)
  const directEntitlement = await prisma.entitlement.findFirst({
    where: {
      userId,
      revokedAt: null,
      AND: [
        { OR: [{ contentId }, { contentId: null }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ],
    },
    orderBy: { createdAt: 'desc' },
  });

  if (directEntitlement && (!directEntitlement.tier || TIER_RANK[directEntitlement.tier] >= TIER_RANK[requiredTier])) {
    return { allowed: true, maxQuality: '1080p', maxConcurrentStreams: 4, maxDevices: 5 };
  }

  // 3. Check active subscription
  const latestSub = await prisma.subscription.findFirst({
    where: { userId },
    orderBy: { currentPeriodEnd: 'desc' },
    include: { plan: true },
  });

  if (!latestSub) {
    throw new AppError(403, ErrorCode.ENTITLEMENT_REQUIRED, 'Active subscription required to stream this title');
  }

  if (
    latestSub.status === SubscriptionStatus.EXPIRED ||
    latestSub.status === SubscriptionStatus.CANCELED ||
    latestSub.currentPeriodEnd <= now
  ) {
    throw new AppError(403, ErrorCode.SUBSCRIPTION_EXPIRED, 'Your subscription has expired. Renew to continue streaming.');
  }

  if (latestSub.status !== SubscriptionStatus.ACTIVE && latestSub.status !== SubscriptionStatus.TRIALING) {
    throw new AppError(403, ErrorCode.ENTITLEMENT_REQUIRED, 'Subscription is not in an active state');
  }

  if (TIER_RANK[latestSub.plan.tier] < TIER_RANK[requiredTier]) {
    throw new AppError(
      403,
      ErrorCode.ENTITLEMENT_REQUIRED,
      `This title requires the ${requiredTier} plan (current: ${latestSub.plan.tier})`
    );
  }

  return {
    allowed: true,
    maxQuality: latestSub.plan.maxQuality,
    maxConcurrentStreams: latestSub.plan.maxConcurrentStreams,
    maxDevices: latestSub.plan.maxDevices,
  };
}

playbackRouter.post('/authorize', requireAuth, async (req, res, next) => {
  try {
    const data = playbackAuthorizeSchema.parse(req.body);
    const userId = req.user!.id;
    const now = new Date();

    const content = await prisma.content.findUnique({
      where: { id: data.contentId },
      include: { mediaAssets: { include: { renditions: true } } },
    });

    if (!content || content.status !== ContentStatus.PUBLISHED) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Content not found or unavailable');
    }

    const entitlement = await verifyCurrentEntitlement(userId, content.id, content.requiredTier);

    // Check device ownership and device limit
    const device = await prisma.device.findFirst({
      where: { id: data.deviceId, userId, isRevoked: false },
    });
    if (!device) {
      throw new AppError(403, ErrorCode.FORBIDDEN, 'Device not registered or has been revoked');
    }

    const activeDeviceCount = await prisma.device.count({ where: { userId, isRevoked: false } });
    if (activeDeviceCount > entitlement.maxDevices) {
      throw new AppError(
        403,
        ErrorCode.DEVICE_LIMIT_EXCEEDED,
        `Device limit exceeded (${activeDeviceCount}/${entitlement.maxDevices})`
      );
    }

    // Determine quality
    const quality = data.preferredQuality === 'auto' ? entitlement.maxQuality : data.preferredQuality;
    const tokenJti = randomUUID();
    const expiresAt = new Date(now.getTime() + config.playbackTokenTtlSeconds * 1000);

    // Atomic transaction for concurrent stream limit + session creation
    const session = await prisma.$transaction(async (tx) => {
      // Expire stale sessions first
      await tx.playbackSession.updateMany({
        where: { userId, status: PlaybackSessionStatus.ACTIVE, expiresAt: { lte: now } },
        data: { status: PlaybackSessionStatus.EXPIRED, endedAt: now },
      });

      const activeStreams = await tx.playbackSession.count({
        where: { userId, status: PlaybackSessionStatus.ACTIVE, expiresAt: { gt: now } },
      });

      if (activeStreams >= entitlement.maxConcurrentStreams) {
        throw new AppError(
          429,
          ErrorCode.CONCURRENT_SESSION_LIMIT,
          `Concurrent stream limit reached (${activeStreams}/${entitlement.maxConcurrentStreams})`
        );
      }

      const created = await tx.playbackSession.create({
        data: {
          userId,
          contentId: content.id,
          episodeId: data.episodeId ?? null,
          deviceId: device.id,
          tokenJti,
          quality,
          status: PlaybackSessionStatus.ACTIVE,
          ipAddress: req.ip || null,
          expiresAt,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: userId,
          action: 'PLAYBACK_AUTHORIZED',
          resource: 'PlaybackSession',
          resourceId: created.id,
          requestId: req.requestId,
          details: { contentId: content.id, quality, deviceId: device.id },
        },
      });

      return created;
    });

    const playbackToken = signPlaybackToken({
      sid: session.id,
      jti: tokenJti,
      sub: userId,
      cid: content.id,
      did: device.id,
      qty: quality,
    });

    const rawGatewayPath = `/api/v1/playback/stream/${session.id}/${quality}/stream.m3u8?token=${encodeURIComponent(playbackToken)}`;
    const signedStreamUrl = cdnSignedUrlMock.signGatewayPath(rawGatewayPath, Math.floor(expiresAt.getTime() / 1000));

    // Fetch resume position
    const resume = await prisma.watchProgress.findFirst({
      where: { userId, contentId: content.id, episodeId: data.episodeId ?? null },
    });

    res.status(201).json({
      sessionId: session.id,
      playbackToken,
      streamUrl: signedStreamUrl,
      quality,
      expiresAt: expiresAt.toISOString(),
      resumePositionSeconds: resume?.positionSeconds ?? 0,
    });
  } catch (err) {
    next(err);
  }
});

playbackRouter.post('/heartbeat', requireAuth, async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId || '');
    const session = await prisma.playbackSession.findUnique({
      where: { id: sessionId },
      include: { content: true },
    });
    if (!session || session.userId !== req.user!.id) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Playback session not found');
    }
    if (session.status !== PlaybackSessionStatus.ACTIVE || session.revokedAt) {
      throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Playback session is no longer active');
    }

    // Re-check current entitlement on heartbeat
    await verifyCurrentEntitlement(req.user!.id, session.contentId, session.content.requiredTier);

    const newExpiresAt = new Date(Date.now() + config.playbackTokenTtlSeconds * 1000);
    const updated = await prisma.playbackSession.update({
      where: { id: session.id },
      data: { lastHeartbeat: new Date(), expiresAt: newExpiresAt },
    });

    const refreshedToken = signPlaybackToken({
      sid: session.id,
      jti: session.tokenJti,
      sub: session.userId,
      cid: session.contentId,
      did: session.deviceId,
      qty: session.quality,
    });

    res.json({
      sessionId: updated.id,
      expiresAt: newExpiresAt.toISOString(),
      playbackToken: refreshedToken,
    });
  } catch (err) {
    next(err);
  }
});

playbackRouter.post('/progress', requireAuth, async (req, res, next) => {
  try {
    const data = progressSyncSchema.parse(req.body);
    const userId = req.user!.id;

    const session = await prisma.playbackSession.findUnique({ where: { id: data.sessionId } });
    if (!session || session.userId !== userId) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Playback session not found');
    }

    const result = await prisma.$transaction(async (tx) => {
      // Idempotency check
      const existingEvent = await tx.progressEvent.findUnique({
        where: { idempotencyKey: data.idempotencyKey },
      });
      if (existingEvent) {
        return { duplicate: true, positionSeconds: existingEvent.positionSec };
      }

      await tx.progressEvent.create({
        data: {
          idempotencyKey: data.idempotencyKey,
          sessionId: session.id,
          userId,
          positionSec: data.positionSeconds,
        },
      });

      const existingProg = await tx.watchProgress.findFirst({
        where: { userId, contentId: session.contentId, episodeId: session.episodeId },
      });

      // Out-of-order guard: ignore stale client timestamps
      if (existingProg && BigInt(data.clientTimestamp) < existingProg.lastClientTimestamp) {
        return { duplicate: false, ignoredOutOfOrder: true, positionSeconds: existingProg.positionSeconds };
      }

      const completed = data.positionSeconds >= Math.floor(data.durationSeconds * 0.9);

      if (existingProg) {
        await tx.watchProgress.update({
          where: { id: existingProg.id },
          data: {
            positionSeconds: data.positionSeconds,
            durationSeconds: data.durationSeconds,
            completed,
            lastClientTimestamp: BigInt(data.clientTimestamp),
          },
        });
      } else {
        await tx.watchProgress.create({
          data: {
            userId,
            contentId: session.contentId,
            episodeId: session.episodeId,
            positionSeconds: data.positionSeconds,
            durationSeconds: data.durationSeconds,
            completed,
            lastClientTimestamp: BigInt(data.clientTimestamp),
          },
        });
      }

      await tx.watchHistory.create({
        data: {
          userId,
          contentId: session.contentId,
          episodeId: session.episodeId,
          watchedSeconds: data.positionSeconds,
          completed,
        },
      });

      return { duplicate: false, positionSeconds: data.positionSeconds, completed };
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

playbackRouter.post('/end', requireAuth, async (req, res, next) => {
  try {
    const sessionId = String(req.body?.sessionId || '');
    const session = await prisma.playbackSession.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== req.user!.id) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Playback session not found');
    }

    await prisma.playbackSession.update({
      where: { id: session.id },
      data: { status: PlaybackSessionStatus.ENDED, endedAt: new Date() },
    });

    res.json({ ok: true, sessionId: session.id });
  } catch (err) {
    next(err);
  }
});

/**
 * Protected Media Gateway (Assessment 04)
 * Checks token signature, session status, revocation, and CURRENT subscription/entitlement
 * on EVERY playlist & segment request. Never exposes public storage URLs.
 */
playbackRouter.get('/stream/:sessionId/:quality/:filename', async (req, res, next) => {
  try {
    const { sessionId, quality, filename } = req.params;
    const token = (req.query.token as string) || req.header('X-Playback-Token') || '';
    const payload = verifyPlaybackToken(token);

    if (!payload || payload.sid !== sessionId) {
      throw new AppError(401, ErrorCode.TOKEN_INVALID, 'Invalid or expired playback token');
    }

    const session = await prisma.playbackSession.findUnique({
      where: { id: sessionId },
      include: { content: true, device: true },
    });

    if (!session || session.tokenJti !== payload.jti) {
      throw new AppError(401, ErrorCode.TOKEN_INVALID, 'Playback session mismatch');
    }

    if (session.revokedAt || session.status === PlaybackSessionStatus.REVOKED || session.device.isRevoked) {
      throw new AppError(401, ErrorCode.TOKEN_REVOKED, 'Playback session has been revoked');
    }

    if (session.status !== PlaybackSessionStatus.ACTIVE || session.expiresAt <= new Date()) {
      throw new AppError(401, ErrorCode.TOKEN_EXPIRED, 'Playback session expired');
    }

    // CRITICAL: Re-check current entitlement on every media request (blocks replayed links after expiration!)
    await verifyCurrentEntitlement(session.userId, session.contentId, session.content.requiredTier);

    if (filename === 'stream.m3u8') {
      const m3u8 = [
        '#EXTM3U',
        '#EXT-X-VERSION:3',
        '#EXT-X-TARGETDURATION:6',
        '#EXT-X-MEDIA-SEQUENCE:0',
        '#EXTINF:6.0,',
        `seg_000.ts?token=${encodeURIComponent(token)}`,
        '#EXT-X-ENDLIST',
      ].join('\n');
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
      res.setHeader('Cache-Control', 'no-store');
      res.send(m3u8);
      return;
    }

    // Serve private segment from storage or synthetic TS packet fallback
    const stored = await storageAdapter.getObject(
      config.minioBucketPrivate,
      `hls/${session.content.slug}/${quality}/${filename}`
    );
    const bytes = stored || Buffer.from('\x47\x40\x00\x10'.repeat(64), 'binary');
    res.setHeader('Content-Type', 'video/mp2t');
    res.setHeader('Cache-Control', 'no-store');
    res.send(bytes);
  } catch (err) {
    next(err);
  }
});
