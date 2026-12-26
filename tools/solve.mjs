// Plays every level by trial and error and records the best way found to win it, and to collect its clover.
//   node tools/solve.mjs [id …]     Environment: TRIES (per ram), SEED
// Writes tests/unit/solutions.json. `luck` is the share of random first shots that win outright: a guide to difficulty.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { LEVELS, byId } from '../src/levels/levels.js';
import { createMatch, launch, tap, tick, canTap } from '../src/sim/match.js';

const FILE = fileURLToPath(new URL('../tests/unit/solutions.json', import.meta.url)), TRIES = +(process.env.TRIES || 420);

// One shot: a pull, then taps at given ticks after launch. Runs until the next ram is ready or the level ends.
export function play(m, shot, limit = 3000) {
  if (!launch(m, shot.dx, shot.dy)) return m;
  let k = 0; for (let i = 0; i < limit && m.phase === 'busy'; i++) { while (k < shot.taps.length && shot.taps[k].at === i) { tap(m, shot.taps[k].x, shot.taps[k].y); k++; } tick(m); }
  return m;
}
if (!isMainThread) { const { id, seed } = workerData; parentPort.postMessage(solve(byId(id), seed)); }

function solve(level, seed) {
  let s = seed; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const start = createMatch(level), round = (v) => Math.round(v * 1000) / 1000; let clover = null, luck = 0, spin = 0;
  const near = (m) => { const left = m.bells.filter((b) => !b.data.rung); return left.length ? left[Math.floor(rnd() * left.length)] : m.bells[0]; };
  const guess = (m, base) => {
    const kind = m.queue[0]; let a, p;
    if (base && rnd() < 0.5) { a = Math.atan2(-base.dy, -base.dx) + (rnd() - 0.5) * 0.12; p = Math.min(3, Math.hypot(base.dx, base.dy) * (1 + (rnd() - 0.5) * 0.08)); } else { a = -0.25 + rnd() * 1.6; p = rnd() < 0.45 ? 3 : 3 * (0.55 + 0.45 * rnd()); }
    const shot = { dx: round(-Math.cos(a) * p), dy: round(-Math.sin(a) * p), taps: [] }, n = kind === 'echo' || kind === 'kid' ? Math.floor(rnd() * 3) : rnd() < 0.8 ? 1 : 0; let at = 0;
    for (let i = 0; i < n; i++) { at += 12 + Math.floor(rnd() * rnd() * 330); const b = near(m); shot.taps.push({ at, x: round(b.x + (rnd() - 0.5) * 0.8), y: round(b.y + (rnd() - 0.5) * 0.8) }); }
    return shot;
  };
  const worth = (m) => { let v = m.bells.filter((b) => b.data.rung).length * 100 + (m.phase === 'won' ? 1e4 : 0); for (const b of m.bells) if (!b.data.rung) { let cover = 0; for (const o of m.world.bodies) if (o.data.type === 'block' && o.data.gen === 0 && Math.abs(o.x - b.x) < 3) cover++; v -= cover * 3; } return v; };
  let beam = [{ m: start, shots: [], v: 0 }]; const wins = [];
  for (let depth = 0; depth < level.rams.length && !wins.length; depth++) {
    const next = [];
    for (const node of beam) {
      let best = null; const tries = Math.round(TRIES / (depth ? 2.2 : 1));
      for (let i = 0; i < tries; i++) {
        const shot = guess(node.m, best?.shot), m = play(structuredClone(node.m), shot), v = worth(m), got = m.clover?.taken && !node.m.clover?.taken; spin++;
        if (got && !clover && !depth) clover = [shot];
        if (m.phase === 'won') { if (!depth) luck++; if (wins.length < 40) wins.push({ shots: [...node.shots, shot], racket: m.racket }); if (depth) break; } else next.push({ m, shots: [...node.shots, shot], v });
        if (!best || v > best.v) best = { v, shot };
      }
      if (wins.length && depth) break;
    }
    next.sort((a, b) => b.v - a.v); beam = next.slice(0, 7);
  }
  for (let i = 0; i < 2500 && !clover; i++) { const shot = guess(start), m = play(structuredClone(start), shot); if (m.clover?.taken) clover = [shot]; }
  const best = wins.sort((a, b) => b.racket - a.racket)[0];
  return { id: level.id, shots: best?.shots ?? null, clover, luck: +(luck / TRIES).toFixed(3), sims: spin };
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv.slice(2), jobs = LEVELS.filter((l) => !only.length || only.some((o) => l.id === o || l.place === o)).map((l) => l.id), all = existsSync(FILE) ? JSON.parse(readFileSync(FILE)) : {}, lines = {}; let bad = 0;
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(2, availableParallelism() - 3)) }, async () => {
    for (let id; (id = jobs.shift());) {
      const t = performance.now(), r = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { id, seed: +(process.env.SEED || 11) } }); w.once('message', ok); w.once('error', no); }), l = byId(id);
      all[id] = { shots: r.shots, clover: r.clover }; const over = !r.shots || r.shots.length > l.par || !r.clover; bad += over;
      lines[id] = `${id.padEnd(12)} rams ${l.rams.length} par ${l.par} needs ${r.shots ? r.shots.length : '—'} luck ${(r.luck * 100).toFixed(1).padStart(5)}% clover ${r.clover ? 'yes' : 'NO '} ${((performance.now() - t) / 1000).toFixed(0)}s ${over ? '<<<' : ''}`;
    }
  }));
  for (const l of LEVELS) if (lines[l.id]) console.log(lines[l.id]);
  writeFileSync(FILE, JSON.stringify(Object.fromEntries(LEVELS.filter((l) => all[l.id]).map((l) => [l.id, all[l.id]])), null, 1).replace(/\n\s{4,}/g, ' ') + '\n'); process.exitCode = bad ? 1 : 0;
}
