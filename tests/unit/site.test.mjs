// AC5, AC6: nothing in the shipped files points anywhere else, runs out, or assumes the root of a domain.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
const root = fileURLToPath(new URL('../..', import.meta.url)), walk = (d) => readdirSync(join(root, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(d + '/' + f.name) : [d + '/' + f.name])), read = (f) => readFileSync(join(root, f), 'utf8'), ours = [...walk('src'), ...walk('css'), 'index.html', 'manifest.webmanifest', 'sw.js'].filter((f) => !f.includes('.DS_Store'));
test('the offline file list matches the files', () => { execFileSync(process.execPath, [join(root, 'tools/build-sw.mjs'), '--check']); });
test('no file asks another site for anything', () => { for (const f of ours) assert.doesNotMatch(read(f).replace(/http:\/\/www\.w3\.org\/2000\/svg/g, ''), /https?:\/\//, f); });
test('nothing reads the date, so nothing can expire', () => { for (const f of ours) assert.doesNotMatch(read(f), /\bnew Date\b|Date\.now|toDateString/, f); });
test('every address is relative', () => { assert.doesNotMatch(read('index.html'), /(?:src|href)="\//); assert.doesNotMatch(read('manifest.webmanifest'), /"(?:src|start_url|scope|id)": "\//); for (const [, p] of read('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(existsSync(join(root, p)), p); for (const i of JSON.parse(read('manifest.webmanifest')).icons) assert.ok(existsSync(join(root, i.src)), i.src); });
test('no code is swallowed by a comment in the middle of a line', () => { for (const f of ours.filter((n) => n.endsWith('.js'))) read(f).split('\n').forEach((l, i) => { const at = l.search(/(?<![:'"`\\])\/\/ /); if (at > 0) assert.doesNotMatch(l.slice(at), /;\s*(const|let|this\.|return|m\.|for \()/, `${f}:${i + 1}`); }); });
