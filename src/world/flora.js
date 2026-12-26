// Grass, flowers and trees. All instanced; all movement happens on the graphics card.
import * as THREE from 'three/webgpu';
import { Fn, Loop, attribute, cameraPosition, color, cos, cross, dot, exp, float, length, max, mix, normalLocal, normalWorld, normalize, positionGeometry, positionPrevious, positionWorld, pow, saturate, sin, smoothstep, texture, time, transformNormalToView, uniformArray, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry, noise } from '../core/noise.js';
import { air, env } from './sky.js';
import { BACK, ledgeY, mountainY } from './land.js';

// Blasts and hard landings flatten the grass round them: x, z, radius, strength.
export const gusts = uniformArray([0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)));
// Shapes placed in the vertex shader report no motion of their own; the temporal filter would otherwise smear them.
const still = (p, b) => { if (b.needsPreviousData()) positionPrevious.assign(p); return p; };
const wind = (x, z) => noise(vec2(x.mul(0.018).sub(time.mul(0.055)), z.mul(0.018).add(time.mul(0.012))), 0).r.sub(0.36).mul(2.1);
const instanced = (g, n, attrs) => { const q = new THREE.InstancedBufferGeometry(); q.index = g.index; for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); for (const [k, [a, s]] of Object.entries(attrs)) q.setAttribute(k, new THREE.InstancedBufferAttribute(a, s)); q.instanceCount = n; return q; };

export function makeGrass(look, count, { x0 = -26, x1 = 52, clear = () => false } = {}) {
  const blade = new THREE.BufferGeometry(), rows = 4, pos = [], idx = []; for (let i = 0; i <= rows; i++) { const t = i / rows, w = (1 - t * t) * 0.5; if (i < rows) pos.push(-w, t, 0, w, t, 0); else pos.push(0, 1, 0); } for (let i = 0; i < rows - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } idx.push(rows * 2 - 2, rows * 2 - 1, rows * 2);
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setIndex(idx);
  const rnd = mulberry(77), A = new Float32Array(count * 4), B = new Float32Array(count * 4); let n = 0;
  for (let t = 0; t < count * 3 && n < count; t++) {
    const near = rnd(), z = near < 0.46 ? 8 - rnd() * 13 : near < 0.70 ? 8 + rnd() * 14 : near < 0.86 ? 22 + rnd() * 26 : 4 - rnd() * 20, x = x0 + rnd() * (x1 - x0), lane = Math.abs(z) < 2.4; if (z < BACK - 1 || clear(x, z) || (lane && rnd() < 0.72)) continue;
    const clump = 0.55 + 0.75 * (0.5 + 0.5 * Math.sin(x * 0.9 + Math.sin(z * 1.3) * 2) * Math.cos(z * 0.8 + x * 0.3)), h = (lane ? 0.13 : 0.22 + 0.34 * clump) * (0.7 + rnd() * 0.6) * (z > 5 ? 1.15 : 1);
    A.set([x, ledgeY(x, z) - 0.02, z, h], n * 4); B.set([rnd() * 6.283, 0.028 + rnd() * 0.026, rnd(), rnd()], n * 4); n++;
  }
  const g = instanced(blade, n, { iA: [A, 4], iB: [B, 4] }), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.72, metalness: 0 }), a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), C = (h) => vec3(color(h));
  m.positionNode = Fn((q) => {
    const t = positionGeometry.y, s = sin(b.x), c = cos(b.x), w = wind(a.x, a.z).toVar(), bend = vec2(w.mul(0.75).add(0.12).add(b.z.sub(0.5).mul(0.5)), b.w.sub(0.5).mul(0.7)).toVar();
    Loop(3, ({ i }) => { const g1 = gusts.element(i), v = a.xz.sub(g1.xy), d = length(v), k = exp(d.sub(g1.z).mul(0.9).pow(2).negate()).mul(g1.w); bend.addAssign(v.div(max(d, 0.05)).mul(k)); });
    const amt = t.mul(t), side = positionGeometry.x.mul(b.y), drop = float(1).sub(dot(bend, bend).mul(amt).mul(0.22)); return still(vec3(a.x.add(side.mul(c)).add(bend.x.mul(amt).mul(a.w)), a.y.add(t.mul(a.w).mul(max(drop, 0.25))), a.z.add(side.mul(s)).add(bend.y.mul(amt).mul(a.w))).toVar(), q);
  })();
  const t = positionGeometry.y, patch = noise(a.xz.mul(0.045)).r.mul(0.9).add(noise(a.xz.mul(0.21)).r.mul(0.5)).sub(0.3), tint = mix(C(look.grass[0]), C(look.grass[1]), saturate(patch.add(t.mul(0.45)).add(b.z.sub(0.5).mul(0.4)).sub(0.1)));
  const toEye = normalize(positionWorld.sub(cameraPosition)), through = pow(saturate(dot(toEye, env.sunDir)), 3.0).mul(t); // light shining through the blades
  m.colorNode = vec4(tint.mul(t.mul(0.75).add(0.32)), 1); m.emissiveNode = tint.mul(env.sunColor).mul(through.mul(0.9)); m.normalNode = transformNormalToView(normalize(vec3(sin(b.x).mul(0.35), 1, cos(b.x).mul(0.35).add(0.35))));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}

