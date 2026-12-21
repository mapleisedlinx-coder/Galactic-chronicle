import { readdirSync } from 'node:fs';
import { build } from 'esbuild';

// Resolve the same TypeScript imports the bundler sees. Type-only dependencies
// disappear before the walk, including cross-references in the save model.
const root = 'src/engine/';
const files = readdirSync(root, { recursive: true })
  .map(name => name.replaceAll('\\', '/'))
  .filter(name => /\.tsx?$/.test(name) && !name.endsWith('.test.ts') && name !== 'testCatalog.ts')
  .sort();

const { metafile } = await build({
  stdin: {
    contents: files.map(file => 'import "./' + root + file + '";').join('\n'),
    resolveDir: process.cwd(),
  },
  format: 'esm',
  platform: 'neutral',
  packages: 'external',
  external: ['*.jpg', '*.jpeg', '*.webp', '*.png', '*.svg', '*.mp3', '*.ogg'],
  bundle: true,
  treeShaking: false,
  write: false,
  metafile: true,
});

const checked = new Set();
const path = [];
function check(file) {
  if (checked.has(file)) return;
  const start = path.indexOf(file);
  if (start >= 0) throw new Error('Engine import cycle — ' + [...path.slice(start), file].join(' → '));
  path.push(file);
  for (const edge of metafile.inputs[file].imports) {
    if (edge.external) {
      if (/^(react|react-dom)(\/|$)/.test(edge.path)) throw new Error(file + ' imports ' + edge.path);
      continue;
    }
    if (/^src\/(components|context|app|hooks)\//.test(edge.path) || edge.path === 'src/App.tsx') {
      throw new Error(file + ' depends on a UI module ' + edge.path);
    }
    if (edge.path === root + 'engine.ts') {
      throw new Error(file + ' must import the implementation directly, outside the public game API.');
    }
    if (edge.path.startsWith(root) && edge.kind !== 'dynamic-import') check(edge.path);
  }
  path.pop();
  checked.add(file);
}
for (const file of files) check(root + file);
console.log('Checked ' + checked.size + ' engine modules for circular imports and UI dependencies.');
