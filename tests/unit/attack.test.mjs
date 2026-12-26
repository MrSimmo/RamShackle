// Defects the attack pass found in the rules, saves and quality control (RAM-001).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Governor } from '../../src/core/quality.js';
import { createMatch, launch, tick } from '../../src/sim/match.js';

const shelf = new Map(); globalThis.localStorage = { getItem: (k) => shelf.get(k) ?? null, setItem: (k, v) => shelf.set(k, String(v)) };
const { Store } = await import('../../src/core/store.js');
const lone = (rams = ['bram']) => createMatch({ id: 't', rams, par: 1, seed: 3, build(k) { k.ground(-34, 66); k.bell(40, 0); k.clover(50, 9); } }), won = (racket, clover = false) => ({ phase: 'won', racket, marks: { bells: true, par: true, clover } });

test('a last bell that rings after the level was called lost wins it', () => { const m = lone(); launch(m, -1, 0); for (let i = 0; i < 120 * 20 && m.phase !== 'lost'; i++) tick(m); assert.equal(m.phase, 'lost'); m.events.length = 0; m.bells[0].data.rung = true; tick(m); assert.equal(m.phase, 'won'); assert.equal(m.events.filter((e) => e.type === 'won').length, 1); for (let i = 0; i < 300; i++) tick(m); assert.equal(m.phase, 'won'); assert.equal(m.events.filter((e) => e.type === 'won').length, 1); });
test('clover collected just after the last bell counts', () => { const m = lone(); launch(m, -3, -1); m.bells[0].data.rung = true; tick(m); assert.equal(m.phase, 'won'); assert.equal(m.marks.clover, false); Object.assign(m.clover, { x: m.flock[0].x, y: m.flock[0].y }); tick(m); assert.equal(m.marks.clover, true); });
test('saving the same attempt again counts it once and keeps the best', () => { shelf.clear(); const s = new Store(), before = { ...s.level('larkrise-1') }; s.result('larkrise-1', won(4000), before); const r = s.result('larkrise-1', won(4500, true), before); assert.deepEqual(r, { best: true, marks: { won: true, par: true, clover: true, racket: 4500, tries: 1 } }); assert.equal(s.result('larkrise-1', { phase: 'lost', racket: 9 }).marks.racket, 4500); });
test('two open copies keep each other’s progress', () => { shelf.clear(); const a = new Store(), b = new Store(); a.result('larkrise-1', won(4000)); a.result('larkrise-2', won(5000)); b.set('music', false); b.result('larkrise-3', won(3000)); const c = new Store(); assert.deepEqual(['larkrise-1', 'larkrise-2', 'larkrise-3'].map((id) => c.level(id).won), [true, true, true]); assert.equal(c.data.music, false); });
test('erased progress is not brought back by another open copy', () => { shelf.clear(); const a = new Store(); a.result('larkrise-1', won(4000)); const b = new Store(); a.erase(); b.set('sound', false); assert.equal(new Store().level('larkrise-1').won, false); assert.equal(b.level('larkrise-1').won, false); });

const watch = (cost) => { const g = { dynamicScale: 1, tier: { order: 3 }, setDynamicScale(s) { this.dynamicScale = s; } }, drops = [], v = new Governor(g, (n) => { drops.push(n); g.tier = { order: g.tier.order - 1 }; g.dynamicScale = 1; }); for (let t = 0; t < 90;) { const dt = cost(g); v.frame(dt); t += dt; } return { g, drops, v }; };
test('a display held to 30 a second does not cost picture quality', () => { const { g, drops } = watch(() => 1 / 30); assert.deepEqual(drops, []); assert.equal(g.dynamicScale, 1); });
test('a card that is really too slow steps down until it keeps up', () => { const { g, drops } = watch((q) => Math.max(1 / 60, 0.075 * q.dynamicScale ** 2 * [0.12, 0.3, 0.6, 1][q.tier.order])); assert.ok(drops.length >= 1, 'drops a tier'); assert.ok(0.075 * g.dynamicScale ** 2 * [0.12, 0.3, 0.6, 1][g.tier.order] < 0.0195); });
