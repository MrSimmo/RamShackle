// Draws every block and every broken piece. All blocks of one material share one mesh; each frame only a small
// table of positions goes to the graphics card, so a collapsing tower costs no more to draw than a standing one.
import * as THREE from 'three/webgpu';
import { Fn, If, abs, attribute, cameraPosition, color, dot, float, floor, fract, ivec2, int, length, max, min, mix, normalWorld, normalize, positionPrevious, positionViewDirection, positionWorld, pow, reflect, saturate, screenUV, sin, smoothstep, step, textureLoad, time, transformNormalToView, vec2, vec3, vec4, viewportSharedTexture } from 'three/tsl';
import { noise } from '../core/noise.js';
import { env } from '../world/sky.js';

const ROWS = 1024, table = new Float32Array(ROWS * 3 * 4);
export const poses = new THREE.DataTexture(table, 3, ROWS, THREE.RGBAFormat, THREE.FloatType); poses.needsUpdate = true;
const SPEC = { timber: { depth: 1.2, bevel: 0.035, verts: 46000 }, slate: { depth: 1.15, bevel: 0.06, verts: 26000 }, ice: { depth: 1.1, bevel: 0.05, verts: 40000 }, iron: { depth: 1.0, bevel: 0.03, verts: 6000 }, charge: { depth: 0.62, bevel: 0.05, verts: 3000 }, bale: { depth: 1.2, bevel: 0.1, verts: 9000 }, cheese: { depth: 0.95, bevel: 0.1, verts: 9000 } };

