// Wool: thin shells round a ball, each keeping only the locks tall enough to reach it.
import * as THREE from 'three/webgpu';
import { Discard, Fn, If, attribute, cameraPosition, color, cross, dot, float, length, max, mix, modelWorldMatrix, normalize, positionGeometry, positionPrevious, positionWorld, pow, saturate, sin, smoothstep, texture, time, transformDirection, transformNormalToView, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry, noise } from '../core/noise.js';
import { env } from '../world/sky.js';

const tiles = {};
// r height of the lock, g light and dark strands, ba the way the surface leans.
function lockTile(kind) {
  if (tiles[kind]) return tiles[kind]; const S = 256, C = kind === 'curl' ? 8 : kind === 'steel' ? 11 : 13, rnd = mulberry(kind.length * 17), jx = [], jy = [], tw = [], ht = [], h = new Float32Array(S * S), g = new Float32Array(S * S);
  for (let i = 0; i < C * C; i++) { jx.push(0.2 + rnd() * 0.6); jy.push(0.2 + rnd() * 0.6); tw.push(rnd() * 6.28); ht.push(0.78 + rnd() * 0.22); }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const cx = i / S * C, cy = j / S * C, xi = Math.floor(cx), yi = Math.floor(cy); let d1 = 9, k1 = 0, dx = 0, dy = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = ((yi + b + C) % C) * C + (xi + a + C) % C, ex = cx - (xi + a + jx[k]), ey = cy - (yi + b + jy[k]), d = Math.hypot(ex, ey); if (d < d1) { d1 = d; k1 = k; dx = ex; dy = ey; } }
    const a = Math.atan2(dy, dx), dome = Math.sqrt(Math.max(0, 1 - Math.pow(d1 / 0.86, 2))), spin = kind === 'curl' ? Math.sin(a + d1 * 15 + tw[k1]) : Math.sin(a * 5 + d1 * 9 + tw[k1]), fine = Math.sin(a * 9 + d1 * 34 + tw[k1] * 3);
    h[j * S + i] = Math.min(1, Math.max(0, (kind === 'curl' ? dome * (0.74 + 0.26 * spin) + 0.05 * fine : dome * (0.62 + 0.24 * spin + 0.14 * fine)) * ht[k1])); g[j * S + i] = 0.5 + 0.30 * spin + 0.20 * fine;
  }
  const px = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = j * S + i, x = h[j * S + (i + 1) % S] - h[j * S + (i + S - 1) % S], y = h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i]; px[k * 4] = h[k] * 255; px[k * 4 + 1] = g[k] * 255; px[k * 4 + 2] = 127.5 - Math.max(-1, Math.min(1, x * 3)) * 127; px[k * 4 + 3] = 127.5 - Math.max(-1, Math.min(1, y * 3)) * 127; }
  const t = new THREE.DataTexture(px, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return (tiles[kind] = t);
}
const cache = new Map();
// A cube blown up into a ball, so the wool pattern has no pinched poles.
export function shellGeometry(shells, n) {
  const key = shells + '/' + n; if (cache.has(key)) return cache.get(key); const pos = [], tex = [], tan = [], idx = [], F = [[[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[1, 0, 0], [0, 0, 1], [0, -1, 0]], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]]];
  F.forEach(([u, v, w], f) => { const k = pos.length / 3; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i / n * 2 - 1, b = j / n * 2 - 1, x = Math.tan(a * 0.7854), y = Math.tan(b * 0.7854), p = [0, 1, 2].map((c) => u[c] * x + v[c] * y + w[c]), l = Math.hypot(...p); pos.push(p[0] / l, p[1] / l, p[2] / l); tex.push(i / n + f * 0.37, j / n + f * 0.61); tan.push(...u); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c); } });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setAttribute('tan', new THREE.Float32BufferAttribute(tan, 3)); g.setIndex(idx);
  g.setAttribute('layer', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1)); g.instanceCount = shells; cache.set(key, g); return g;
}
const own = (key, value) => uniform(value).onObjectUpdate(({ object }, self) => { const v = object.userData[key]; if (v === undefined) return; if (self.value.copy) self.value.copy(v); else self.value = v; });

