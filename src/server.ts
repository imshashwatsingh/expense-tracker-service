import app from './app.js';
import { logger } from './common/logger.js';
import config from './config/index.js';
import { pool } from './db/index.js';

const server = app.listen(config.port, () => {
  logger.info({ port: config.port, env: config.nodeEnv }, 'Server is running');
});

server.on('error', (error) => {
  logger.error({ err: error }, 'Server error');
  process.exitCode = 1;
});

const shutdown = (signal: NodeJS.Signals): void => {
  logger.info({ signal }, 'Shutting down');

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, 'Error during shutdown');
      process.exitCode = 1;
      return;
    }

    void pool
      .end()
      .catch((poolError: unknown) => {
        logger.error({ err: poolError }, 'Error closing the database pool');
      })
      .finally(() => {
        logger.info('Server closed');
      });
  });
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));
