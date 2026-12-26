import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEVELS, PLACES } from '../../src/levels/levels.js';
import { createMatch, tick } from '../../src/sim/match.js';
import { play } from '../../tools/solve.mjs';

const known = JSON.parse(readFileSync(new URL('./solutions.json', import.meta.url)));
test('there are 36 levels, nine to a place, with their own names', () => { assert.equal(LEVELS.length, 36); for (const p of PLACES) assert.equal(LEVELS.filter((l) => l.place === p.id).length, 9); assert.equal(new Set(LEVELS.map((l) => l.name)).size, 36); });
for (const l of LEVELS) test(`${l.id} ${l.name}: stands still, can be won within par, clover can be reached`, () => {
  const still = createMatch(l); for (let i = 0; i < 1200; i++) tick(still);
  assert.deepEqual(still.events.filter((e) => ['ring', 'break', 'crack', 'gone', 'snap', 'blast'].includes(e.type)), []);
  const s = known[l.id]; assert.ok(s?.shots, 'no recorded solution: run npm run solve'); assert.ok(s.shots.length <= l.par, `needs ${s.shots.length}, par ${l.par}`);
  const run = () => { const m = createMatch(l); for (const shot of s.shots) play(m, shot); return m; }, a = run(), b = run();
  assert.equal(a.phase, 'won'); assert.equal(a.marks.par, true); assert.deepEqual([a.racket, a.time, a.world.bodies.map((o) => o.x)], [b.racket, b.time, b.world.bodies.map((o) => o.x)]);
  const c = createMatch(l); for (const shot of s.clover) play(c, shot); assert.equal(c.clover.taken, true);
});
