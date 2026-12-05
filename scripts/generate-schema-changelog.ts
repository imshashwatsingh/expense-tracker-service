import path from 'node:path';

import { readJournal, renderChangelog, root, writeOrCheck } from './lib/schema-docs.js';

const main = async (): Promise<void> => {
  const journal = await readJournal();
  const ok = await writeOrCheck(
    path.join(root, 'docs', 'SCHEMA_CHANGELOG.md'),
    await renderChangelog(journal),
    process.argv.includes('--check'),
  );

  if (!ok) {
    process.exitCode = 1;
  }
};

main().catch((error: unknown) => {
  console.error('Failed to generate SCHEMA_CHANGELOG.md:', error);
  process.exitCode = 1;
});
