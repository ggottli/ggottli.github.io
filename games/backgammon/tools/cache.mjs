import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (path) => readFileSync(path, 'utf8');
const files = ['index.html', 'icon-512.png', ...read('index.html').matchAll(/(?:href|src)="([^"]+)"/g)].map(
  (m) => (typeof m === 'string' ? m : m[1]),
);
const hash = createHash('sha256');
for (const file of files) hash.update(readFileSync(file));
const version = 'backgammon-' + hash.digest('hex').slice(0, 16);
const source = read('sw.js');
const output = source
  .replace(/^const version = .*$/m, `const version = '${version}';`)
  .replace(/^const files = .*$/m, `const files = ${JSON.stringify(['./', ...files])};`);
if (process.argv.includes('--check')) {
  if (source !== output) throw Error('Regenerate with node tools/cache.mjs');
} else writeFileSync('sw.js', output);
