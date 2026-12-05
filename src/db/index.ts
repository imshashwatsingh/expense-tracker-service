import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';

import config from '../config/index.js';
import { logger } from '../common/logger.js';
import * as schema from './schema/index.js';

const { Pool } = pg;

/**
 * pg treats sslmode=prefer/require/verify-ca as verify-full aliases and warns.
 * Neon also adds channel_binding=require, which node-postgres does not need.
 * Normalise both while preserving the connection string.
 */
export const normalizeConnectionString = (connectionString: string): string =>
  connectionString
    .replace(/([?&])channel_binding=[^&]*&?/g, '$1')
    .replace(/([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/g, '$1verify-full')
    .replace(/[?&]$/g, '');

export const createSslConfig = (): false | { rejectUnauthorized: boolean } =>
  config.dbSsl ? { rejectUnauthorized: false } : false;

export const pool = new Pool({
  connectionString: normalizeConnectionString(config.databaseUrl),
  ssl: createSslConfig(),
  max: config.isProduction ? 3 : 5,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
});

pool.on('error', (error) => {
  logger.error({ err: error }, 'Unexpected error on idle database client');
});

export const db = drizzle({ client: pool, schema });
