// The rules of one level: launching, abilities, damage, bells, winning and losing.
// Plain data in, plain data out: the renderer reads `m` and `m.events`, and never writes (ADR-0002).
import { builder } from './builder.js';
import { BELLS, MATERIALS, RAMS } from './materials.js';
import { between, clamp, cos, hypot, sin } from './math.js';
import { addBody, active, castDown, createWorld, push, removeBody, setMass, step, STEP, toLocal, toWorld, wake } from './physics.js';
import { shatter, massOf } from './polygon.js';

export const CROOK = { x: 3, y: 3.4, pull: 3, speed: 28 };   // where the ram sits, how far it pulls, how fast it leaves
const MOVED_ON = 1.3, LONGEST = 5.5, LAST_WAIT = 7;          // seconds: after the first knock, in the air, after the last ram
const PIECES = 130;                                          // loose pieces kept before the oldest small ones go

export function createMatch(level) {
  const m = {
    id: level.id, world: createWorld(level.seed || 7), queue: [...level.rams], par: level.par, used: 0, phase: 'ready', time: 0, quiet: 0,
    grounds: [], bells: [], movers: [], clover: null, flock: [], pending: [], racket: 0, events: [], floor: level.floor ?? -7, edge: level.edge ?? 62, settled: false,
  };
  level.build(builder(m));
  // Let the tower take up its own weight, so nothing creaks when play starts.
  for (let i = 0; i < 360; i++) { step(m.world); if (!m.movers.length && !m.world.joints.some((j) => j.motor) && !active(m.world)) break; }
  m.world.time = 0; m.world.hits.length = 0; m.settled = true;
  return m;
}
const say = (m, type, o) => { if (m.events.length < 4000) m.events.push({ type, ...o }); };

// `dx, dy` is the pull away from the crook, in world units; it is limited to CROOK.pull.
export function shotFrom(dx, dy) {
  const d = hypot(dx, dy), k = d > CROOK.pull ? CROOK.pull / d : 1, px = dx * k, py = dy * k, power = Math.min(1, d / CROOK.pull);
  return { x: CROOK.x + px, y: Math.max(0.6, CROOK.y + py), vx: d ? -dx / d * CROOK.speed * power : 0, vy: d ? -dy / d * CROOK.speed * power : 0, power };
}
export function launch(m, dx, dy) {
  if (m.phase !== 'ready' || !m.queue.length) return null;
  const s = shotFrom(dx, dy); if (!(s.power >= 0.12)) return null; // written this way round so NaN is refused too
  const kind = m.queue.shift(); m.used++;
  const b = addRam(m, kind, s.x, s.y, s.vx, s.vy); m.phase = 'busy'; m.last = b.id;
  say(m, 'launch', { id: b.id, kind, x: s.x, y: s.y, power: s.power });
  return b;
}
function addRam(m, kind, x, y, vx, vy) {
  const R = RAMS[kind], b = addBody(m.world, { x, y, r: R.r, vx, vy, density: R.density, friction: 0.75, bounce: 0.28, spinDrag: 0.2, w: -vx * 0.12, team: 3 });
  b.data = { type: 'ram', kind, taps: R.taps, born: m.time, touched: -1, calm: 0, punch: 1, mode: null, until: 0, shot: m.used }; m.flock.push(b);
  return b;
}
// Can a tap still do something? The interface asks, too.
export const canTap = (m) => m.flock.some((b) => ready(m, b));
const ready = (m, b) => b.data.shot === m.used && b.data.taps > 0 && b.data.mode !== 'pull' && (b.data.touched < 0 || b.data.kind === 'kid');

