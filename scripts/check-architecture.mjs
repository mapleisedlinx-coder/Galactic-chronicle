import { readdirSync } from 'node:fs';
import { build } from 'esbuild';

// Walk every runtime module, including compatibility entries and lazy screens.
// esbuild removes type-only imports before we check the dependency graph.
const files = readdirSync('src', { recursive: true })
  .map(name => 'src/' + name.replaceAll('\\', '/'))
  .filter(name => /\.[jt]sx?$/.test(name) && !/\.test\.[jt]sx?$/.test(name))
  .filter(name => !name.startsWith('src/testing/') && name !== 'src/engine/testCatalog.ts')
  .sort();

const { metafile } = await build({
  stdin: {
    contents: files.map(file => 'import "./' + file + '";').join('\n'),
    resolveDir: process.cwd(),
  },
  format: 'esm',
  platform: 'neutral',
  packages: 'external',
  external: ['*.css', '*.jpg', '*.jpeg', '*.webp', '*.png', '*.svg', '*.mp3', '*.ogg'],
  bundle: true,
  treeShaking: false,
  write: false,
  metafile: true,
});

function checkEngineDependency(file, edge) {
  if (edge.external) {
    if (/^(react|react-dom)(\/|$)/.test(edge.path)) throw new Error(file + ' imports ' + edge.path);
    return;
  }
  if (edge.path === 'src/engine/engine.ts' || edge.path === 'src/engine.js') {
    throw new Error(file + ' must import the implementation directly, outside the public game API.');
  }
  if (/^src\/(components|context|app|hooks)\//.test(edge.path) ||
      ['src/App.tsx', 'src/main.tsx', 'src/ui.js'].includes(edge.path)) {
    throw new Error(file + ' depends on a UI module ' + edge.path);
  }
}

const checked = new Set();
const path = [];
function check(file) {
  if (checked.has(file)) return;
  const start = path.indexOf(file);
  if (start >= 0) throw new Error('Import cycle — ' + [...path.slice(start), file].join(' → '));
  path.push(file);
  for (const edge of metafile.inputs[file].imports) {
    if (file.startsWith('src/engine/')) checkEngineDependency(file, edge);
    // Lazy imports create separate entry points, checked independently above.
    if (!edge.external && edge.kind !== 'dynamic-import' && /\.[jt]sx?$/.test(edge.path)) check(edge.path);
  }
  path.pop();
  checked.add(file);
}
for (const file of files) check(file);
console.log('Checked ' + checked.size + ' runtime modules for cycles and engine boundaries.');
