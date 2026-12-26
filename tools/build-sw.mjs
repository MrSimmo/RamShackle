// Writes the offline file list, and a version made from the files' contents, into sw.js.   node tools/build-sw.mjs [--check]
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SHIP = ['index.html', 'manifest.webmanifest', 'css', 'src', 'vendor', 'assets'];
const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (p) => (statSync(join(root, p)).isDirectory() ? readdirSync(join(root, p)).sort().flatMap((f) => walk(p + '/' + f)) : [p]);

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) main();

function main() {
  const files = SHIP.flatMap(walk).filter((f) => !/(^|\/)\.|LICENSE$|OFL\.txt$/.test(f)), hash = createHash('sha256');
  for (const f of files) hash.update(f).update(readFileSync(join(root, f)));
  const block = `/* precache:start */\nconst VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(files, null, 1)};\n/* precache:end */`;
  const path = join(root, 'sw.js'), old = readFileSync(path, 'utf8'), next = old.replace(/\/\* precache:start \*\/[\s\S]*?\/\* precache:end \*\//, () => block);
  if (process.argv.includes('--check')) { if (old !== next) { console.error('sw.js is out of date: run npm run sw'); process.exit(1); } console.log('sw.js is up to date'); } else { writeFileSync(path, next); console.log(files.length, 'files,', (files.reduce((a, f) => a + statSync(join(root, f)).size, 0) / 1e6).toFixed(1), 'MB'); }
}
