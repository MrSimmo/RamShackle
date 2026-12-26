// The far mountains, the ledge the game is played on, and rock.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, color, cross, dFdx, dFdy, dot, exp, float, fract, length, max, min, mix, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, saturate, sin, smoothstep, texture, time, transformNormalToView, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry, noise } from '../core/noise.js';
import { air, env } from './sky.js';

const N = 512, SIZE = 1000, RISE = 205, FLOOR = -78, NEAR_Z = -46; // the range is 1000 units square and starts 46 behind the towers
let field;
export async function loadRidges() {
  if (field) return field;
  const res = await fetch(new URL('../../assets/data/ridges.bin.gz', import.meta.url)), raw = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), h = new Float32Array(N * N); let v = 0;
  for (let i = 0; i < N * N; i++) { v = (v + (raw[i] << 8) + raw[N * N + i]) & 65535; h[i] = v / 65535; }
  return (field = { h, open: raw.subarray(2 * N * N, 3 * N * N), wet: raw.subarray(3 * N * N, 4 * N * N) });
}
const heightAt = (u, v) => { const x = Math.min(N - 1.001, Math.max(0, u * (N - 1))), y = Math.min(N - 1.001, Math.max(0, v * (N - 1))), i = x | 0, j = y | 0, a = x - i, b = y - j, h = field.h, k = j * N + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + N] * (1 - a) + h[k + N + 1] * a) * b; };
export const mountainY = (x, z, flip) => FLOOR + RISE * heightAt(flip ? 0.5 - x / SIZE : 0.5 + x / SIZE, (NEAR_Z - z) / SIZE);

