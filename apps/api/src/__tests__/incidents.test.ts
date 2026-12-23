import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app';
import { signAccessToken, signPlaybackToken } from '../lib/crypto';
import { UserRole } from '@streamsphere/shared';
import { storageAdapter } from '../lib/storage';

const mockPrisma = vi.hoisted(() => ({
  $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  $transaction: vi.fn(async (fn: any) => fn(mockPrisma)),
  user: { findUnique: vi.fn() },
  content: { findUnique: vi.fn() },
  subscription: { findFirst: vi.fn() },
  entitlement: { findFirst: vi.fn() },
  playbackSession: { findUnique: vi.fn(), update: vi.fn() },
  processingJob: { findUnique: vi.fn(), update: vi.fn() },
  auditLog: { create: vi.fn() },
}));

vi.mock('@streamsphere/database', async () => {
  const actual = await vi.importActual<any>('@streamsphere/database');
  return { ...actual, prisma: mockPrisma };
});

const app = createApp();
const OPS_TOKEN = signAccessToken({ sub: 'ops-1', email: 'mediaops@streamsphere.local', role: UserRole.MEDIA_OPS, displayName: 'Media Ops' });
const VIEWER_TOKEN = signAccessToken({ sub: 'v-1', email: 'viewer@streamsphere.local', role: UserRole.VIEWER, displayName: 'Viewer' });

describe('Assessment 15 — Synthetic Incident Regression Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockImplementation(async ({ where }: any) => ({
      id: where.id,
      email: where.id === 'ops-1' ? 'mediaops@streamsphere.local' : 'viewer@streamsphere.local',
      role: where.id === 'ops-1' ? 'MEDIA_OPS' : 'VIEWER',
      displayName: 'Test User',
      isActive: true,
    }));
  });

  it('Incident 01: Failed transcoding job can be safely retried by Media Ops', async () => {
    mockPrisma.processingJob.findUnique.mockResolvedValue({
      id: 'job-fail-1',
      status: 'FAILED',
      attempts: 1,
      logs: [{ ts: new Date().toISOString(), level: 'ERROR', msg: 'FFmpeg timeout' }],
      mediaAsset: { id: 'asset-1' },
    });
    mockPrisma.processingJob.update.mockResolvedValue({ id: 'job-fail-1', status: 'QUEUED', attempts: 2 });

    const res = await request(app)
      .post('/api/v1/media/jobs/job-fail-1/retry')
      .set('Authorization', `Bearer ${OPS_TOKEN}`);

    expect(res.status).toBe(200);
    expect(res.body.job.status).toBe('QUEUED');
    expect(res.body.job.attempts).toBe(2);
  });

  it('Incident 02: Playback interruption when device is revoked mid-session', async () => {
    const token = signPlaybackToken({ sid: 's1', jti: 'j1', sub: 'v-1', cid: 'c1', did: 'd1', qty: '1080p' });
    mockPrisma.playbackSession.findUnique.mockResolvedValue({
      id: 's1',
      userId: 'v-1',
      contentId: 'c1',
      tokenJti: 'j1',
      status: 'ACTIVE',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      content: { slug: 'neon-horizon', requiredTier: 'STANDARD' },
      device: { isRevoked: true }, // Device revoked mid-stream!
    });

    const res = await request(app).get(`/api/v1/playback/stream/s1/1080p/seg_000.ts?token=${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_REVOKED');
  });

  it('Incident 03: Entitlement mismatch blocks FREE tier user from PREMIUM content', async () => {
    mockPrisma.content.findUnique.mockResolvedValue({ id: 'c-prem', status: 'PUBLISHED', requiredTier: 'PREMIUM', mediaAssets: [] });
    mockPrisma.entitlement.findFirst.mockResolvedValue(null);
    mockPrisma.subscription.findFirst.mockResolvedValue({
      id: 'sub-free',
      status: 'ACTIVE',
      currentPeriodEnd: new Date(Date.now() + 86400000),
      plan: { tier: 'FREE', maxQuality: '720p', maxConcurrentStreams: 1, maxDevices: 1 },
    });

    const res = await request(app)
      .post('/api/v1/playback/authorize')
      .set('Authorization', `Bearer ${VIEWER_TOKEN}`)
      .send({ contentId: '11111111-1111-1111-1111-111111111111', deviceId: '22222222-2222-2222-2222-222222222222' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ENTITLEMENT_REQUIRED');
  });

  it('Incident 05: Storage outage reports degraded readiness without crashing API', async () => {
    const spy = vi.spyOn(storageAdapter, 'healthCheck').mockResolvedValueOnce({ ok: false, provider: 'local' });
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body.storage.ok).toBe(false);
    spy.mockRestore();
  });
});
