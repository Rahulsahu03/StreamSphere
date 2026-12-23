import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { prisma } from '@streamsphere/database';
import { config } from './config';
import { requestIdMiddleware } from './middleware/requestId';
import { errorHandler } from './middleware/errorHandler';
import { storageAdapter } from './lib/storage';
import { openApiSpec } from './openapi';
import { artworkRouter } from './routes/artwork';
import { authRouter } from './routes/auth';
import { catalogRouter } from './routes/catalog';
import { mediaRouter } from './routes/media';
import { playbackRouter } from './routes/playback';
import { subscriptionsRouter } from './routes/subscriptions';
import { playlistsRouter } from './routes/playlists';
import { watchRouter } from './routes/watch';
import { devicesRouter } from './routes/devices';
import { notificationsRouter } from './routes/notifications';
import { supportRouter } from './routes/support';
import { adminRouter } from './routes/admin';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.set('etag', false);

  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: config.nodeEnv === 'test' ? 1000 : 180,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false, ip: false },
  });
  app.use('/api', apiLimiter);

  // Health & Readiness
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'streamsphere-api',
      env: config.appEnv,
      demoAccountsEnabled: config.enableDemoAccounts,
    });
  });

  app.get('/ready', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      const storage = await storageAdapter.healthCheck();
      res.json({ status: 'ready', db: 'connected', storage });
    } catch {
      res.status(503).json({ status: 'not_ready', db: 'disconnected' });
    }
  });

  // OpenAPI / Swagger Docs
  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Versioned API Routes
  app.use('/api/v1/artwork', artworkRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/catalog', catalogRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use('/api/v1/playback', playbackRouter);
  app.use('/api/v1/subscriptions', subscriptionsRouter);
  app.use('/api/v1/playlists', playlistsRouter);
  app.use('/api/v1/watch', watchRouter);
  app.use('/api/v1/devices', devicesRouter);
  app.use('/api/v1/notifications', notificationsRouter);
  app.use('/api/v1/support', supportRouter);
  app.use('/api/v1/admin', adminRouter);

  app.use(errorHandler);
  return app;
}
