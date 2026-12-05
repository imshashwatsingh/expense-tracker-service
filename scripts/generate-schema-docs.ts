import path from 'node:path';

import { readJournal, renderSchemaDoc, root, writeOrCheck } from './lib/schema-docs.js';

const main = async (): Promise<void> => {
  const journal = await readJournal();
  const ok = await writeOrCheck(
    path.join(root, 'docs', 'SCHEMA.md'),
    renderSchemaDoc(journal),
    process.argv.includes('--check'),
  );

  if (!ok) {
    process.exitCode = 1;
  }
};

main().catch((error: unknown) => {
  console.error('Failed to generate SCHEMA.md:', error);
  process.exitCode = 1;
});
