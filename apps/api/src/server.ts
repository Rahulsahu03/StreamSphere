import { createApp } from './app';
import { config } from './config';
import { logger } from './lib/logger';
import { prisma } from '@streamsphere/database';

const app = createApp();
const server = app.listen(config.port, () => {
  logger.info('StreamSphere API listening', { port: config.port, env: config.appEnv });
});

async function shutdown(signal: string) {
  logger.info('Graceful shutdown initiated', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    logger.info('StreamSphere API stopped cleanly');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