class Batch {
  constructor(material, spec) {
    const n = spec.verts, g = this.g = new THREE.BufferGeometry(); this.spec = spec; this.a = {};
    for (const [k, s] of [['position', 3], ['normal', 3], ['grain', 3], ['info', 4], ['dims', 2]]) { const a = this.a[k] = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
    this.index = new THREE.BufferAttribute(new Uint16Array(n * 3), 1); this.index.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.index);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.reset();
  }
  reset() { this.v = 0; this.i = 0; this.free = []; this.index.array.fill(0); this.index.clearUpdateRanges(); this.index.needsUpdate = true; this.g.setDrawRange(0, 3); }
  // Finds room for a shape, reusing space from pieces that have gone.
  room(verts, idx) {
    for (let k = 0; k < this.free.length; k++) { const f = this.free[k]; if (f.verts >= verts && f.idx >= idx) { this.free.splice(k, 1); return f; } }
    if (this.v + verts > this.spec.verts || this.i + idx > this.index.count) return null; const s = { v: this.v, i: this.i, verts, idx }; this.v += verts; this.i += idx; this.g.setDrawRange(0, this.i); return s;
  }
  release(s) { this.index.array.fill(0, s.i, s.i + s.idx); this.index.addUpdateRange(s.i, s.idx); this.index.needsUpdate = true; this.free.push(s); }
  // One or more prisms with bevelled edges. `skin` says which outline edges are original surface; the rest are fresh breaks.
  add(row, prisms, o) {
    let verts = 0, idx = 0; for (const p of prisms) { const n = p.poly.length / 2; verts += n * 14; idx += (8 * n - 4) * 3; }
    const s = this.room(verts, idx); if (!s) return null; const P = this.a.position.array, N = this.a.normal.array, G = this.a.grain.array, I = this.a.info.array, D = this.a.dims.array, X = this.index.array; let v = s.v, i = s.i;
    const put = (x, y, z, nx, ny, nz, raw) => { P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz; const gx = x + o.ox, gy = y + o.oy; G[v * 3] = o.upright ? gy : gx; G[v * 3 + 1] = o.upright ? gx : gy; G[v * 3 + 2] = z; I[v * 4] = row; I[v * 4 + 1] = raw; I[v * 4 + 2] = o.seed; I[v * 4 + 3] = o.upright ? 1 : 0; D[v * 2] = o.long; D[v * 2 + 1] = o.across; return v++; };
    for (const { poly, z, depth, bevel, skin } of prisms) {
      const n = poly.length / 2, e = [], q = [], B = bevel, Z = depth / 2; for (let k = 0; k < n; k++) { const j = (k + 1) % n, dx = poly[j * 2] - poly[k * 2], dy = poly[j * 2 + 1] - poly[k * 2 + 1], l = Math.hypot(dx, dy) || 1; e.push([dy / l, -dx / l]); }
      for (let k = 0; k < n; k++) { const a = e[(k + n - 1) % n], b = e[k], d = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); q.push(poly[k * 2] - (a[0] + b[0]) * B / d, poly[k * 2 + 1] - (a[1] + b[1]) * B / d); }
      const f = v; for (let k = 0; k < n; k++) put(q[k * 2], q[k * 2 + 1], z + Z, 0, 0, 1, 0); for (let k = 1; k < n - 1; k++) { X[i++] = f; X[i++] = f + k; X[i++] = f + k + 1; }
      const w = v; for (let k = 0; k < n; k++) put(q[k * 2], q[k * 2 + 1], z - Z, 0, 0, -1, 0); for (let k = 1; k < n - 1; k++) { X[i++] = w; X[i++] = w + k + 1; X[i++] = w + k; }
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, [nx, ny] = e[k], raw = skin && !skin[k] ? 1 : 0, r = 0.7071, strip = (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, x, y, zz) => { const t = put(ax, ay, az, x, y, zz, raw); put(bx, by, bz, x, y, zz, raw); put(cx, cy, cz, x, y, zz, raw); put(dx, dy, dz, x, y, zz, raw); X[i++] = t; X[i++] = t + 1; X[i++] = t + 2; X[i++] = t; X[i++] = t + 2; X[i++] = t + 3; };
        const x0 = poly[k * 2], y0 = poly[k * 2 + 1], x1 = poly[j * 2], y1 = poly[j * 2 + 1], u0 = q[k * 2], v0 = q[k * 2 + 1], u1 = q[j * 2], v1 = q[j * 2 + 1], F = z + Z - B, K = z - Z + B;
        strip(u0, v0, z + Z, x0, y0, F, x1, y1, F, u1, v1, z + Z, nx * r, ny * r, r); strip(x0, y0, F, x0, y0, K, x1, y1, K, x1, y1, F, nx, ny, 0); strip(x0, y0, K, u0, v0, z - Z, u1, v1, z - Z, x1, y1, K, nx * r, ny * r, -r);
      }
    }
    for (const a of Object.values(this.a)) { a.addUpdateRange(s.v * a.itemSize, s.verts * a.itemSize); a.needsUpdate = true; } this.index.addUpdateRange(s.i, s.idx); this.index.needsUpdate = true; return s;
  }
  flushed() { for (const a of [...Object.values(this.a), this.index]) a.clearUpdateRanges(); }
}

// ---- materials ------------------------------------------------------------------------------------------
const info = attribute('info', 'vec4'), grain = attribute('grain', 'vec3'), dims = attribute('dims', 'vec2'), row = (k) => textureLoad(poses, ivec2(int(k), int(info.x.add(0.5))));
const C = (h) => vec3(color(h));
function place(m, bumpOf) {
  m.positionNode = Fn((b) => { const p = attribute('position', 'vec3'), a = row(0).toVar(); if (b.needsPreviousData()) { const q = row(1).toVar(); positionPrevious.assign(vec3(q.x.add(p.x.mul(q.z)).sub(p.y.mul(q.w)), q.y.add(p.x.mul(q.w)).add(p.y.mul(q.z)), p.z)); } return vec3(a.x.add(p.x.mul(a.z)).sub(p.y.mul(a.w)), a.y.add(p.x.mul(a.w)).add(p.y.mul(a.z)), p.z); })();
  const turned = Fn(() => { const n = attribute('normal', 'vec3'), a = row(0); return vec3(n.x.mul(a.z).sub(n.y.mul(a.w)), n.x.mul(a.w).add(n.y.mul(a.z)), n.z); })().toVarying(); m.userData.n = turned;
  m.normalNode = Fn(() => transformNormalToView(normalize(bumpOf ? turned.add(bumpOf()) : turned)))(); return m;
}
const state = () => row(2).toVarying(); // damage, age, charge light, spare
const seed = info.z, raw = info.y;
const cracks = (p, damage) => smoothstep(0.075, 0.02, noise(p.mul(0.12).add(seed)).a).mul(smoothstep(0.02, 0.3, damage)); // open up as a block weakens