export function fleeceMaterial(o) {
  const metal = o.kind === 'steel', m = new THREE.MeshStandardNodeMaterial({ metalness: metal ? 0.92 : 0, roughness: metal ? 0.36 : 0.92 }), C = (h) => vec3(color(h)), tile = lockTile(o.kind === 'storm' || o.kind === 'void' ? 'curl' : o.kind), layer = attribute('layer', 'float'), T = attribute('tan', 'vec3');
  const lag = own('lag', new THREE.Vector3()), iron = own('iron', 0), power = own('power', 0), q = uv().mul(o.scale || 1), t = texture(tile, q), long = float(o.long).mul(iron.mul(-0.82).add(1));
  m.positionNode = Fn((b) => { const d = positionGeometry, p = d.mul(float(1.02).sub(o.long).add(iron.mul(o.long * 0.8)).add(long.mul(layer))).add(lag.mul(layer.mul(layer)).mul(long)).add(vec3(0, layer.mul(layer).mul(long).mul(-0.22), 0)).toVar(); if (b.needsPreviousData()) positionPrevious.assign(p); return p; })();
  const reach = t.r.mul(0.92).add(noise(q.mul(2.7)).g.mul(0.16)), N = positionGeometry, B = cross(N, T), lean = t.ba.sub(0.5).mul(2);
  const n = normalize(N.add(T.mul(lean.x).add(B.mul(lean.y)).mul(iron.mul(-0.9).add(1).mul(0.85)))), nW = transformDirection(n, modelWorldMatrix); m.normalNode = transformNormalToView(n);
  const deep = pow(layer, 0.85), strand = t.g.mul(0.35).add(0.72), wool = mix(C(o.root), C(o.tip), saturate(deep.mul(1.05).add(t.g.sub(0.5).mul(0.35)))).mul(strand).mul(deep.mul(0.80).add(0.24)), patch = o.kind === 'short' ? mix(wool, vec3(0.86, 0.76, 0.60).mul(strand), smoothstep(0.10, -0.25, positionGeometry.y.add(noise(positionGeometry.xy.mul(0.3)).r.sub(0.5).mul(0.7)))) : wool, ironed = mix(patch, vec3(0.30, 0.32, 0.36).mul(strand), iron);
  m.colorNode = Fn(() => { Discard(reach.lessThan(layer.mul(0.97)).and(layer.greaterThan(iron.mul(2.0).add(0.06)))); return vec4(ironed, 1); })(); if (metal) m.roughnessNode = mix(float(0.40), float(0.22), iron);
  // Light passing through the outer fibres gives wool its bright edge.
  const V = normalize(cameraPosition.sub(positionWorld)), edge = pow(float(1).sub(saturate(dot(V, nW))), 2.4), back = saturate(dot(V.negate(), env.sunDir).mul(0.6).add(0.55));
  let glow = wool.mul(env.sunColor).mul(edge.mul(back).mul(metal ? 0.15 : 0.85)).add(wool.mul(env.haze).mul(metal ? 0.02 : 0.10));
  if (o.kind === 'storm') { const f = noise(q.mul(0.33).add(vec2(time.mul(0.35), time.mul(-0.21)))).a, flick = pow(saturate(sin(time.mul(7.1)).mul(sin(time.mul(2.3).add(1.0)))), 5.0); glow = glow.add(vec3(0.30, 0.62, 1.7).mul(smoothstep(0.06, 0.0, f)).mul(layer.oneMinus()).mul(flick.mul(1.2).add(0.35).add(power.mul(5)))); }
  if (o.kind === 'void') { const f = noise(q.mul(0.30).add(vec2(time.mul(0.07), time.mul(0.05)))); glow = glow.add(mix(vec3(0.35, 0.06, 1.1), vec3(1.1, 0.2, 0.9), f.r).mul(pow(layer.oneMinus(), 2.0)).mul(f.g.mul(1.1)).mul(power.mul(3.5).add(0.75))); }
  m.emissiveNode = glow; m.side = THREE.FrontSide; return m;
}
