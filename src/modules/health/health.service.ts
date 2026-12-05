import { logger } from '../../common/logger.js';
import ApiError from '../../common/utils/api-error.js';
import { pool } from '../../db/index.js';

export interface HealthStatus {
  status: 'ok';
  timestamp: string;
  uptime: number;
}

export interface ReadyStatus {
  status: 'ready';
  database: 'ok';
}

const getHealth = (): HealthStatus => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: process.uptime(),
});

const checkReady = async (): Promise<ReadyStatus> => {
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await pool.query('select 1');
      return { status: 'ready', database: 'ok' };
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
  }

  logger.error({ err: lastError }, 'Database readiness check failed');
  throw ApiError.internal('Database is not ready', 'database_unavailable');
};

export { checkReady, getHealth };