export function makeMountains(look, tier, flip) {
  // Slopes, openness and running water go into a texture at full detail; the mesh can be coarser.
  const px = new Uint8Array(N * N * 4), sun = new THREE.Vector3(...look.sun).normalize(), cell = SIZE / (N - 1), sx = (flip ? -1 : 1) * sun.x;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x0 = Math.max(0, i - 1), x1 = Math.min(N - 1, i + 1), y0 = Math.max(0, j - 1), y1 = Math.min(N - 1, j + 1), gx = (field.h[j * N + x1] - field.h[j * N + x0]) * RISE / ((x1 - x0) * cell), gz = -(field.h[y1 * N + i] - field.h[y0 * N + i]) * RISE / ((y1 - y0) * cell), l = Math.hypot(gx, 1, gz);
    // March towards the sun once, here, instead of in every frame's shadow map.
    let lit = 1; const flat = Math.hypot(sx, sun.z) || 1e-3, dx = sx / flat, dy = -sun.z / flat, climb = sun.y / flat * cell / RISE; for (let r = 1.5; r < 90; r = r * 1.18 + 0.7) { const a = i + dx * r, b = j + dy * r; if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) break; const over = field.h[(b | 0) * N + (a | 0)] - field.h[k] - climb * r; lit = Math.min(lit, 1 - Math.min(1, Math.max(0, over * 26 / Math.sqrt(r) * 4))); }
    px[k * 4] = 127.5 + 127.5 * (flip ? -1 : 1) * -gx / l; px[k * 4 + 1] = 127.5 + 127.5 * -gz / l; px[k * 4 + 2] = field.open[k] * 0.996; px[k * 4 + 3] = Math.round(lit * 127) * 2 + (field.wet[k] > 118 ? 1 : 0);
  }
  const tex = new THREE.DataTexture(px, N, N, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const n = tier.ridge, g = new THREE.PlaneGeometry(SIZE, SIZE, n, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), v = (1 - p.getY(i) / SIZE * 2) / 2, q = v * v * 0.55 + v * 0.45, z = NEAR_Z - (1 - q) * SIZE; p.setXYZ(i, x, mountainY(x, z, flip), z); }
  g.computeBoundingSphere(); const m = new THREE.MeshBasicNodeMaterial({ fog: false }), C = (h) => vec3(color(h));
  m.colorNode = Fn(() => {
    const w = positionWorld, u = vec2(flip ? float(0.5).sub(w.x.div(SIZE)) : w.x.div(SIZE).add(0.5), float(NEAR_Z).sub(w.z).div(SIZE)).toVar(), t = texture(tex, u).toVar(), high = w.y.sub(FLOOR).div(RISE).toVar(), big = noise(w.xz.mul(0.006)).toVar(), mid = noise(w.xz.mul(0.031)).toVar(), fine = noise(vec2(w.x.add(w.z.mul(0.6)).mul(0.035), w.y.mul(0.075))).toVar();
    const nx = t.x.mul(2).sub(1), nz = t.y.mul(2).sub(1), ny = pow(saturate(float(1).sub(nx.mul(nx)).sub(nz.mul(nz))), 0.5), nrm = normalize(vec3(nx.add(fine.r.sub(0.5).mul(0.55)), ny, nz.add(mid.r.sub(0.5).mul(0.55)))).toVar(), steep = float(1).sub(ny).toVar();
    const strata = noise(vec2(w.x.mul(0.004), w.y.mul(0.045).add(big.r.mul(0.6)))).g, rock = mix(C(look.rockDark), C(look.rock), saturate(strata.mul(0.7).add(fine.r.mul(0.6)).sub(0.12)));
    const col = mix(C(look.floor), C(look.slopeGrass), smoothstep(0.02, 0.16, high)).mul(mid.g.mul(0.5).add(0.75)).toVar();
    const wood = smoothstep(0.42, 0.56, big.r.add(mid.r.mul(0.35)).sub(high.mul(0.55)).add(0.08)).mul(smoothstep(0.50, 0.34, high)).mul(smoothstep(0.50, 0.28, steep)).mul(smoothstep(0.015, 0.05, high)); col.assign(mix(col, C(look.forest).mul(noise(w.xz.mul(0.16)).g.mul(1.1).add(0.45)), wood.mul(0.95)));
    col.assign(mix(col, rock, smoothstep(0.20, 0.40, steep.add(high.mul(0.12)).add(fine.r.sub(0.5).mul(0.25)))));
    const snow = smoothstep(look.snowLine, look.snowLine + 0.13, high.add(big.r.sub(0.5).mul(0.28)).add(mid.r.sub(0.5).mul(0.12))).mul(smoothstep(0.56, 0.36, steep.add(fine.r.sub(0.5).mul(0.3)))); col.assign(mix(col, vec3(0.93, 0.96, 1.0), snow));
    const sunlit = max(0, dot(nrm, env.sunDir)).mul(smoothstep(0.05, 0.8, t.w)), sky = nrm.y.mul(0.35).add(0.65).mul(t.z).mul(mix(vec3(1), env.haze, 0.6));
    const out = col.mul(env.sunColor.mul(sunlit).mul(look.sunPower * 0.30).add(sky.mul(look.stars ? 0.20 : 0.56))).add(vec3(0.09, 0.16, 0.26).mul(snow).mul(t.z).mul(look.stars ? 0.12 : 0.35)), v = w.sub(cameraPosition).toVar(), d = length(v);
    // Mist gathers in the valley floor.
    const mist = exp(w.y.sub(FLOOR).mul(-0.050)).mul(smoothstep(70.0, 240.0, d)).mul(noise(w.xz.mul(0.0035).add(vec2(time.mul(0.0012), 0))).r.mul(0.9).add(0.35)); const c = air(out, d, normalize(v)); return vec4(mix(c, mix(env.haze, env.glow, 0.2), saturate(mist)), 1);
  })();
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.tex = tex; return mesh;
}