function timber(look, paints) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), along = grain.x, across = grain.y.add(grain.z.mul(0.31)), q = vec2(along.mul(0.055).add(seed.mul(7.3)), across.mul(0.42).add(seed.mul(3.1))), S = state(), facing = abs(attribute('normal', 'vec3').z);
  const n1 = noise(q), n2 = noise(vec2(along.mul(0.30).add(seed), across.mul(2.6).add(seed.mul(5)))), rings = fract(n1.r.mul(7.0).add(across.mul(0.7))), line = smoothstep(0.0, 0.35, rings).mul(smoothstep(1.0, 0.75, rings));
  const wood = mix(vec3(0.20, 0.105, 0.052), vec3(0.58, 0.345, 0.175), saturate(line.mul(0.55).add(n2.g.mul(0.65)).sub(0.05))).mul(seed.mul(0.45).add(0.78)), weathered = mix(wood, vec3(dot(wood, vec3(0.35, 0.5, 0.15))).mul(vec3(1.05, 1.0, 0.95)), smoothstep(0.35, 0.8, n1.g).mul(0.55));
  // Some boards carry old paint, flaking from the edges in.
  const pick = floor(seed.mul(17.0).fract().mul(7.5)), paint = pick.lessThan(1).select(C(paints[0]), pick.lessThan(2).select(C(paints[1]), C(paints[2]))), edge = min(dims.x.sub(abs(along)), dims.y.sub(abs(grain.y))), kept = smoothstep(0.49, 0.55, n1.r.mul(0.8).add(n2.r.mul(0.55)).add(smoothstep(0.0, 0.14, edge).mul(0.20)).sub(0.16)).mul(step(pick, 2.5)).mul(raw.oneMinus());
  const nail = (x) => smoothstep(0.040, 0.028, length(vec2(abs(along).sub(dims.x.sub(x)), abs(grain.y).sub(dims.y.mul(0.42))))), nails = nail(0.17).mul(step(0.9, facing)).mul(step(0.62, dims.x));
  const fresh = mix(vec3(0.62, 0.40, 0.20), vec3(0.88, 0.66, 0.38), noise(vec2(grain.z.mul(1.1), across.mul(0.9))).g);
  let c = mix(weathered, paint.mul(n2.g.mul(0.35).add(0.80)), kept); c = mix(c, vec3(0.09, 0.085, 0.09), nails); c = mix(c, fresh, raw); c = c.mul(cracks(grain.xy, S.x).mul(-0.88).add(1)).mul(smoothstep(-0.01, 0.05, edge).mul(0.28).add(0.72));
  const top = attribute('normal', 'vec3').y; if (look.ground === 'snow') c = mix(c, vec3(0.93, 0.97, 1.0), smoothstep(0.55, 0.75, top.add(n2.r.sub(0.5).mul(0.6))).mul(raw.oneMinus()).mul(0.95));
  m.colorNode = vec4(c, 1); m.roughnessNode = mix(mix(float(0.86), float(0.60), kept), float(0.42), nails); m.metalnessNode = nails.mul(0.7);
  return place(m, () => { const e = 0.012, h = noise(vec2(along.mul(0.30).add(seed), across.mul(2.6).add(seed.mul(5)).add(e))).g; return vec3(0, h.sub(n2.g).mul(1.3), 0).mul(kept.mul(-0.6).add(1)); });
}
function slate(look) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), p = grain.xy.add(grain.z.mul(vec2(0.7, 0.35))), a = noise(p.mul(0.21).add(seed.mul(9))), b = noise(p.mul(vec2(0.24, 0.9)).add(seed.mul(4))), S = state(), up = attribute('normal', 'vec3').y;
  let c = mix(C(look.rockDark), C(look.rock), saturate(b.g.mul(0.95).add(a.r.mul(0.5)).sub(0.32))).mul(seed.mul(0.42).add(0.86)); c = mix(c, c.mul(vec3(1.18, 0.98, 0.80)), smoothstep(0.5, 0.75, a.r).mul(0.7)); c = mix(c, C(look.rock).mul(1.25), raw.mul(0.6));
  if (look.ground === 'snow') c = mix(c, vec3(0.93, 0.97, 1.0), smoothstep(0.5, 0.75, up.add(b.r.sub(0.5).mul(0.6))).mul(raw.oneMinus())); else if (!look.stars) c = mix(c, C(look.grass[0]).mul(0.8), smoothstep(0.62, 0.78, a.g.add(up.mul(0.24))).mul(raw.oneMinus()).mul(0.75));
  m.colorNode = vec4(c.mul(cracks(grain.xy, S.x).mul(-0.85).add(1)), 1); m.roughnessNode = b.r.mul(0.35).add(0.58);
  return place(m, () => { const e = 0.012, q = p.mul(vec2(0.24, 0.9)).add(seed.mul(4)); return vec3(b.g.sub(noise(q.add(vec2(e, 0))).g), b.g.sub(noise(q.add(vec2(0, e))).g), 0).mul(2.2); });
}
function ice(look, tier) {
  // Clear ice bends what is behind it; bubbles and old cracks hang inside, and the edges gather light.
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, transparent: tier.order > 0, depthWrite: true }), S = state(), P = positionWorld, p = grain.xy.add(seed.mul(5)), n = m.userData;
  place(m, () => { const a = noise(p.mul(0.19)), e = 0.012; return vec3(noise(p.mul(0.19).add(vec2(e, 0))).r.sub(a.r), noise(p.mul(0.19).add(vec2(0, e))).r.sub(a.r), 0).mul(3.2); });
  const shade = Fn(() => {
    const N = normalize(n.n).toVar(), V = normalize(cameraPosition.sub(P)).toVar(), fres = pow(saturate(dot(N, V)).oneMinus(), 3.0).mul(0.75).add(0.05), into = V.xy.negate().mul(0.35);
    const w1 = noise(p.mul(0.16).add(into.mul(0.05))), w2 = noise(p.mul(0.37).add(into.mul(0.16)).add(0.4)), veil = smoothstep(0.05, 0.0, w1.a).mul(0.55).add(smoothstep(0.045, 0.0, w2.a).mul(0.35)), bubbles = smoothstep(0.80, 0.95, noise(p.mul(0.9)).g).mul(0.5), edge = min(dims.x.sub(abs(grain.x)), dims.y.sub(abs(grain.y))), rim = smoothstep(0.16, 0.0, edge).mul(raw.oneMinus().mul(0.55).add(0.1));
    const back = tier.order > 0 ? viewportSharedTexture(screenUV.add(vec2(N.x, N.y.negate()).mul(0.022)).add(vec2(w1.r.sub(0.5), w2.r.sub(0.5)).mul(0.020))).rgb : mix(env.haze, vec3(0.6, 0.85, 1), 0.5).mul(0.62);
    const glow = pow(saturate(dot(V.negate(), env.sunDir).mul(0.5).add(0.5)), 2.5), deep = mix(vec3(0.60, 0.88, 1.0), vec3(0.30, 0.66, 0.92), saturate(w1.r.mul(0.9).add(0.05)));
    const inside = back.mul(deep).mul(0.80).add(deep.mul(env.haze.mul(0.16).add(env.sunColor.mul(glow.mul(0.20).add(0.05))))), white = vec3(0.85, 0.95, 1.0).mul(env.haze.mul(0.5).add(env.sunColor.mul(0.35)));
    return vec4(mix(inside, white, saturate(veil.add(bubbles).add(rim).add(raw.mul(0.45)).add(cracks(grain.xy, S.x).mul(0.8)).add(fres.mul(0.35)))), 1);
  })();
  m.colorNode = vec4(0.02, 0.03, 0.04, 1); m.emissiveNode = shade.rgb.mul(0.92); m.roughnessNode = noise(p.mul(0.5)).g.mul(0.18).add(0.04).add(raw.mul(0.3)); m.opacityNode = float(1); return m;
}
function iron() {
  const m = new THREE.MeshStandardNodeMaterial({}), p = grain.xy.add(seed.mul(5)), a = noise(p.mul(0.2)), b = noise(vec2(p.x.mul(0.5), p.y.mul(2.2))), rust = smoothstep(0.60, 0.78, a.r.add(b.g.mul(0.25)).sub(0.10)).mul(0.8), step1 = 0.55, along = fract(grain.x.div(step1).add(0.5)).sub(0.5).mul(step1), rivet = length(vec2(along, abs(grain.y).sub(dims.y.sub(0.10)))), head = smoothstep(0.062, 0.05, rivet).mul(step(0.9, abs(attribute('normal', 'vec3').z)));
  m.colorNode = vec4(mix(mix(vec3(0.24, 0.26, 0.31), vec3(0.42, 0.44, 0.50), b.g), vec3(0.33, 0.13, 0.05), rust).mul(smoothstep(0.10, 0.064, rivet).sub(head).mul(-0.5).add(1)), 1); m.metalnessNode = mix(float(0.92), float(0.15), rust); m.roughnessNode = mix(b.g.mul(0.3).add(0.30), float(0.9), rust);
  return place(m, () => vec3(along.mul(head).mul(9), abs(grain.y).sub(dims.y.sub(0.10)).mul(head).mul(9).mul(grain.y.sign()), 0));
}
function charge() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0.1 }), S = state(), y = grain.x.div(dims.x), n = noise(grain.xy.mul(0.4).add(seed)), band = smoothstep(0.46, 0.44, abs(y)), stripe = step(0.5, fract(grain.x.add(grain.y).mul(2.4))), front = step(0.9, attribute('normal', 'vec3').z), mark = smoothstep(0.17, 0.16, max(abs(grain.y).mul(1.0), abs(grain.x))).mul(front);
  m.colorNode = vec4(mix(mix(vec3(0.70, 0.045, 0.04), mix(vec3(0.95, 0.72, 0.05), vec3(0.05), stripe), band.mul(mark.oneMinus()).mul(smoothstep(0.30, 0.31, abs(y)))), vec3(0.96, 0.94, 0.88), mark).mul(n.g.mul(0.4).add(0.75)), 1); m.emissiveNode = vec3(1.0, 0.16, 0.05).mul(S.z.mul(4).add(sin(time.mul(3.2)).mul(0.5).add(0.5).mul(0.10))); m.roughnessNode = n.r.mul(0.3).add(0.32); return place(m);
}
function bale() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.95 }), r = length(grain.xy), a = grain.y.atan(grain.x), front = step(0.9, abs(attribute('normal', 'vec3').z)), swirl = noise(vec2(r.mul(2.3).add(a.mul(0.12)), a.mul(0.6))), side = noise(vec2(a.mul(0.5), grain.z.mul(3.0))), s = mix(side.g, swirl.g, front), band = smoothstep(0.03, 0.02, abs(abs(grain.z).sub(0.32))).mul(front.oneMinus());
  m.colorNode = vec4(mix(mix(vec3(0.36, 0.23, 0.07), vec3(0.93, 0.74, 0.34), s), vec3(0.62, 0.13, 0.10), band), 1); return place(m, () => vec3(swirl.r.sub(0.5), side.r.sub(0.5), 0).mul(0.8));
}
function cheese() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), S = state(), r = length(grain.xy), front = step(0.9, abs(attribute('normal', 'vec3').z)), p = grain.xy.add(grain.z.mul(0.7)), h = noise(p.mul(0.13).add(seed)), hole = smoothstep(0.30, 0.22, h.b).mul(smoothstep(0.02, 0.05, dims.x.sub(r).add(raw))), rind = smoothstep(0.12, 0.06, dims.x.sub(r)).mul(raw.oneMinus()), n = noise(p.mul(0.5));
  m.colorNode = vec4(mix(mix(vec3(0.96, 0.70, 0.20), vec3(0.42, 0.24, 0.04), hole.mul(0.85)), vec3(0.62, 0.27, 0.07), max(rind, front.oneMinus().mul(raw.oneMinus()).mul(0.85))).mul(n.g.mul(0.22).add(0.88)).mul(cracks(grain.xy, S.x).mul(-0.6).add(1)), 1); m.roughnessNode = float(0.46); m.emissiveNode = vec3(0.30, 0.16, 0.02).mul(0.22); return place(m, () => vec3(h.b.sub(0.3), 0, 0).mul(hole).mul(1.5));
}

