import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import crypto from 'crypto';
import { createApp } from '../app';
import { signAccessToken, signPlaybackToken } from '../lib/crypto';
import { UserRole } from '@streamsphere/shared';
import { config } from '../config';

// Mock Prisma for fast deterministic API security & boundary tests
const mockPrisma = vi.hoisted(() => ({
  $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  $transaction: vi.fn(async (fnOrArr: any) => {
    if (typeof fnOrArr === 'function') return fnOrArr(mockPrisma);
    return Promise.all(fnOrArr);
  }),
  user: { findUnique: vi.fn() },
  content: { findUnique: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
  subscription: { findFirst: vi.fn(), update: vi.fn(), updateMany: vi.fn(), create: vi.fn() },
  entitlement: { findFirst: vi.fn() },
  device: { findFirst: vi.fn(), count: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  playbackSession: {
    findUnique: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  watchProgress: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  progressEvent: { findUnique: vi.fn(), create: vi.fn() },
  watchHistory: { create: vi.fn() },
  playlist: { findUnique: vi.fn() },
  webhookEvent: { findUnique: vi.fn(), create: vi.fn() },
  auditLog: { create: vi.fn() },
}));

vi.mock('@streamsphere/database', async () => {
  const actual = await vi.importActual<any>('@streamsphere/database');
  return {
    ...actual,
    prisma: mockPrisma,
  };
});

const app = createApp();

const VIEWER_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_USER_ID = '22222222-2222-2222-2222-222222222222';
const CONTENT_ID = '33333333-3333-3333-3333-333333333333';
const DEVICE_ID = '44444444-4444-4444-4444-444444444444';
const SESSION_ID = '55555555-5555-5555-5555-555555555555';

const viewerToken = signAccessToken({
  sub: VIEWER_ID,
  email: 'viewer@streamsphere.local',
  role: UserRole.VIEWER,
  displayName: 'Alex Viewer',
});

describe('StreamSphere API Security & Assessment Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue({
      id: VIEWER_ID,
      email: 'viewer@streamsphere.local',
      role: 'VIEWER',
      displayName: 'Alex Viewer',
      isActive: true,
    });
  });

  it('GET /health returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('GET /api/v1/openapi.json returns OpenAPI spec', async () => {
    const res = await request(app).get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
  });

  it('denies VIEWER from creating catalog content (403 FORBIDDEN)', async () => {
    const res = await request(app)
      .post('/api/v1/catalog')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ title: 'Unauthorized Movie' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('blocks playback authorization for expired subscription (403 SUBSCRIPTION_EXPIRED)', async () => {
    mockPrisma.content.findUnique.mockResolvedValue({
      id: CONTENT_ID,
      status: 'PUBLISHED',
      requiredTier: 'STANDARD',
      mediaAssets: [],
    });
    mockPrisma.entitlement.findFirst.mockResolvedValue(null);
    mockPrisma.subscription.findFirst.mockResolvedValue({
      id: 'sub-1',
      status: 'EXPIRED',
      currentPeriodEnd: new Date(Date.now() - 86400 * 1000),
      plan: { tier: 'STANDARD', maxQuality: '1080p', maxConcurrentStreams: 2, maxDevices: 3 },
    });

    const res = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: CONTENT_ID, deviceId: DEVICE_ID });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUBSCRIPTION_EXPIRED');
  });

  it('blocks concurrent stream limit exceeded (429 CONCURRENT_SESSION_LIMIT)', async () => {
    mockPrisma.content.findUnique.mockResolvedValue({
      id: CONTENT_ID,
      status: 'PUBLISHED',
      requiredTier: 'STANDARD',
      mediaAssets: [],
    });
    mockPrisma.entitlement.findFirst.mockResolvedValue(null);
    mockPrisma.subscription.findFirst.mockResolvedValue({
      id: 'sub-1',
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() + 86400 * 1000),
      plan: { tier: 'STANDARD', maxQuality: '1080p', maxConcurrentStreams: 1, maxDevices: 3 },
    });
    mockPrisma.device.findFirst.mockResolvedValue({ id: DEVICE_ID, userId: VIEWER_ID, isRevoked: false });
    mockPrisma.device.count.mockResolvedValue(1);
    mockPrisma.playbackSession.count.mockResolvedValue(1); // Already at limit 1/1

    const res = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: CONTENT_ID, deviceId: DEVICE_ID });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('CONCURRENT_SESSION_LIMIT');
  });

  it('rejects replayed playback link after session revocation (401 TOKEN_REVOKED)', async () => {
    const token = signPlaybackToken({
      sid: SESSION_ID,
      jti: 'jti-1',
      sub: VIEWER_ID,
      cid: CONTENT_ID,
      did: DEVICE_ID,
      qty: '1080p',
    });

    mockPrisma.playbackSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: VIEWER_ID,
      contentId: CONTENT_ID,
      tokenJti: 'jti-1',
      status: 'REVOKED',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
      content: { slug: 'neon-horizon', requiredTier: 'STANDARD' },
      device: { isRevoked: false },
    });

    const res = await request(app).get(`/api/v1/playback/stream/${SESSION_ID}/1080p/stream.m3u8?token=${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_REVOKED');
  });

  it('rejects replayed playback link when subscription expired mid-stream (403 SUBSCRIPTION_EXPIRED)', async () => {
    const token = signPlaybackToken({
      sid: SESSION_ID,
      jti: 'jti-2',
      sub: VIEWER_ID,
      cid: CONTENT_ID,
      did: DEVICE_ID,
      qty: '1080p',
    });

    mockPrisma.playbackSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: VIEWER_ID,
      contentId: CONTENT_ID,
      tokenJti: 'jti-2',
      status: 'ACTIVE',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      content: { slug: 'cybernetic-drift', requiredTier: 'STANDARD' },
      device: { isRevoked: false },
    });
    mockPrisma.entitlement.findFirst.mockResolvedValue(null);
    mockPrisma.subscription.findFirst.mockResolvedValue({
      id: 'sub-exp',
      status: 'EXPIRED',
      currentPeriodEnd: new Date(Date.now() - 1000),
      plan: { tier: 'STANDARD' },
    });

    const res = await request(app).get(`/api/v1/playback/stream/${SESSION_ID}/1080p/seg_000.ts?token=${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('SUBSCRIPTION_EXPIRED');
  });

  it('prevents cross-user playlist modification (403 FORBIDDEN)', async () => {
    mockPrisma.playlist.findUnique.mockResolvedValue({
      id: 'pl-1',
      userId: OTHER_USER_ID,
      name: 'Other User Playlist',
    });

    const res = await request(app)
      .post('/api/v1/playlists/pl-1/items')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ contentId: CONTENT_ID });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('verifies webhook signature and enforces idempotency on duplicate payment webhooks', async () => {
    const payload = { eventId: 'evt_123', eventType: 'subscription.expired', externalSubId: 'sub_abc' };
    const sig = crypto.createHmac('sha256', config.paymentWebhookSecret).update(JSON.stringify(payload)).digest('hex');

    // Invalid signature -> 401
    const badRes = await request(app)
      .post('/api/v1/subscriptions/webhooks/payment')
      .set('X-Webhook-Signature', 'invalid')
      .send(payload);
    expect(badRes.status).toBe(401);

    // Duplicate event -> duplicate: true
    mockPrisma.webhookEvent.findUnique.mockResolvedValue({ id: 'w1', providerEventId: 'evt_123' });
    const dupRes = await request(app)
      .post('/api/v1/subscriptions/webhooks/payment')
      .set('X-Webhook-Signature', sig)
      .send(payload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.duplicate).toBe(true);
  });

  it('handles idempotent and out-of-order watch progress sync', async () => {
    mockPrisma.playbackSession.findUnique.mockResolvedValue({
      id: SESSION_ID,
      userId: VIEWER_ID,
      contentId: CONTENT_ID,
      episodeId: null,
    });
    mockPrisma.progressEvent.findUnique.mockResolvedValue({
      id: 'pe-1',
      idempotencyKey: 'idem-progress-1',
      positionSec: 450,
    });

    const res = await request(app)
      .post('/api/v1/playback/progress')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        sessionId: SESSION_ID,
        positionSeconds: 450,
        durationSeconds: 3600,
        clientTimestamp: Date.now(),
        idempotencyKey: 'idem-progress-1',
      });

    expect(res.status).toBe(200);
    expect(res.body.duplicate).toBe(true);
    expect(res.body.positionSeconds).toBe(450);
  });
});
