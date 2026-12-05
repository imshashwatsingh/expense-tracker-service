import path from 'node:path';
import { pathToFileURL } from 'node:url';

import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

import config from '../config/index.js';
import { logger } from '../common/logger.js';
import { createSslConfig, normalizeConnectionString } from './index.js';

const { Pool } = pg;

export const runMigrations = async (): Promise<void> => {
  const pool = new Pool({
    connectionString: normalizeConnectionString(config.databaseUrlUnpooled),
    ssl: createSslConfig(),
    max: 1,
    connectionTimeoutMillis: 10000,
  });

  try {
    const db = drizzle({ client: pool });
    await migrate(db, {
      migrationsFolder: path.resolve(process.cwd(), 'src/db/migrations'),
    });
  } finally {
    await pool.end();
  }
};

const isMain =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  runMigrations()
    .then(() => {
      logger.info('Database migrations applied');
    })
    .catch((error: unknown) => {
      logger.error({ err: error }, 'Database migration failed');
      process.exitCode = 1;
    });
}