const PAINTS = { larkrise: [0xb8322f, 0xe9e4d6, 0x2f6f9f], rustholt: [0x8f2d20, 0xd9a13a, 0x39594f], hoarfell: [0xa32c33, 0x2d5d8a, 0xe8edf2], emberhorn: [0x5a2f7c, 0x8c3b58, 0x2c4a7a] };
export class Bodies {
  constructor(look, tier, placeId) {
    this.group = new THREE.Group(); const make = { timber: () => timber(look, PAINTS[placeId]), slate: () => slate(look), ice: () => ice(look, tier), iron, charge, bale, cheese }; this.batches = {};
    for (const [k, spec] of Object.entries(SPEC)) { const b = this.batches[k] = new Batch(make[k](), spec); this.group.add(b.mesh); } this.known = new Map(); this.rows = []; this.clear();
  }
  clear() { for (const b of Object.values(this.batches)) b.reset(); this.known.clear(); this.rows = Array.from({ length: ROWS }, (_, i) => ROWS - 1 - i); table.fill(0); poses.needsUpdate = true; }
  add(b) {
    const d = b.data, batch = this.batches[d.mat], spec = batch.spec; if (!this.rows.length) return null; const r = this.rows.pop(), from = d.from !== undefined && this.known.get(d.from), root = from ? from.root : null;
    const poly = b.poly || round(b.r, d.mat === 'cheese' ? 28 : 24), ox = d.ox || 0, oy = d.oy || 0;
    let R = root; if (!R) { let hx = 0, hy = 0; for (let i = 0; i < poly.length; i += 2) { hx = Math.max(hx, Math.abs(poly[i])); hy = Math.max(hy, Math.abs(poly[i + 1])); } const upright = hy > hx * 1.15 && d.mat !== 'ice' && d.mat !== 'slate'; R = { poly, upright, long: upright ? hy : hx, across: upright ? hx : hy, seed: ((b.id * 0.618034) % 1), pair: d.mat === 'timber' && hy > hx * 2.2 && hx < 0.33 && !d.sail }; }
    const skin = from ? edgesOn(R.poly, poly, ox, oy) : null, o = { ox, oy, upright: R.upright, long: R.long, across: R.across, seed: R.seed }, D = spec.depth, B = Math.min(spec.bevel, b.area > 0.12 ? 1 : 0.02);
    const prisms = R.pair ? [-1, 1].map((s) => ({ poly, z: s * (D / 2 - 0.21), depth: 0.38, bevel: B, skin })) : [{ poly, z: d.sail ? 0.62 : 0, depth: d.sail ? 0.16 : D * (from ? 0.94 - (b.id % 7) * 0.03 : 0.97 + (b.id % 5) * 0.012), bevel: B, skin }];
    if (d.sail) { const [l, h] = [R.long, 0.17], blade = (x0, x1) => [x0, -h * 2.6, x1, -h * 2.6, x1, h * 2.6, x0, h * 2.6]; prisms.push({ poly: blade(0.7, l), z: 0.74, depth: 0.05, bevel: 0.01 }, { poly: blade(-l, -0.7), z: 0.74, depth: 0.05, bevel: 0.01 }); }
    const slot = batch.add(r, prisms, o); if (!slot) { this.rows.push(r); return null; } const k = { row: r, batch, slot, root: R, x: b.x, y: b.y, c: b.c, s: b.s, x0: b.x, y0: b.y, c0: b.c, s0: b.s, born: true }; this.known.set(b.id, k); return k;
  }
  drop(id) { const k = this.known.get(id); if (!k) return; k.batch.release(k.slot); this.rows.push(k.row); this.known.delete(id); }
  // Called after every simulation step; keeps the last two poses so drawing can fall between them.
  record(world) { for (const b of world.bodies) { if (b.data.type !== 'block') continue; const k = this.known.get(b.id); if (!k) continue; k.x0 = k.x; k.y0 = k.y; k.c0 = k.c; k.s0 = k.s; k.x = b.x; k.y = b.y; k.c = b.c; k.s = b.s; } }
  sync(world, alpha) {
    const alive = new Set(); for (const b of world.bodies) if (b.data.type === 'block') { alive.add(b.id); if (!this.known.has(b.id)) this.add(b); } for (const id of [...this.known.keys()]) if (!alive.has(id)) this.drop(id);
    for (const b of world.bodies) {
      const k = b.data.type === 'block' && this.known.get(b.id); if (!k) continue; const i = k.row * 12, x = k.x0 + (k.x - k.x0) * alpha, y = k.y0 + (k.y - k.y0) * alpha; let c = k.c0 + (k.c - k.c0) * alpha, s = k.s0 + (k.s - k.s0) * alpha; const l = Math.hypot(c, s) || 1; c /= l; s /= l;
      if (k.born) { table[i + 4] = x; table[i + 5] = y; table[i + 6] = c; table[i + 7] = s; k.born = false; } else for (let j = 0; j < 4; j++) table[i + 4 + j] = table[i + j];
      table[i] = x; table[i + 1] = y; table[i + 2] = c; table[i + 3] = s; table[i + 8] = b.data.hp === Infinity ? 0 : 1 - Math.max(0, b.data.hp) / b.data.max; table[i + 10] = b.data.lit ? 1 : 0;
    }
    poses.needsUpdate = true;
  }
  flushed() { for (const b of Object.values(this.batches)) b.flushed(); }
}
const round = (r, n) => { const p = []; for (let i = 0; i < n; i++) p.push(Math.cos(i / n * 6.283185) * r, Math.sin(i / n * 6.283185) * r); return p; };
// Which edges of a piece lie on the outline of the block it came from.
function edgesOn(root, poly, ox, oy) {
  const out = [], n = poly.length / 2; for (let k = 0; k < n; k++) { const j = (k + 1) % n, mx = (poly[k * 2] + poly[j * 2]) / 2 + ox, my = (poly[k * 2 + 1] + poly[j * 2 + 1]) / 2 + oy; let on = false; for (let a = 0, m = root.length / 2; a < m && !on; a++) { const b = (a + 1) % m, ex = root[b * 2] - root[a * 2], ey = root[b * 2 + 1] - root[a * 2 + 1], l = Math.hypot(ex, ey); on = Math.abs((mx - root[a * 2]) * ey - (my - root[a * 2 + 1]) * ex) / l < 0.02; } out.push(on); } return out;
}
