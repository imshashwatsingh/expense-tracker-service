import { existsSync } from 'node:fs';

// Husky is a dev dependency. Production installs (Vercel) omit it and CI does
// not need Git hooks, so only install hooks locally when both exist.
const isCi = Boolean(process.env.CI) || process.env.VERCEL === '1';

if (!isCi && existsSync('.git')) {
  try {
    const { default: husky } = await import('husky');
    husky();
  } catch (error) {
    console.warn('Skipping Husky install:', error instanceof Error ? error.message : error);
  }
}