// ---- the ledge ------------------------------------------------------------------------------------------
const swell = (x, z) => Math.sin(x * 0.11 + 1.3) * 0.5 + Math.sin(x * 0.047 - z * 0.13) * 0.7 + Math.sin(z * 0.31 + x * 0.05) * 0.25;
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const BACK = -15; // where the ledge starts to fall away
// Flat where the game is played; behind it a gentle rise, then the drop into the valley.
export function ledgeY(x, z) {
  const back = ease(-3.2, -9, z), front = ease(3.2, 9, z); let y = back * (0.35 + 0.42 * swell(x, z)) + front * (-0.3 + 0.18 * swell(x + 40, z));
  const edge = BACK + 2.4 * Math.sin(x * 0.09) + 1.2 * Math.sin(x * 0.23 + 2); y -= ease(edge, edge - 34, z) * 70 + Math.max(0, edge - z) * 0.35; return y;
}
export function groundMaterial(look) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), C = (h) => vec3(color(h)), P = positionWorld, kind = look.ground;
  const a = noise(P.xz.mul(0.045)), b = noise(P.xz.mul(0.21)), c = noise(P.xz.mul(0.93)), steep = float(1).sub(normalWorld.y), lane = smoothstep(2.6, 0.5, abs(P.z).add(b.r.mul(2.2)).sub(0.6));
  let col, rough = float(0.95);
  if (kind === 'snow') { col = mix(vec3(0.80, 0.88, 0.98), vec3(0.96, 0.98, 1.0), smoothstep(0.3, 0.7, b.r)); const glint = pow(noise(P.xz.mul(3.1)).g.mul(noise(P.xz.mul(4.7).add(cameraPosition.xz.mul(0.02))).g).mul(2.2), 14.0); m.emissiveNode = env.sunColor.mul(saturate(glint)).mul(0.9); rough = float(0.78); col = mix(col, C(look.rock), smoothstep(0.42, 0.62, steep.add(b.r.mul(0.2)))); }
  else {
    const green = mix(C(look.grass[0]), C(look.grass[1]), saturate(a.r.mul(0.9).add(b.r.mul(0.5)).sub(0.42))).mul(0.44); col = mix(green, C(look.soil).mul(c.r.mul(0.7).add(0.6)), saturate(lane.mul(0.85).add(smoothstep(0.56, 0.72, b.r).mul(0.35))));
    col = mix(col, mix(C(look.rockDark), C(look.rock), c.r), smoothstep(0.26, 0.48, steep.add(b.r.sub(0.5).mul(0.3))));
  }
  m.colorNode = Fn(() => { const v = P.sub(cameraPosition).toVar(); return vec4(col.mul(c.g.mul(0.35).add(0.82)), 1); })(); m.roughnessNode = rough;
  m.normalNode = bump(P.xz.mul(0.35), kind === 'snow' ? 0.22 : 0.5); return m;
}
// Small-scale relief from the shared noise, for surfaces that face mostly up.
export const bump = (p, strength) => Fn(() => { const e = 0.008, h = noise(p).r, hx = noise(p.add(vec2(e, 0))).r, hy = noise(p.add(vec2(0, e))).r; return transformNormalToView(normalize(normalWorld.sub(vec3(hx.sub(h), 0, hy.sub(h)).mul(strength * 6)))); })();

// `drop` lowers the sheet outside a cliff's outline, so no edge of it hangs in the air.
export function makeLedge(look, x0, x1, material, drop = () => 0) {
  // Rows are closer together near the lane, where the camera looks.
  const zs = []; for (let z = 78; z > 24; z -= 4) zs.push(z); for (let z = 24; z > -10; z -= 0.8) zs.push(z); for (let z = -10; z > -60; z -= 2) zs.push(z); const cols = Math.ceil((x1 - x0) / 1.25), pos = [], idx = [];
  for (const z of zs) for (let i = 0; i <= cols; i++) { const x = x0 + (x1 - x0) * i / cols; pos.push(x, ledgeY(x, z) - drop(x, z), z); }
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, material); m.receiveShadow = true; return m;
}

