import config from './src/config/index.js';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dbCredentials: {
    url: config.databaseUrlUnpooled,
  },
  casing: 'snake_case',
  verbose: true,
  strict: true,
});