export function tap(m, x, y) {
  let did = false;
  for (const b of m.flock.slice()) if (ready(m, b)) { b.data.taps--; ABILITY[b.data.kind](m, b, x, y); did = true; }
  return did;
}
const ABILITY = {
  // Head down, straight on, and hard on timber.
  bram(m, b) {
    const v = hypot(b.vx, b.vy) || 1, s = Math.max(30, v * 1.25); b.vx = b.vx / v * s; b.vy = b.vy / v * s; b.fall = 0; b.data.mode = 'charge'; b.data.until = m.time + 0.42; b.data.punch = 2.6;
    say(m, 'charge', { id: b.id, x: b.x, y: b.y });
  },
  echo(m, b) {
    const a = 0.1, c = cos(a), s = sin(a), { vx, vy } = b, taps = b.data.taps;
    const twin = addRam(m, 'echo', b.x, b.y - b.r * 0.6, (vx * c + vy * s) * 0.97, (vy * c - vx * s) * 0.97); twin.data.taps = taps;
    b.y += b.r * 0.6; b.vx = vx * c - vy * s; b.vy = vy * c + vx * s;
    say(m, 'double', { id: b.id, twin: twin.id, x: b.x, y: b.y });
  },
  // Kicks off thin air towards the point tapped.
  kid(m, b, x, y) {
    let dx = x - b.x, dy = y - b.y; const d = hypot(dx, dy); if (d < 0.05) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
    wake(m.world, b); b.vx = dx * 23; b.vy = dy * 23; b.w = -dx * 6; b.data.punch = 1.35; b.drag = 0; b.data.calm = 0;
    say(m, 'kick', { id: b.id, x: b.x, y: b.y, dx, dy });
  },
  nimbus(m, b) {
    const hit = castDown(m.world, b.x, b.y - b.r, b), y = hit ? hit.y : m.floor; b.vy = Math.max(b.vy, 0) + 5;
    say(m, 'bolt', { id: b.id, x: b.x, y: b.y, x2: b.x, y2: y }); if (!hit) return;
    blast(m, b.x, y, 2.3, 5, 9, b); current(m, hit.body);
    if (hit.body.data.type === 'block') hurt(m, hit.body, 34, b.x, y, 0, -1);
  },
  ingot(m, b) { setMass(b, 6.5); b.bounce = 0; b.vx *= 0.22; b.vy = -25; b.w = 0; b.data.mode = 'iron'; b.data.punch = 1.15; say(m, 'iron', { id: b.id, x: b.x, y: b.y }); },
  umbra(m, b) { b.vx = 0; b.vy = 0; b.w = 0; b.fall = 0; b.data.mode = 'pull'; b.data.until = m.time + 1.25; b.data.touched = m.time; say(m, 'pull', { id: b.id, x: b.x, y: b.y, r: PULL }); },
};
const PULL = 6.2;

// Lightning runs through iron and bells that touch, and along the ropes between them.
function current(m, from) {
  const metal = (b) => b.data && (b.data.type === 'bell' || (b.data.type === 'block' && MATERIALS[b.data.mat].metal)), seen = new Set(), todo = [];
  if (metal(from)) todo.push(from);
  while (todo.length) {
    const b = todo.pop(); if (seen.has(b)) continue; seen.add(b);
    if (b.data.type === 'bell') ring(m, b, 12);
    const go = (o) => { if (metal(o) && !seen.has(o)) { say(m, 'arc', { x: b.x, y: b.y, x2: o.x, y2: o.y }); todo.push(o); } };
    for (const c of m.world.contacts.values()) if (c.touching) { if (c.a === b) go(c.b); else if (c.b === b) go(c.a); }
    for (const j of m.world.joints) { if (j.a === b) go(j.b); else if (j.b === b) go(j.a); }
  }
}
function blast(m, x, y, radius, shove, harm, skip) {
  for (const b of m.world.bodies.slice()) {
    if (b.kind !== 'dynamic' || b === skip || b.dead) continue;
    const dx = b.x - x, dy = b.y - y, d = hypot(dx, dy), near = 1 - Math.max(0, d - b.reach * 0.5) / radius; if (near <= 0) continue;
    const nx = d > 0.01 ? dx / d : 0, ny = d > 0.01 ? dy / d : 1, size = Math.sqrt(b.area);
    push(m.world, b, nx * shove * near * size, (ny + 0.35) * shove * near * size, b.x - ny * size * 0.15, b.y + nx * size * 0.15);
    if (b.data.type === 'block') hurt(m, b, harm * near, x, y, nx, ny); else if (b.data.type === 'bell') ring(m, b, harm * near);
  }
}

function ring(m, b, impulse) {
  const d = b.data, B = BELLS[d.size]; if (impulse < B.ring * (d.rung ? 0.6 : 1) || m.time - d.last < 0.09) return;
  const first = !d.rung; d.last = m.time;
  if (first) { d.rung = true; m.racket += B.points; }
  say(m, 'ring', { id: b.id, x: b.x, y: b.y, note: d.note, size: d.size, first, force: clamp(impulse / (B.ring * 5), 0.15, 1), left: m.bells.filter((o) => !o.data.rung).length });
}

