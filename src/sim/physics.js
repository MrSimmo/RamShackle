// 2D rigid bodies: convex polygons and circles, pins, ropes, sleeping. ADR-0002.
// The world is plain data (no classes), so structuredClone copies it whole; the level solver depends on that.
// Contacts are soft constraints solved in small substeps, after Box2D 3's "soft step" (Erin Catto, 2023).
import { box, massOf } from './polygon.js';
import { PI, cos, hypot, sin } from './math.js';

export const STEP = 1 / 120;
const SUBSTEPS = 4, H = STEP / SUBSTEPS, SLOP = 0.005, NEAR = 0.02, SLEEP_AFTER = 0.5;
const PUSH_OUT = 3;            // overlap is resolved no faster than this, so deep overlaps do not explode
const RESTITUTION_FROM = 1;    // slower hits do not bounce, or resting bodies would jitter

const soft = (hertz, damping) => { const o = 2 * PI * hertz, a1 = 2 * damping + H * o, a2 = H * o * a1, a3 = 1 / (1 + a2); return { rate: o / a1, mass: a2 * a3, impulse: a3 }; };
const CONTACT = soft(30, 10), FIRM = soft(60, 10), PIN = soft(60, 5);

export function createWorld(seed = 1, gravity = 16) {
  return { seed, gravity, time: 0, steps: 0, nextId: 1, bodies: [], order: [], contacts: new Map(), joints: [], islands: new Map(), nextIsland: 1, hits: [] };
}

// `poly` is recentred on its centre of mass; x, y place that original origin.
export function addBody(w, o) {
  const b = {
    id: w.nextId++, kind: o.kind || 'dynamic', x: o.x, y: o.y, c: 1, s: 0, angle: o.angle || 0, vx: o.vx || 0, vy: o.vy || 0, w: o.w || 0,
    r: o.r || 0, poly: null, normals: null, reach: 0, area: 0, m: 0, im: 0, ii: 0, dx: 0, dy: 0, dc: 1, ds: 0,
    friction: o.friction ?? 0.6, bounce: o.bounce ?? 0, drag: o.drag ?? 0, spinDrag: o.spinDrag ?? 0.05, fall: o.fall ?? 1, density: o.density ?? 1,
    awake: o.awake ?? true, still: 0, island: 0, ghost: o.ghost ?? false, team: o.team ?? 0,
    minX: 0, minY: 0, maxX: 0, maxY: 0, seen: 0, mark: 0, dead: false, data: o.data ?? null,
  };
  b.c = cos(b.angle); b.s = sin(b.angle);
  if (o.poly) {
    const mass = massOf(o.poly), p = o.poly.map((v, i) => v - (i % 2 ? mass.y : mass.x)), n = [];
    b.x += b.c * mass.x - b.s * mass.y; b.y += b.s * mass.x + b.c * mass.y;
    for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ex = p[j] - p[i], ey = p[j + 1] - p[i + 1], l = hypot(ex, ey); n.push(ey / l, -ex / l); b.reach = Math.max(b.reach, hypot(p[i], p[i + 1])); }
    b.poly = p; b.normals = n; b.area = mass.area; b.unitInertia = mass.inertia;
  } else { b.reach = b.r; b.area = PI * b.r * b.r; b.unitInertia = b.area * b.r * b.r / 2; }
  setMass(b, b.density); bounds(b); w.bodies.push(b); w.order.push(b);
  return b;
}
export function setMass(b, density) {
  b.density = density;
  if (b.kind !== 'dynamic') { b.m = 0; b.im = 0; b.ii = 0; return; }
  b.m = b.area * density; b.im = 1 / b.m; b.ii = 1 / (b.unitInertia * density);
}
export const addBox = (w, o) => addBody(w, { ...o, poly: box(o.w2, o.h2), w: o.spin });

export function removeBody(w, b) {
  if (b.dead) return;
  wake(w, b); b.dead = true;
  for (const [k, c] of w.contacts) if (c.a === b || c.b === b) { wake(w, c.a === b ? c.b : c.a); w.contacts.delete(k); }
  w.joints = w.joints.filter((j) => { if (j.a !== b && j.b !== b) return true; wake(w, j.a === b ? j.b : j.a); return false; });
  w.bodies.splice(w.bodies.indexOf(b), 1); w.order.splice(w.order.indexOf(b), 1);
}

