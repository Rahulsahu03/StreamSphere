import 'dotenv/config';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  appEnv: process.env.APP_ENV || 'local',
  port: Number(process.env.API_PORT || 4000),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim()),
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production-32chars',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production-32chars',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresInDays: 7,
  playbackTokenSecret: process.env.PLAYBACK_TOKEN_SECRET || 'dev-playback-hmac-secret-change-in-production',
  playbackTokenTtlSeconds: Number(process.env.PLAYBACK_TOKEN_TTL_SECONDS || 120),
  csrfSecret: process.env.CSRF_SECRET || 'dev-csrf-secret-change-in-production',
  internalServiceSecret: process.env.INTERNAL_SERVICE_SECRET || 'dev-internal-service-secret-32chars',
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || 'dev-webhook-secret-change-in-production',
  cdnSigningSecret: process.env.CDN_SIGNING_SECRET || 'dev-cdn-signing-secret',
  get enableDemoAccounts(): boolean {
    const raw = (process.env['ENABLE_DEMO_ACCOUNTS'] ?? '').trim().toLowerCase();
    if (raw === 'true' || raw === '1') return true;
    if (raw === 'false' || raw === '0') return false;
    return process.env['NODE_ENV'] !== 'production';
  },
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  localStoragePath: process.env.LOCAL_STORAGE_PATH || './storage',
  minioEndpoint: process.env.MINIO_ENDPOINT || 'http://localhost:9000',
  minioBucketPrivate: process.env.MINIO_BUCKET_PRIVATE || 'streamsphere-private',
  mediaProcessingUrl: process.env.MEDIA_PROCESSING_URL || 'http://localhost:8001',
  recommendationsUrl: process.env.RECOMMENDATIONS_URL || 'http://localhost:8002',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
};