export function makeFlowers(look, count, seed = 3) {
  if (!look.flowers.length || !count) return null;
  const rnd = mulberry(seed), petals = 5, pos = [], tip = [], idx = []; for (let p = 0; p < petals; p++) { const a = p / petals * Math.PI * 2, k = pos.length / 3; pos.push(0, 0, 0, Math.cos(a - 0.42) * 0.75, 0.24, Math.sin(a - 0.42) * 0.75, Math.cos(a) * 1.05, 0.34, Math.sin(a) * 1.05, Math.cos(a + 0.42) * 0.75, 0.24, Math.sin(a + 0.42) * 0.75); tip.push(0, 1, 1, 1); idx.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 1)); g0.setIndex(idx);
  const A = new Float32Array(count * 4), B = new Float32Array(count * 4), c = new THREE.Color(); let n = 0;
  while (n < count) { const patchX = -20 + rnd() * 66, patchZ = 8 - rnd() * 20, k = Math.floor(rnd() * look.flowers.length), many = 3 + Math.floor(rnd() * 9); for (let i = 0; i < many && n < count; i++) { const x = patchX + (rnd() - 0.5) * 3, z = patchZ + (rnd() - 0.5) * 2.4; if (Math.abs(z) < 1.6) continue; c.set(look.flowers[k]); A.set([x, ledgeY(x, z) + 0.24 + rnd() * 0.28, z, 0.075 + rnd() * 0.06], n * 4); B.set([c.r, c.g, c.b, rnd() * 6.28], n * 4); n++; } }
  const g = instanced(g0, n, { iA: [A, 4], iB: [B, 4] }), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), a = attribute('iA', 'vec4'), b = attribute('iB', 'vec4'), t = attribute('tip', 'float');
  m.positionNode = Fn((q) => { const p = positionGeometry, s = sin(b.w), co = cos(b.w), w = wind(a.x, a.z).mul(0.20); return still(vec3(a.x.add(p.x.mul(co).sub(p.z.mul(s)).mul(a.w)).add(w), a.y.add(p.y.add(p.z.mul(0.5)).mul(a.w)), a.z.add(p.x.mul(s).add(p.z.mul(co)).mul(a.w).mul(0.8))).toVar(), q); })();
  m.colorNode = vec4(mix(vec3(1.0, 0.72, 0.12), b.xyz, smoothstep(0.12, 0.45, t)), 1); m.normalNode = transformNormalToView(vec3(0, 0.9, 0.43)); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}