// Joints meet at world point x, y. A pin holds it; a rope lets the two points drift up to `length` apart.
export function addPin(w, a, b, x, y, o = {}) { const j = joint('pin', a, b, x, y, x, y); j.motor = o.motor ?? null; j.torque = o.torque ?? 0; j.strength = o.strength ?? Infinity; j.drag = o.drag ?? 0; w.joints.push(j); return j; }
export function addRope(w, a, b, ax, ay, bx, by, o = {}) { const j = joint('rope', a, b, ax, ay, bx, by); j.length = o.length ?? hypot(bx - ax, by - ay); j.strength = o.strength ?? Infinity; w.joints.push(j); return j; }
function joint(type, a, b, ax, ay, bx, by) {
  const la = toLocal(a, ax, ay), lb = toLocal(b, bx, by);
  return { type, a, b, ax: la[0], ay: la[1], bx: lb[0], by: lb[1], ix: 0, iy: 0, im: 0, rax: 0, ray: 0, rbx: 0, rby: 0, gx: 0, gy: 0, length: 0, motor: null, torque: 0, strength: Infinity, drag: 0, load: 0, broken: false };
}
export const toLocal = (b, x, y) => { const dx = x - b.x, dy = y - b.y; return [b.c * dx + b.s * dy, -b.s * dx + b.c * dy]; };
export const toWorld = (b, x, y) => [b.x + b.c * x - b.s * y, b.y + b.s * x + b.c * y];

export function wake(w, b) {
  if (b.kind !== 'dynamic') return;
  if (b.awake) { b.still = 0; return; }
  const all = w.islands.get(b.island) || [b]; w.islands.delete(b.island);
  for (const o of all) { o.awake = true; o.still = 0; o.island = 0; }
}
export function push(w, b, ix, iy, px = b.x, py = b.y) {
  if (!b.im) return;
  wake(w, b); b.vx += ix * b.im; b.vy += iy * b.im; b.w += ((px - b.x) * iy - (py - b.y) * ix) * b.ii;
}
export const active = (w) => w.bodies.some((b) => b.kind === 'dynamic' && b.awake);

