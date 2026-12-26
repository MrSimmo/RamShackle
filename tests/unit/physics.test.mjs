import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { sin, cos } from '../../src/sim/math.js';
import { area, box, massOf, shatter } from '../../src/sim/polygon.js';
import { active, addBody, addBox, addPin, addRope, createWorld, step } from '../../src/sim/physics.js';

const floor = (w) => addBox(w, { x: 0, y: -5, w2: 90, h2: 5, kind: 'static' }), run = (w, s) => { for (let i = 0; i < s * 120; i++) step(w); };

test('a stack of twelve blocks stands and falls asleep', () => {
  const w = createWorld(); floor(w); const b = Array.from({ length: 12 }, (_, i) => addBox(w, { x: 0, y: 0.5 + i, w2: 0.5, h2: 0.5 })); run(w, 4);
  assert.equal(active(w), false); for (const [i, o] of b.entries()) assert.ok(Math.abs(o.x) < 0.02 && Math.abs(o.y - 0.5 - i) < 0.2, `block ${i} at ${o.x}, ${o.y}`);
});
test('a fast ram does not pass through a thin wall', () => {
  const w = createWorld(); floor(w); addBox(w, { x: 10, y: 5, w2: 0.05, h2: 5, kind: 'static' }); const r = addBody(w, { x: 0, y: 5, r: 0.4, vx: 60, fall: 0 }); let far = 0;
  for (let i = 0; i < 240; i++) { step(w); far = Math.max(far, r.x); } assert.ok(far < 9.7, `reached ${far}`);
});
test('a rope keeps its length and a pin keeps its place', () => {
  const w = createWorld(), top = addBox(w, { x: 0, y: 8, w2: 1, h2: 0.2, kind: 'static' }), a = addBody(w, { x: 2, y: 8, r: 0.4 }), b = addBox(w, { x: 11, y: 8, w2: 1, h2: 0.1 }), post = addBox(w, { x: 10, y: 8, w2: 0.1, h2: 0.1, kind: 'static', team: 2 }); b.team = 2;
  addRope(w, top, a, 0, 8, 2, 8); addPin(w, post, b, 10, 8);
  for (let i = 0; i < 600; i++) { step(w); assert.ok(Math.hypot(a.x, a.y - 8) < 2.03); assert.ok(Math.abs(Math.hypot(b.x - 10, b.y - 8) - 1) < 0.03); }
});
test('breaking a shape keeps its area', () => {
  for (const style of ['splinter', 'chunks', 'shards']) for (let seed = 0; seed < 60; seed++) { const p = box(1.5, 0.2), parts = shatter(p, -0.6, 0.1, style, { seed }), sum = parts.reduce((n, q) => n + area(q), 0); assert.ok(parts.length >= 2, style); assert.ok(Math.abs(sum - area(p)) < 0.02, `${style} ${seed}: ${sum}`); for (const q of parts) assert.ok(massOf(q).inertia > 0); }
});
test('our own sine agrees with the real one', () => { for (let a = -20; a < 20; a += 0.0137) { assert.ok(Math.abs(sin(a) - Math.sin(a)) < 1e-9); assert.ok(Math.abs(cos(a) - Math.cos(a)) < 1e-9); } });
test('the simulation uses nothing that differs between machines or runs', () => {
  const dir = new URL('../../src/sim/', import.meta.url), allowed = /^(sqrt|floor|min|max|abs|round|imul)$/;
  for (const f of readdirSync(dir)) { const s = readFileSync(new URL(f, dir), 'utf8').replace(/\/\/.*$/gm, ''); for (const [, name] of s.matchAll(/Math\.(\w+)/g)) assert.match(name, allowed, `${f} uses Math.${name}`); assert.doesNotMatch(s, /Date\b|performance\.|window\.|document\.|from 'three/, f); }
});
