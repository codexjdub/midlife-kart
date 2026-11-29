import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const cacheBase = join(process.cwd(), 'node_modules', '.cache');
mkdirSync(cacheBase, { recursive: true });
const tempDir = mkdtempSync(join(cacheBase, 'midlife-kart-tests-'));
const outFile = join(tempDir, 'engine.test.mjs');

try {
  execFileSync(
    join(process.cwd(), 'node_modules', '.bin', 'esbuild'),
    [
      'tests/engine.test.ts',
      '--bundle',
      '--platform=node',
      '--format=esm',
      '--packages=external',
      `--outfile=${outFile}`,
    ],
    { stdio: 'inherit' },
  );

  execFileSync(process.execPath, ['--test', outFile], { stdio: 'inherit' });
} finally {
  rmSync(tempDir, { recursive: true, force: true });
}