function hurt(m, b, amount, x, y, nx, ny) {
  const d = b.data; if (b.dead || d.hp === Infinity || amount <= 0) return;
  const was = d.hp / d.max; d.hp -= amount;
  if (d.hp > 0) { if (was > 0.6 && d.hp / d.max <= 0.6) say(m, 'crack', { id: b.id, mat: d.mat, x: b.x, y: b.y }); return; }
  if (d.mat === 'charge') { if (!d.lit) { d.lit = true; m.pending.push({ at: m.time + 0.06, id: b.id }); } return; }
  smash(m, b, x, y, nx, ny);
}
function smash(m, b, x, y) {
  const w = m.world, d = b.data, M = MATERIALS[d.mat], parts = [], outline = b.poly || disc(b.r);
  m.racket += Math.round(M.points * Math.max(0.2, b.area) / (d.gen + 1)); 
  if (d.gen < 2 && b.area > 0.05) {
    const [lx, ly] = toLocal(b, x, y);
    for (const p of shatter(outline, lx, ly, M.style, w)) {
      const c = massOf(p), size = c.area; if (size < 0.035) continue;
      const [wx, wy] = toWorld(b, c.x, c.y), rx = wx - b.x, ry = wy - b.y, out = hypot(wx - x, wy - y) || 1, kick = between(w, 0.6, 2.2);
      const local = p.map((v, i) => v - (i % 2 ? c.y : c.x)), n = addBody(w, { x: wx, y: wy, poly: local, angle: b.angle, density: M.density, friction: M.friction, bounce: M.bounce > 0.5 ? 0.2 : M.bounce, vx: b.vx - b.w * ry + (wx - x) / out * kick, vy: b.vy + b.w * rx + (wy - y) / out * kick, w: b.w + between(w, -2, 2) });
      // Broken pieces keep the exact turn of the block they came from.
      n.c = b.c; n.s = b.s; const hp = M.hp * Math.sqrt(size) * 1.5; n.data = { type: 'block', mat: d.mat, hp, max: hp, gen: d.gen + 1, age: 0, paint: d.paint, from: b.id, ox: (d.ox || 0) + c.x, oy: (d.oy || 0) + c.y }; // where the piece sat in the whole block, so its grain lines up
      parts.push(n.id);
    }
  }
  say(m, 'break', { id: b.id, mat: d.mat, x: b.x, y: b.y, hx: x, hy: y, area: b.area, vx: b.vx, vy: b.vy, parts, gen: d.gen });
  removeBody(w, b);
}
const disc = (r) => { const p = []; for (let i = 0; i < 10; i++) p.push(cos(i * 0.6283185307179586) * r, sin(i * 0.6283185307179586) * r); return p; };

export function tick(m) {
  const w = m.world; m.time += STEP;
  for (const g of m.movers) { const d = g.data, a = m.time * 6.283185307179586 / d.period, mid = (d.x0 + d.x1) / 2, half = (d.x0 - d.x1) / 2, next = mid + half * cos(a); g.vx = (next - g.x) / STEP; }
  for (const b of m.flock) {
    const d = b.data;
    if (d.mode === 'charge' && m.time > d.until) { b.fall = 1; d.mode = null; d.punch = 1; }
    if (d.mode === 'pull') {
      b.vx = 0; b.vy = 0; const end = m.time > d.until;
      for (const o of w.bodies) {
        if (o.kind !== 'dynamic' || o === b) continue;
        const dx = b.x - o.x, dy = b.y - o.y, r = hypot(dx, dy); if (r > PULL || r < 0.01) continue;
        const k = 1 - r / PULL; wake(w, o);
        if (end) { o.vx -= dx / r * 13 * k; o.vy -= dy / r * 13 * k - 2; } else { const f = (30 + 62 * k) * STEP; o.vx += dx / r * f - dy / r * f * 0.22; o.vy += dy / r * f + dx / r * f * 0.22; o.vx *= 0.996; o.vy *= 0.996; }
      }
      if (end) { b.fall = 1; d.mode = null; say(m, 'burst', { id: b.id, x: b.x, y: b.y }); }
    }
  }
  step(w);
  for (const h of w.hits) if (!h.ghost) strike(m, h);
  for (const j of w.joints) if (j.broken) { say(m, 'snap', { x: j.b.x, y: j.b.y }); } if (w.joints.some((j) => j.broken)) w.joints = w.joints.filter((j) => !j.broken);
  while (m.pending.length && m.pending[0].at <= m.time) {
    const b = w.bodies.find((o) => o.id === m.pending[0].id); m.pending.shift(); if (!b) continue;
    const R = MATERIALS.charge.blast, { x, y } = b; m.racket += MATERIALS.charge.points; say(m, 'blast', { id: b.id, x, y, r: R }); removeBody(w, b); blast(m, x, y, R, 13, 30, null);
  }
  tidy(m); referee(m);
}

