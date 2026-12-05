import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const START_MARKER = '<!-- changelog:start -->';
const END_MARKER = '<!-- changelog:end -->';
const root = process.cwd();
const readmePath = path.join(root, 'README.md');
const changelogPath = path.join(root, 'changelog', 'CHANGELOG.md');
const checkOnly = process.argv.includes('--check');

const main = async (): Promise<void> => {
  const [changelog, readme] = await Promise.all([
    readFile(changelogPath, 'utf8'),
    readFile(readmePath, 'utf8'),
  ]);

  const startIndex = readme.indexOf(START_MARKER);
  const endIndex = readme.indexOf(END_MARKER);

  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(`README.md is missing ${START_MARKER} / ${END_MARKER} markers`);
  }

  const body = changelog.replace(/^# Changelog\s*\n+/, '').trimEnd();
  const next = `${readme.slice(0, startIndex + START_MARKER.length)}\n\n<details>\n<summary>Full changelog</summary>\n\n${body}\n\n</details>\n\n${readme.slice(endIndex)}`;

  if (checkOnly) {
    if (next !== readme) {
      console.error(
        'README.md changelog is out of date. Run "npm run readme:sync" and commit the result.',
      );
      process.exitCode = 1;
    }
    return;
  }

  if (next !== readme) {
    await writeFile(readmePath, next, 'utf8');
    console.log('Synced changelog/CHANGELOG.md into README.md');
  } else {
    console.log('README.md changelog is already up to date');
  }
};

main().catch((error: unknown) => {
  console.error('Failed to sync the changelog into README.md:', error);
  process.exitCode = 1;
});
