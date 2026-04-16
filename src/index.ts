import { app, prisma } from './app.js';
import { config } from './config/index.js';
import { logger } from './middleware/logger.js';

const server = app.listen(config.port, () => {
  logger.info({ port: config.port, env: config.nodeEnv }, `forge-hr server listening on port ${config.port}`);
});

// ---------------------------------------------------------------------------
// Graceful shutdown
// ---------------------------------------------------------------------------

function shutdown(signal: string) {
  logger.info({ signal }, 'received shutdown signal, closing gracefully');

  server.close(async () => {
    await prisma.$disconnect();
    logger.info('server closed');
    process.exit(0);
  });

  // Force exit after 10 seconds if graceful shutdown stalls
  setTimeout(() => {
    logger.error('graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 10_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// ---------------------------------------------------------------------------
// Unhandled errors
// ---------------------------------------------------------------------------

process.on('unhandledRejection', (reason: unknown) => {
  logger.error({ err: reason }, 'unhandled promise rejection');
  process.exit(1);
});

process.on('uncaughtException', (err: Error) => {
  logger.error({ err }, 'uncaught exception');
  process.exit(1);
});