function strike(m, h) {
  const { a, b } = h, A = a.data, B = b.data; if (!A || !B) return;
  if (A.type === 'ram') knock(m, a, h); if (B.type === 'ram') knock(m, b, h);
  const force = h.impulse * Math.max(A.punch || 1, B.punch || 1);
  if (force > 1.4) say(m, 'hit', { a: a.id, b: b.id, x: h.x, y: h.y, nx: h.nx, ny: h.ny, force, ma: A.mat || A.type, mb: B.mat || B.type });
  if (A.type === 'bell') ring(m, a, h.impulse); if (B.type === 'bell') ring(m, b, h.impulse);
  for (const o of [a, b]) if (o.data.type === 'block' && !o.dead) {
    const M = MATERIALS[o.data.mat]; if (force > M.min) hurt(m, o, force - M.min, h.x, h.y, h.nx, h.ny);
  }
}
function knock(m, b, h) {
  const d = b.data;
  if (d.touched < 0) { d.touched = m.time; b.drag = 0.25; b.spinDrag = 2.4; say(m, 'knock', { id: b.id, x: h.x, y: h.y, force: h.impulse }); }
  if (d.mode === 'charge') { b.fall = 1; d.mode = null; d.until = 0; d.soften = m.time + 0.12; }
  if (d.soften && m.time > d.soften) { d.punch = 1; d.soften = 0; }
}

function tidy(m) {
  const w = m.world, loose = [];
  for (const b of w.bodies.slice()) {
    if (b.kind !== 'dynamic') continue;
    if (b.y < m.floor || b.x > m.edge || b.x < -26) {
      // A bell that falls into the valley still tolls on the way down.
      if (b.data.type === 'bell' && !b.data.rung) ring(m, b, 99);
      say(m, 'gone', { id: b.id, x: b.x, y: b.y, what: b.data.type }); if (b.data.type === "ram") drop(m, b); else removeBody(w, b);
      continue;
    }
    if (b.data.gen) { b.data.age += STEP; if (b.area < 0.3) loose.push(b); }
  }
  for (const b of loose) if (b.data.age > 3.5 && b.area < 0.12) crumble(m, b);
  let extra = loose.filter((b) => !b.dead).length - PIECES; for (const b of loose) if (extra > 0 && !b.dead) { crumble(m, b); extra--; }
}
function crumble(m, b) { say(m, 'crumble', { id: b.id, mat: b.data.mat, x: b.x, y: b.y }); removeBody(m.world, b); }
function drop(m, b) { m.flock.splice(m.flock.indexOf(b), 1); removeBody(m.world, b); }

function referee(m) {
  const c = m.clover;
  for (const b of m.flock.slice()) {
    const d = b.data;
    if (c && !c.taken && hypot(b.x - c.x, b.y - c.y) < b.r + 0.6) { c.taken = true; m.racket += 500; if (m.marks) m.marks.clover = true; say(m, 'clover', { x: c.x, y: c.y }); }
    d.calm = hypot(b.vx, b.vy) < 0.5 && d.touched >= 0 && d.mode !== 'pull' ? d.calm + STEP : 0;
    if (d.calm > 1.1 || m.time - d.born > 12) { say(m, 'leave', { id: b.id, kind: d.kind, x: b.x, y: b.y, angle: b.angle }); drop(m, b); }
  }
  // Rubble can still ring the last bell after the level was called lost. That is a win, only a late one.
  if (m.phase !== 'won' && m.bells.every((b) => b.data.rung)) {
    m.phase = 'won'; m.spare = m.queue.length; m.racket += m.spare * 2000;
    m.marks = { bells: true, par: m.used <= m.par, clover: !!(c && c.taken) }; say(m, 'won', { racket: m.racket }); return;
  }
  if (m.phase !== 'busy') return;
  const out = m.flock.filter((b) => b.data.shot === m.used), first = Math.min(Infinity, ...out.map((b) => (b.data.touched < 0 ? Infinity : b.data.touched)));
  const spent = !out.length || (m.time - first > MOVED_ON && !out.some((b) => b.data.mode === 'pull')) || out.every((b) => m.time - b.data.born > LONGEST);
  if (!spent) return;
  if (m.queue.length) { m.phase = 'ready'; m.quiet = 0; say(m, 'ready', { kind: m.queue[0] }); return; }
  m.quiet += STEP; if (m.quiet > LAST_WAIT || (m.quiet > 0.8 && !m.world.bodies.some((b) => b.kind === 'dynamic' && b.awake && b.data.type !== 'ram' && !b.data.sail && hypot(b.vx, b.vy) > 0.25) && !m.flock.length)) { m.phase = 'lost'; say(m, 'lost', {}); }
}