function bounds(b) {
  if (!b.poly) { b.minX = b.x - b.r; b.maxX = b.x + b.r; b.minY = b.y - b.r; b.maxY = b.y + b.r; return; }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0, p = b.poly; i < p.length; i += 2) { const x = b.c * p[i] - b.s * p[i + 1], y = b.s * p[i] + b.c * p[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  b.minX = b.x + x0; b.maxX = b.x + x1; b.minY = b.y + y0; b.maxY = b.y + y1;
}

// ---- contact points -------------------------------------------------------------------------------------
// Each returns the number of points written to P, with the normal (from a to b) in N.
const N = [0, 0], P = [{ x: 0, y: 0, gap: 0, id: 0 }, { x: 0, y: 0, gap: 0, id: 0 }], WA = new Float64Array(64), WB = new Float64Array(64), NA = new Float64Array(64), NB = new Float64Array(64);

function place(b, W, M) {
  const p = b.poly, n = b.normals, c = b.c, s = b.s;
  for (let i = 0; i < p.length; i += 2) { W[i] = b.x + c * p[i] - s * p[i + 1]; W[i + 1] = b.y + s * p[i] + c * p[i + 1]; M[i] = c * n[i] - s * n[i + 1]; M[i + 1] = s * n[i] + c * n[i + 1]; }
  return p.length;
}
function circles(a, b, margin) {
  const dx = b.x - a.x, dy = b.y - a.y, d = hypot(dx, dy), gap = d - a.r - b.r;
  if (gap > margin) return 0;
  if (d > 1e-9) { N[0] = dx / d; N[1] = dy / d; } else { N[0] = 0; N[1] = 1; }
  P[0].x = a.x + N[0] * (a.r + gap / 2); P[0].y = a.y + N[1] * (a.r + gap / 2); P[0].gap = gap; P[0].id = 0;
  return 1;
}
function polyCircle(a, b, margin) {
  const n = place(a, WA, NA); let best = -Infinity, k = 0;
  for (let i = 0; i < n; i += 2) { const d = (b.x - WA[i]) * NA[i] + (b.y - WA[i + 1]) * NA[i + 1]; if (d > best) { best = d; k = i; } }
  if (best - b.r > margin) return 0;
  const j = (k + 2) % n, ex = WA[j] - WA[k], ey = WA[j + 1] - WA[k + 1], t = ((b.x - WA[k]) * ex + (b.y - WA[k + 1]) * ey) / (ex * ex + ey * ey);
  let gap;
  if (best > 1e-9 && (t <= 0 || t >= 1)) {
    const v = t <= 0 ? k : j, dx = b.x - WA[v], dy = b.y - WA[v + 1], d = hypot(dx, dy);
    gap = d - b.r; if (gap > margin) return 0;
    N[0] = dx / d; N[1] = dy / d;
  } else { gap = best - b.r; N[0] = NA[k]; N[1] = NA[k + 1]; }
  P[0].x = b.x - N[0] * (b.r + gap / 2); P[0].y = b.y - N[1] * (b.r + gap / 2); P[0].gap = gap; P[0].id = 0;
  return 1;
}
let edge = 0;
function separation(V, M, n, U, m) {
  let best = -Infinity;
  for (let i = 0; i < n; i += 2) {
    let low = Infinity; const nx = M[i], ny = M[i + 1], o = nx * V[i] + ny * V[i + 1];
    for (let j = 0; j < m; j += 2) { const d = nx * U[j] + ny * U[j + 1] - o; if (d < low) low = d; }
    if (low > best) { best = low; edge = i; }
  }
  return best;
}
function polys(a, b, margin) {
  const na = place(a, WA, NA), nb = place(b, WB, NB), sa = separation(WA, NA, na, WB, nb), ea = edge; if (sa > margin) return 0;
  const sb = separation(WB, NB, nb, WA, na), eb = edge; if (sb > margin) return 0;
  // Prefer a's edge unless b's is clearly better, so the choice does not flicker between steps.
  const flip = sb > sa + SLOP * 0.1, V = flip ? WB : WA, M = flip ? NB : NA, n = flip ? nb : na, U = flip ? WA : WB, L = flip ? NA : NB, m = flip ? na : nb, r = flip ? eb : ea;
  const nx = M[r], ny = M[r + 1], r2 = (r + 2) % n;
  let i1 = 0, low = Infinity;
  for (let j = 0; j < m; j += 2) { const d = nx * L[j] + ny * L[j + 1]; if (d < low) { low = d; i1 = j; } }
  const i2 = (i1 + 2) % m;
  let ax = U[i1], ay = U[i1 + 1], bx = U[i2], by = U[i2 + 1];
  const tx = -ny, ty = nx, lo = tx * V[r] + ty * V[r + 1], hi = tx * V[r2] + ty * V[r2 + 1];
  // The other shape's edge runs against ours: a is at the high end, b at the low end.
  const ta = tx * ax + ty * ay, tb = tx * bx + ty * by; if (ta < lo || tb > hi) return cornerPair(V, r, r2, U, i1, i2, ta < lo, flip, margin);
  if (ta > hi) { const k = (ta - hi) / (ta - tb); ax += (bx - ax) * k; ay += (by - ay) * k; }
  if (tb < lo) { const k = (lo - tb) / (ta - tb); bx += (U[i1] - bx) * k; by += (U[i1 + 1] - by) * k; }
  const off = nx * V[r] + ny * V[r + 1]; let count = 0;
  for (let k = 0; k < 2; k++) {
    const x = k ? bx : ax, y = k ? by : ay, gap = nx * x + ny * y - off; if (gap > margin) continue;
    const q = P[count++]; q.x = x - nx * gap / 2; q.y = y - ny * gap / 2; q.gap = gap; q.id = (flip ? 4096 : 0) + r * 64 + i1 * 2 + k;
  }
  N[0] = flip ? -nx : nx; N[1] = flip ? -ny : ny;
  return count;
}
// Two shapes passing corner to corner: push apart along the line between the corners, not along a face.
function cornerPair(V, r, r2, U, i1, i2, before, flip, margin) {
  const v = before ? r : r2, u = before ? i1 : i2, dx = U[u] - V[v], dy = U[u + 1] - V[v + 1], d = hypot(dx, dy);
  if (d > margin || d < 1e-9) return 0;
  const s = flip ? -1 : 1; N[0] = s * dx / d; N[1] = s * dy / d;
  P[0].x = (U[u] + V[v]) / 2; P[0].y = (U[u + 1] + V[v + 1]) / 2; P[0].gap = d; P[0].id = 8192 + v * 64 + u;
  return 1;
}

// ---- finding pairs --------------------------------------------------------------------------------------
function findContacts(w) {
  const o = w.order, stamp = w.steps;
  for (const b of o) if (b.awake || b.kind === 'moving') bounds(b);
  for (let i = 1; i < o.length; i++) { const b = o[i]; let j = i - 1; while (j >= 0 && o[j].minX > b.minX) { o[j + 1] = o[j]; j--; } o[j + 1] = b; }
  for (let i = 0; i < o.length; i++) {
    const p = o[i], limit = p.maxX + 0.35;
    for (let j = i + 1; j < o.length && o[j].minX < limit; j++) {
      const q = o[j]; if (p.minY > q.maxY + 0.35 || q.minY > p.maxY + 0.35) continue;
      const pa = p.kind === 'dynamic' ? p.awake : p.kind === 'moving', qa = q.kind === 'dynamic' ? q.awake : q.kind === 'moving';
      if (!(pa || qa) || (p.kind !== 'dynamic' && q.kind !== 'dynamic') || (p.team && p.team === q.team)) continue;
      touch(w, p, q, stamp);
    }
  }
  for (const [k, c] of w.contacts) if (c.stamp !== stamp && (alive(c.a) || alive(c.b))) w.contacts.delete(k);
}
const alive = (b) => (b.kind === 'dynamic' ? b.awake : b.kind === 'moving');

function touch(w, p, q, stamp) {
  // Polygon first; then the lower id, so the pair is always seen the same way round.
  const swap = p.poly && !q.poly ? false : q.poly && !p.poly ? true : p.id > q.id, a = swap ? q : p, b = swap ? p : q;
  const round = !a.poly || !b.poly, speed = hypot(b.vx - a.vx, b.vy - a.vy) * STEP, margin = NEAR + (round ? speed : Math.min(speed, 0.1));
  const count = !a.poly ? circles(a, b, margin) : !b.poly ? polyCircle(a, b, margin) : polys(a, b, margin), key = a.id * 1048576 + b.id;
  let c = w.contacts.get(key);
  if (!count) { if (c) w.contacts.delete(key); return; }
  if (a.ghost || b.ghost) { if (P[0].gap < 0) w.hits.push({ a, b, impulse: 0, x: P[0].x, y: P[0].y, nx: N[0], ny: N[1], ghost: true }); return; }
  if (!c) { c = { a, b, nx: 0, ny: 0, friction: Math.sqrt(a.friction * b.friction), bounce: Math.max(a.bounce, b.bounce), count: 0, stamp: 0, touching: false, points: [point(), point()] }; w.contacts.set(key, c); }
  const old0 = c.count > 0 ? c.points[0] : null, old1 = c.count > 1 ? c.points[1] : null, o0i = old0 ? old0.id : -1, o0n = old0 ? old0.normal : 0, o0t = old0 ? old0.tangent : 0, o1i = old1 ? old1.id : -1, o1n = old1 ? old1.normal : 0, o1t = old1 ? old1.tangent : 0;
  c.nx = N[0]; c.ny = N[1]; c.count = count; c.stamp = stamp; let near = false;
  for (let i = 0; i < count; i++) {
    const s = P[i], t = c.points[i]; t.id = s.id; t.normal = 0; t.tangent = 0; t.peak = 0;
    if (s.id === o0i) { t.normal = o0n; t.tangent = o0t; } else if (s.id === o1i) { t.normal = o1n; t.tangent = o1t; }
    t.rax = s.x - a.x; t.ray = s.y - a.y; t.rbx = s.x - b.x; t.rby = s.y - b.y; t.x = s.x; t.y = s.y;
    t.gap = s.gap - ((t.rbx - t.rax) * c.nx + (t.rby - t.ray) * c.ny); if (s.gap < SLOP) near = true;
  }
  c.touching = near;
  if (near) { if (a.kind === 'dynamic' && !a.awake) wake(w, a); if (b.kind === 'dynamic' && !b.awake) wake(w, b); }
}
const point = () => ({ id: 0, rax: 0, ray: 0, rbx: 0, rby: 0, x: 0, y: 0, gap: 0, normal: 0, tangent: 0, peak: 0, massN: 0, massT: 0, closing: 0 });

// ---- solving --------------------------------------------------------------------------------------------
function prepare(c) {
  const { a, b, nx, ny } = c, tx = -ny, ty = nx, k = a.im + b.im;
  for (let i = 0; i < c.count; i++) {
    const p = c.points[i], an = p.rax * ny - p.ray * nx, bn = p.rbx * ny - p.rby * nx, at = p.rax * ty - p.ray * tx, bt = p.rbx * ty - p.rby * tx;
    p.massN = 1 / (k + a.ii * an * an + b.ii * bn * bn); p.massT = 1 / (k + a.ii * at * at + b.ii * bt * bt);
    p.closing = (b.vx - b.w * p.rby - a.vx + a.w * p.ray) * nx + (b.vy + b.w * p.rbx - a.vy - a.w * p.rax) * ny;
  }
}
function apply(a, b, p, x, y) {
  a.vx -= x * a.im; a.vy -= y * a.im; a.w -= (p.rax * y - p.ray * x) * a.ii;
  b.vx += x * b.im; b.vy += y * b.im; b.w += (p.rbx * y - p.rby * x) * b.ii;
}
function warm(c) { for (let i = 0; i < c.count; i++) { const p = c.points[i]; apply(c.a, c.b, p, c.nx * p.normal - c.ny * p.tangent, c.ny * p.normal + c.nx * p.tangent); } }

function solve(c, bias) {
  const { a, b, nx, ny } = c, tx = -ny, ty = nx, s = a.im === 0 || b.im === 0 ? FIRM : CONTACT, dx = b.dx - a.dx, dy = b.dy - a.dy;
  for (let i = 0; i < c.count; i++) {
    const p = c.points[i];
    // Anchors turn with the bodies during the step; the gap is updated from there.
    const rx = (b.dc * p.rbx - b.ds * p.rby) - (a.dc * p.rax - a.ds * p.ray), ry = (b.ds * p.rbx + b.dc * p.rby) - (a.ds * p.rax + a.dc * p.ray), gap = (dx + rx) * nx + (dy + ry) * ny + p.gap;
    let v = 0, mass = 1, give = 0;
    if (gap > 0) v = gap / H; else if (bias) { v = Math.max(s.rate * Math.min(0, gap + SLOP), -PUSH_OUT); mass = s.mass; give = s.impulse; }
    const vn = (b.vx - b.w * p.rby - a.vx + a.w * p.ray) * nx + (b.vy + b.w * p.rbx - a.vy - a.w * p.rax) * ny;
    const total = Math.max(0, p.normal - p.massN * mass * (vn + v) - give * p.normal), j = total - p.normal;
    p.normal = total; if (total > p.peak) p.peak = total;
    apply(a, b, p, nx * j, ny * j);
  }
  for (let i = 0; i < c.count; i++) {
    const p = c.points[i], vt = (b.vx - b.w * p.rby - a.vx + a.w * p.ray) * tx + (b.vy + b.w * p.rbx - a.vy - a.w * p.rax) * ty, max = c.friction * p.normal;
    const total = Math.max(-max, Math.min(max, p.tangent - p.massT * vt)), j = total - p.tangent;
    p.tangent = total; apply(a, b, p, tx * j, ty * j);
  }
}
function rebound(c) {
  if (!c.bounce) return;
  const { a, b, nx, ny } = c;
  for (let i = 0; i < c.count; i++) {
    const p = c.points[i]; if (p.closing > -RESTITUTION_FROM || p.peak === 0) continue;
    const vn = (b.vx - b.w * p.rby - a.vx + a.w * p.ray) * nx + (b.vy + b.w * p.rbx - a.vy - a.w * p.rax) * ny, total = Math.max(0, p.normal - p.massN * (vn + c.bounce * p.closing)), j = total - p.normal;
    p.normal = total; if (total > p.peak) p.peak = total;
    apply(a, b, p, nx * j, ny * j);
  }
}

function prepareJoint(j) {
  const { a, b } = j;
  j.rax = a.c * j.ax - a.s * j.ay; j.ray = a.s * j.ax + a.c * j.ay; j.rbx = b.c * j.bx - b.s * j.by; j.rby = b.s * j.bx + b.c * j.by;
  j.gx = b.x + j.rbx - a.x - j.rax; j.gy = b.y + j.rby - a.y - j.ray; j.load = 0;
}
const R = { rax: 0, ray: 0, rbx: 0, rby: 0 };
function solveJoint(j, bias, start) {
  const { a, b } = j;
  R.rax = a.dc * j.rax - a.ds * j.ray; R.ray = a.ds * j.rax + a.dc * j.ray; R.rbx = b.dc * j.rbx - b.ds * j.rby; R.rby = b.ds * j.rbx + b.dc * j.rby;
  if (start) {
    apply(a, b, R, j.ix, j.iy);
    if (j.type === 'pin') { a.w -= j.im * a.ii; b.w += j.im * b.ii; }
    return;
  }
  const cx = b.dx - a.dx + R.rbx - R.rax + j.gx - (j.rbx - j.rax), cy = b.dy - a.dy + R.rby - R.ray + j.gy - (j.rby - j.ray), k = a.im + b.im;
  const vx = b.vx - b.w * R.rby - a.vx + a.w * R.ray, vy = b.vy + b.w * R.rbx - a.vy - a.w * R.rax;
  if (j.type === 'rope') {
    const d = hypot(cx, cy); if (d < 1e-6) return;
    const nx = cx / d, ny = cy / d, slack = j.length - d, an = R.rax * ny - R.ray * nx, bn = R.rbx * ny - R.rby * nx, mass = 1 / (k + a.ii * an * an + b.ii * bn * bn);
    let v = 0, m = 1, give = 0; if (slack > 0) v = -slack / H; else if (bias) { v = -slack * PIN.rate; m = PIN.mass; give = PIN.impulse; }
    const old = j.im, total = Math.min(0, old - mass * m * (vx * nx + vy * ny + v) - give * old), i = total - old;
    // Only the size is kept between substeps; the direction swings with the rope.
    j.im = total; j.ix = nx * total; j.iy = ny * total; j.load = Math.max(j.load, -total); apply(a, b, R, nx * i, ny * i); return;
  }
  const spin = b.w - a.w, turn = 1 / (a.ii + b.ii);
  if (j.motor !== null) { const max = j.torque * H, total = Math.max(-max, Math.min(max, j.im - turn * (spin - j.motor))), i = total - j.im; j.im = total; a.w -= i * a.ii; b.w += i * b.ii; }
  else if (j.drag) { const i = -spin * turn * Math.min(1, j.drag * H); a.w -= i * a.ii; b.w += i * b.ii; }
  const k11 = k + a.ii * R.ray * R.ray + b.ii * R.rby * R.rby, k12 = -a.ii * R.rax * R.ray - b.ii * R.rbx * R.rby, k22 = k + a.ii * R.rax * R.rax + b.ii * R.rbx * R.rbx, det = k11 * k22 - k12 * k12;
  const v2x = b.vx - b.w * R.rby - a.vx + a.w * R.ray + (bias ? PIN.rate * cx : 0), v2y = b.vy + b.w * R.rbx - a.vy - a.w * R.rax + (bias ? PIN.rate * cy : 0), m = bias ? PIN.mass : 1, give = bias ? PIN.impulse : 0;
  const ix = -m * (k22 * v2x - k12 * v2y) / det - give * j.ix, iy = -m * (k11 * v2y - k12 * v2x) / det - give * j.iy;
  j.ix += ix; j.iy += iy; j.load = Math.max(j.load, hypot(j.ix, j.iy)); apply(a, b, R, ix, iy);
}

export function step(w) {
  w.steps++; w.time += STEP; w.hits.length = 0;
  findContacts(w);
  const bodies = w.bodies.filter((b) => (b.kind === 'dynamic' && b.awake) || b.kind === 'moving'), contacts = [], joints = w.joints.filter((j) => alive(j.a) || alive(j.b));
  for (const c of w.contacts.values()) if (alive(c.a) || alive(c.b)) { prepare(c); contacts.push(c); }
  for (const j of joints) { if (j.a.kind === 'dynamic' && !j.a.awake) wake(w, j.a); if (j.b.kind === 'dynamic' && !j.b.awake) wake(w, j.b); prepareJoint(j); }
  for (const b of w.bodies) { b.dx = 0; b.dy = 0; b.dc = 1; b.ds = 0; }

  for (let n = 0; n < SUBSTEPS; n++) {
    for (const b of bodies) if (b.im) { const d = 1 / (1 + H * b.drag); b.vx *= d; b.vy = (b.vy - w.gravity * b.fall * H) * d; b.w /= 1 + H * b.spinDrag; }
    for (const j of joints) solveJoint(j, false, true);
    for (const c of contacts) warm(c);
    for (const j of joints) solveJoint(j, true, false);
    for (const c of contacts) solve(c, true);
    for (const b of bodies) {
      b.dx += b.vx * H; b.dy += b.vy * H; const t = b.w * H; b.angle += t;
      let c = b.dc - t * b.ds, s = b.ds + t * b.dc; const l = Math.sqrt(c * c + s * s); b.dc = c / l; b.ds = s / l;
    }
    for (const j of joints) solveJoint(j, false, false);
    for (const c of contacts) solve(c, false);
  }
  for (const c of contacts) rebound(c);

  for (const b of bodies) {
    b.x += b.dx; b.y += b.dy; const c = b.c * b.dc - b.s * b.ds, s = b.s * b.dc + b.c * b.ds, l = Math.sqrt(c * c + s * s); b.c = c / l; b.s = s / l;
    b.dx = 0; b.dy = 0; b.dc = 1; b.ds = 0;
  }
  for (const c of contacts) {
    let impulse = 0, x = 0, y = 0; for (let i = 0; i < c.count; i++) { const p = c.points[i]; impulse += p.peak; x += p.x * p.peak; y += p.y * p.peak; }
    if (impulse > 0) w.hits.push({ a: c.a, b: c.b, impulse, x: x / impulse, y: y / impulse, nx: c.nx, ny: c.ny, closing: -Math.min(c.points[0].closing, c.count > 1 ? c.points[1].closing : 0), ghost: false });
  }
  for (const j of joints) if (j.load > j.strength) { j.broken = true; wake(w, j.a); wake(w, j.b); }
  sleep(w, bodies, contacts, joints);
}

// Groups that touch each other fall asleep together, once all of them have been still for a while.
const parent = new Map(), root = (b) => { let r = b; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(b) !== r) { const n = parent.get(b); parent.set(b, r); b = n; } return r; };
function sleep(w, bodies, contacts, joints) {
  parent.clear(); let any = false;
  for (const b of bodies) if (b.im) { parent.set(b, b); if (hypot(b.vx, b.vy) + Math.abs(b.w) * b.reach < 0.06) { b.still += STEP; any ||= b.still >= SLEEP_AFTER; } else b.still = 0; }
  if (!any) return;
  const join = (a, b) => { if (parent.has(a) && parent.has(b)) { const x = root(a), y = root(b); if (x !== y) parent.set(x, y); } };
  for (const c of contacts) if (c.touching) { join(c.a, c.b); if (c.a.kind === 'moving' && c.b.im) c.b.still = 0; if (c.b.kind === 'moving' && c.a.im) c.a.still = 0; }
  for (const j of joints) { join(j.a, j.b); if (j.motor) { j.a.still = 0; j.b.still = 0; } }
  const least = new Map(); for (const b of parent.keys()) { const r = root(b); least.set(r, Math.min(least.get(r) ?? Infinity, b.still)); }
  const ids = new Map();
  for (const b of parent.keys()) {
    const r = root(b); if (least.get(r) < SLEEP_AFTER) continue;
    if (!ids.has(r)) { ids.set(r, w.nextIsland++); w.islands.set(ids.get(r), []); }
    b.awake = false; b.island = ids.get(r); b.vx = 0; b.vy = 0; b.w = 0; w.islands.get(b.island).push(b);
  }
}

// First body on a straight line, or null. Used by lightning and by the camera.
export function castDown(w, x, y, skip) {
  let best = null, top = -Infinity;
  for (const b of w.bodies) {
    if (b === skip || b.ghost || x < b.minX || x > b.maxX || b.minY > y) continue;
    let hit = -Infinity;
    if (!b.poly) { const d = b.r * b.r - (x - b.x) * (x - b.x); if (d > 0) hit = b.y + Math.sqrt(d); } else {
      const n = place(b, WA, NA);
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, x0 = WA[i], x1 = WA[j]; if ((x0 - x) * (x1 - x) > 0 || x0 === x1) continue; hit = Math.max(hit, WA[i + 1] + (WA[j + 1] - WA[i + 1]) * (x - x0) / (x1 - x0)); }
    }
    if (hit <= y && hit > top) { top = hit; best = b; }
  }
  return best ? { body: best, x, y: top } : null;
}