// ---- trees ----------------------------------------------------------------------------------------------
let sprig;
function sprigTexture() {
  if (sprig) return sprig; const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), rnd = mulberry(12); x.lineCap = 'round';
  const twig = (x0, y0, a, len, w, depth) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len; x.strokeStyle = 'rgb(60,60,60)'; x.lineWidth = w; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
    for (let t = 0.04; t < 1; t += 0.6 / len * 2.1) for (const s of [-1, 1]) { const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, n = (10 + rnd() * 5) * (1.08 - t * 0.55), b = a + s * (0.95 + rnd() * 0.3), v = 120 + rnd() * 135 | 0; x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 2.1; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(b) * n, py + Math.sin(b) * n); x.stroke(); }
    if (depth) for (let t = 0.14; t < 0.92; t += 0.13) for (const s of [-1, 1]) twig(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, a + s * 0.72, len * 0.34 * (1.12 - t), w * 0.6, depth - 1);
  };
  twig(4, 64, 0, 232, 4, 1); sprig = new THREE.CanvasTexture(c); sprig.generateMipmaps = true; sprig.minFilter = THREE.LinearMipmapLinearFilter; sprig.anisotropy = 4; return sprig;
}
function treeGeometry(kind) {
  const rnd = mulberry(kind === 'larch' ? 21 : 8), pos = [], nor = [], tex = [], bark = [], idx = [], tall = 1, whorls = kind === 'larch' ? 21 : 25;
  const quad = (o, d, len, w, droop, roll) => { const r = [-d[1], d[0]], k = pos.length / 3, c = Math.cos(roll), q = Math.sin(roll); for (let i = 0; i <= 2; i++) { const t = i / 2, y = o[1] - droop * t * t * len + (kind === 'larch' ? 0.03 * Math.sin(t * 3) : 0); for (const s of [-1, 1]) { pos.push(o[0] + d[0] * len * t + r[0] * s * w * c, y + s * w * q, o[2] + d[1] * len * t + r[1] * s * w * c); nor.push(d[0] * 0.8, 0.55 + 0.25 * s * q, d[1] * 0.8); tex.push(t, s * 0.5 + 0.5); bark.push(0); } } for (let i = 0; i < 2; i++) { const a = k + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  for (let i = 0; i < whorls; i++) { const t = i / (whorls - 1), y = 0.13 + t * 0.83 * tall, reach = (kind === 'larch' ? 0.19 : 0.235) * Math.pow(1 - t, 0.82) + 0.022, n = t > 0.85 ? 4 : 6; for (let k = 0; k < n; k++) { const a = (k + rnd() * 0.5 + i * 0.37) / n * Math.PI * 2, l = reach * (0.80 + rnd() * 0.40), y1 = y + rnd() * 0.03; for (const roll of [0.85, -0.85]) quad([0, y1, 0], [Math.cos(a), Math.sin(a)], l, l * 0.36 + 0.012, (kind === 'larch' ? 0.18 : 0.40) * (1.1 - t * 0.6), roll + (rnd() - 0.5) * 0.4); } }
  const base = pos.length / 3; for (let r = 0; r <= 1; r++) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; pos.push(Math.cos(a) * (0.017 - r * 0.014), r * 0.97, Math.sin(a) * (0.017 - r * 0.014)); nor.push(Math.cos(a), 0, Math.sin(a)); tex.push(0.02, 0.5); bark.push(1); } for (let i = 0; i < 6; i++) { const a = base + i, b = base + (i + 1) % 6; idx.push(a, a + 6, b, b, a + 6, b + 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setAttribute('bark', new THREE.Float32BufferAttribute(bark, 1)); g.setIndex(idx); return g;
}
export function makeTrees(look, places) {
  const n = places.length, A = new Float32Array(n * 4), B = new Float32Array(n * 2); places.forEach((p, i) => { A.set([p.x, p.y, p.z, p.h], i * 4); B.set([p.turn, p.tint], i * 2); });
  const g = instanced(treeGeometry(look.tree), n, { iA: [A, 4], iB: [B, 2] }), m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85, alphaTest: 0.42 }), a = attribute('iA', 'vec4'), b = attribute('iB', 'vec2'), bark = attribute('bark', 'float'), C = (h) => vec3(color(h)), s = sin(b.x), c = cos(b.x), t = texture(sprigTexture(), uv());
  const turn = (v) => vec3(v.x.mul(c).sub(v.z.mul(s)), v.y, v.x.mul(s).add(v.z.mul(c)));
  m.positionNode = Fn((q) => { const p = turn(positionGeometry).toVar(), y = positionGeometry.y, w = wind(a.x, a.z); p.x.addAssign(w.mul(y.mul(y)).mul(0.022).add(sin(time.mul(2.1).add(y.mul(14)).add(b.x.mul(9))).mul(0.0025).mul(bark.oneMinus()))); return still(p.mul(a.w).add(a.xyz).toVar(), q); })();
  const out = length(positionGeometry.xz).mul(4.2), body = mix(C(look.treeColor[0]), C(look.treeColor[1]), saturate(out.mul(0.75).add(b.y.sub(0.5).mul(0.55)).add(t.r.sub(0.55).mul(0.6)))).toVar();
  const leaf = look.tree === 'snowy' ? mix(C(look.treeColor[0]).mul(t.r.add(0.35)), C(look.treeColor[1]), smoothstep(0.34, 0.62, noise(positionGeometry.xz.mul(1.3).add(positionGeometry.y.mul(2.7)).add(b.y)).r.add(out.mul(0.12)))) : body.mul(t.r.mul(0.7).add(0.45));
  m.colorNode = vec4(mix(leaf, vec3(0.17, 0.115, 0.08), bark), 1); m.opacityNode = max(t.a, bark); const through = pow(saturate(dot(normalize(positionWorld.sub(cameraPosition)), env.sunDir)), 4.0); m.emissiveNode = leaf.mul(env.sunColor).mul(through.mul(bark.oneMinus()).mul(0.7)); m.normalNode = transformNormalToView(normalize(turn(normalLocal)));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}
// Thousands of small, plain trees on the far slopes.
export function makeForest(look, count, flip) {
  if (!count) return null; const rnd = mulberry(4), pos = [], idx = [], shade = []; for (let l = 0; l < 3; l++) { const y0 = 0.10 + l * 0.27, y1 = y0 + 0.40, r = 0.21 - l * 0.055, k = pos.length / 3; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + l; pos.push(Math.cos(a) * r, y0, Math.sin(a) * r); shade.push(0.55 + l * 0.12); } pos.push(0, y1, 0); shade.push(1.1); for (let i = 0; i < 6; i++) idx.push(k + i, k + 6, k + (i + 1) % 6); }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 1)); g0.setIndex(idx); const A = new Float32Array(count * 4), T = new Float32Array(count); let n = 0;
  for (let t = 0; t < count * 14 && n < count; t++) { const z = -58 - Math.pow(rnd(), 1.5) * 330, x = (rnd() - 0.5) * (170 - z * 1.25), y = mountainY(x, z, flip), dx = mountainY(x + 4, z, flip) - y, dz = mountainY(x, z - 4, flip) - y, steep = Math.hypot(dx, dz) / 4, clump = Math.sin(x * 0.037 + 1) + Math.sin(z * 0.045 + x * 0.013) + Math.sin(x * 0.11 + z * 0.09) * 0.5; if (y > -78 + 86 || steep > 1.0 || clump < -0.15 + rnd() * 0.7) continue; A.set([x, y - 0.4, z, 4.2 + rnd() * 4.4], n * 4); T[n++] = rnd(); }
  const g = instanced(g0, n, { iA: [A, 4], iT: [T, 1] }), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), a = attribute('iA', 'vec4'), C = (h) => vec3(color(h));
  m.positionNode = Fn((q) => still(positionGeometry.mul(a.w).add(a.xyz).toVar(), q))(); const dark = look.tree === 'snowy' ? mix(C(look.treeColor[0]), C(look.treeColor[1]), attribute('shade', 'float').mul(0.55)) : mix(C(look.treeColor[0]), C(look.treeColor[1]), attribute('iT', 'float').mul(0.55)), side = saturate(positionGeometry.x.mul(env.sunDir.x).add(positionGeometry.z.mul(env.sunDir.z)).mul(3).add(0.5));
  m.colorNode = Fn(() => { const v = positionWorld.sub(cameraPosition).toVar(), d = length(v); return vec4(air(dark.mul(attribute('shade', 'float')).mul(env.sunColor.mul(side.mul(look.sunPower * 0.32)).add(env.haze.mul(look.stars ? 0.22 : 0.42))), d, normalize(v)), 1); })(); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
