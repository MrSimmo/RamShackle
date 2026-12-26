import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMatch, launch, tap, tick, canTap, shotFrom, CROOK } from '../../src/sim/match.js';

const range = (rams, build = () => {}) => createMatch({ id: 't', rams, par: 1, seed: 3, build(k) { k.ground(-34, 66); k.bell(60, 0); build(k); } });
const go = (m, n) => { for (let i = 0; i < n; i++) tick(m); }, UP = [-2.4, -1.8], saw = (m, type) => m.events.find((e) => e.type === type);
const fly = (kind, n = 60, build) => { const m = range([kind, kind], build), b = launch(m, ...UP); go(m, n); return { m, b }; };

test('Bram charges: faster, and dead straight', () => { const { m, b } = fly('bram'), v = Math.hypot(b.vx, b.vy); assert.ok(tap(m, 0, 0)); assert.ok(Math.hypot(b.vx, b.vy) > v); const s = b.vy / b.vx; go(m, 30); assert.ok(Math.abs(b.vy / b.vx - s) < 1e-6); assert.ok(!canTap(m)); });
test('Echo becomes two, then four', () => { const { m } = fly('echo'); tap(m); assert.equal(m.flock.length, 2); go(m, 5); tap(m); assert.equal(m.flock.length, 4); go(m, 5); assert.equal(tap(m), false); });
test('Kid kicks towards the point tapped, twice', () => { const { m, b } = fly('kid'); tap(m, b.x, b.y - 5); assert.ok(b.vy < -20 && Math.abs(b.vx) < 1); go(m, 3); tap(m, b.x - 5, b.y); assert.ok(b.vx < -20); assert.equal(canTap(m), false); });
test('Nimbus strikes straight down, and iron carries it to a bell', () => {
  const m = range(['nimbus'], (k) => { k.beam(8, 24, 2, 'iron', 0.4); for (const x of [8.5, 23.5]) k.block(x, 0, 0.5, 2, 'iron'); k.bell(23, 2.4); }); launch(m, -2.6, -1.4); let i = 0; while (m.flock[0].x < 12 && i++ < 400) tick(m); tap(m);
  assert.ok(saw(m, 'bolt')); assert.ok(m.bells.some((b) => b.x < 30 && b.data.rung), 'the bell at the far end of the beam rings');
});
test('Ingot turns to iron and drops', () => { const { m, b } = fly('ingot'), was = b.m; tap(m); assert.ok(b.m > was * 4); assert.ok(b.vy < -20); });
test('Umbra pulls loose things in, then lets go', () => { const m = range(['umbra'], (k) => { for (let i = 0; i < 5; i++) k.block(13 + i, 0, 0.5, 0.5); }); launch(m, -3, -0.5); let i = 0; while (m.flock[0].x < 15 && i++ < 400) tick(m); const u = m.flock[0]; tap(m); const x = u.x; go(m, 60); assert.ok(Math.abs(u.x - x) < 0.05); const near = m.world.bodies.filter((b) => b.data.type === 'block' && b.y > 0.8).length; assert.ok(near >= 3, `${near} lifted`); go(m, 120); assert.ok(saw(m, 'burst')); });
test('a tap after the first knock does nothing, except for Kid', () => { for (const [kind, still] of [['bram', false], ['kid', true]]) { const m = range([kind], (k) => k.wall(8, 0, 1, 8, [1, 1], 'iron')); launch(m, -3, 0); go(m, 120); assert.ok(m.flock[0].data.touched >= 0); assert.equal(canTap(m), still, kind); } });
test('a pull is limited, and a tiny one is not a shot', () => { const s = shotFrom(-30, 0); assert.equal(s.power, 1); assert.ok(Math.abs(s.vx - CROOK.speed) < 1e-9); const m = range(['bram']); assert.equal(launch(m, -0.1, 0), null); assert.equal(m.queue.length, 1); assert.equal(launch(m, NaN, 0), null); assert.equal(m.queue.length, 1); });
test('running out of rams loses the level, and nothing can be launched after', () => { const m = range(['bram']); launch(m, -1, 0); go(m, 120 * 20); assert.equal(m.phase, 'lost'); assert.equal(launch(m, -3, 0), null); });
test('a bell that falls into the valley still counts', () => { const m = createMatch({ id: 't', rams: ['bram'], par: 1, build(k) { k.ground(-34, 5); k.ground(14, 17, 0); k.bell(16.3, 0); } }); launch(m, -3, -0.2); go(m, 700); assert.equal(m.phase, 'won'); });
