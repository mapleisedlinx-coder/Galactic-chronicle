import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const tests = readdirSync('src', { recursive: true })
  .filter(file => /\.test\.tsx?$/.test(file))
  .map(file => join('src', file))
  .sort();
if (!tests.length) throw new Error('No game tests found');

// Pass explicit paths so nested suites run on Linux, Windows and macOS.
const run = spawnSync(process.execPath, [
  '--import', 'tsx', '--test', '--test-concurrency=4', ...tests,
], { stdio: 'inherit' });
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
