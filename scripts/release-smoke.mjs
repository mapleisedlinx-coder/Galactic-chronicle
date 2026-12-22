// Automated release smoke gate for Galactic Chronicle.
// Verifies version alignment, zero raw <svg> inside minigames, catalogs, architecture,
// TypeScript types, and the full unit/regression test suite.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function fail(msg) {
  console.error('RELEASE SMOKE FAILED:', msg);
  process.exit(1);
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const notes = JSON.parse(readFileSync('src/data/release_notes.json', 'utf8'));
const updater = readFileSync('src/engine/appUpdater.ts', 'utf8');
const updaterMatch = updater.match(/APP_VERSION\s*=\s*'([^']+)'/);
if (!updaterMatch) fail('Could not read APP_VERSION from src/engine/appUpdater.ts');
if (pkg.version !== notes.version || pkg.version !== updaterMatch[1]) {
  fail(`Version mismatch: package.json=${pkg.version}, release_notes.json=${notes.version}, appUpdater.ts=${updaterMatch[1]}`);
}
console.log(`Release version aligned: v${pkg.version} (${notes.codename})`);

try {
  execFileSync('grep', ['-rn', '<svg', 'src/components/minigames/'], { stdio: 'pipe' });
  fail('Found raw <svg> element inside src/components/minigames/.');
} catch (err) {
  if (err && err.status === 1) {
    console.log('Zero raw <svg> elements in src/components/minigames/.');
  } else {
    throw err;
  }
}

console.log('Running lint (catalogs, visual assets, architecture, TypeScript)...');
execFileSync('npm', ['run', 'lint'], { stdio: 'inherit' });

console.log('Running game test suite...');
execFileSync('npm', ['test'], { stdio: 'inherit' });

console.log(`Release smoke passed for v${pkg.version}.`);