// ---- rock -----------------------------------------------------------------------------------------------
export function rockMaterial(look) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, roughness: 0.92 }), C = (h) => vec3(color(h)), P = positionWorld, side = P.xy.add(vec2(P.z.mul(0.7), P.z.mul(0.2))), a = noise(side.mul(vec2(0.05, 0.11))), b = noise(side.mul(vec2(0.22, 0.34))), up = normalWorld.y;
  const band = noise(vec2(P.x.mul(0.02), P.y.mul(0.16).add(a.r.mul(0.5)))).g; let col = mix(C(look.rockDark), C(look.rock), saturate(band.mul(0.8).add(b.r.mul(0.7)).sub(0.25))).mul(smoothstep(0.0, 0.10, b.a).mul(0.18).add(0.84));
  const top = look.ground === 'snow' ? vec3(0.93, 0.97, 1.0) : mix(C(look.grass[0]), C(look.grass[1]), b.r).mul(0.62); col = mix(col, top, smoothstep(0.60, 0.82, up.add(b.r.sub(0.5).mul(0.35)))); m.colorNode = vec4(col, 1);
  m.normalNode = Fn(() => { const e = 0.01, q = side.mul(vec2(0.16, 0.22)), h = noise(q), hx = noise(q.add(vec2(e, 0))), hy = noise(q.add(vec2(0, e))), f = (t) => t.r.mul(1.25).add(t.g.mul(0.35)).add(smoothstep(0.0, 0.12, t.a).mul(0.07)); return transformNormalToView(normalize(normalWorld.sub(vec3(f(hx).sub(f(h)), f(hy).sub(f(h)), 0).mul(6.0)))); })();
  return m;
}
// A block of rock standing on the given outline: exact where things touch it, broken up everywhere else.
export function makeRock(points, depth, seed, { bottom = null, taper = 0.12 } = {}) {
  const rnd = mulberry(seed), ring = [], pos = [], idx = [], n = points.length / 2; let cy = Infinity, top = -Infinity; for (let i = 0; i < n; i++) { cy = Math.min(cy, points[i * 2 + 1]); top = Math.max(top, points[i * 2 + 1]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = points[i * 2], ay = points[i * 2 + 1], bx = points[j * 2], by = points[j * 2 + 1], k = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.8)); for (let s = 0; s < k; s++) ring.push([ax + (bx - ax) * s / k, ay + (by - ay) * s / k]); }
  const slices = 9, mid = [0, 0]; for (const p of ring) { mid[0] += p[0] / ring.length; mid[1] += p[1] / ring.length; } const wob = ring.map(() => rnd());
  for (let s = 0; s <= slices; s++) { const t = s / slices * 2 - 1, z = t * depth / 2, end = Math.abs(t) > 0.99 ? 0.80 : 1 - 0.07 * t * t; for (let i = 0; i < ring.length; i++) { const [x, y] = ring[i], away = Math.max(0, Math.abs(t) - 0.28), k = 1 - (1 - end) - away * 0.14 * wob[i], ny = y > top - 0.01 ? y - away * 0.25 * wob[(i * 7) % wob.length] : mid[1] + (y - mid[1]) * (y <= cy + 0.01 ? 1 : k); pos.push(mid[0] + (x - mid[0]) * k + away * (wob[(i * 3 + s) % wob.length] - 0.5) * 0.7, bottom !== null && y <= cy + 0.01 ? bottom : ny, z + (wob[(i + s * 5) % wob.length] - 0.5) * 0.35); } }
  const R = ring.length; for (let s = 0; s < slices; s++) for (let i = 0; i < R; i++) { const a = s * R + i, b = s * R + (i + 1) % R, c = a + R, d = b + R; idx.push(a, b, c, b, d, c); }
  for (const s of [0, slices]) { const c = pos.length / 3; pos.push(mid[0], mid[1], (s / slices * 2 - 1) * depth / 2 * 1.06); for (let i = 0; i < R; i++) { const a = s * R + i, b = s * R + (i + 1) % R; if (s) idx.push(c, a, b); else idx.push(c, b, a); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
// A stack rising out of the clouds, wider below than above.
export function makeStack(x0, x1, y, depth, seed) {
  const rnd = mulberry(seed), pos = [], idx = [], R = 22, rows = [0, -0.35, -1.2, -2.6, -4.6, -7.5, -11, -16, -24], cx = (x0 + x1) / 2, w = (x1 - x0) / 2, wob = Array.from({ length: R * 3 }, rnd);
  rows.forEach((dy, r) => { for (let i = 0; i < R; i++) { const a = i / R * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), 0.2), g = r < 1 ? 1 : r < 2 ? 1.04 : 0.97 + 0.17 * (wob[(i * 2 + r * 5) % wob.length] - 0.5) + r * 0.012; pos.push(cx + c * k * w * g, y + dy, s * k * depth / 2 * g); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < R; i++) { const a = r * R + i, b = r * R + (i + 1) % R, c = a + R, d = b + R; idx.push(a, b, c, b, d, c); } const t = pos.length / 3; pos.push(cx, y, 0); for (let i = 0; i < R; i++) idx.push(t, (i + 1) % R, i);
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
