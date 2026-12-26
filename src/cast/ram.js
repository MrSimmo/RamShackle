// One ram: fleece, sculpted head, eyes that look and blink, horns, legs. Built once per kind and shared.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, color, dot, float, length, max, mix, normalize, positionGeometry, positionWorld, pow, saturate, smoothstep, step, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { env } from '../world/sky.js';
import { fleeceMaterial, shellGeometry } from './fleece.js';
import { RAMS } from '../sim/materials.js';

export const BREEDS = {
  bram: { fleece: { kind: 'curl', root: 0x8a4a26, tip: 0xffc795, long: 0.34 }, iris: 0x3f8f5a, horn: 'curl', horns: [0xf0dcae, 0x8a6236], wide: 1.05, tuft: 0, leg: 0x6a3a22, lid: 0x7e4629, brow: 0.3, collar: 1, voice: 1 },
  echo: { fleece: { kind: 'curl', root: 0xb06a18, tip: 0xffd468, long: 0.36, scale: 0.8 }, iris: 0x2e8f7a, horn: 'bud', horns: [0xfff0d2, 0xd9b27c], wide: 0.98, tuft: 0.56, leg: 0xe8cfa4, lid: 0xf0d3a4, brow: 0, voice: 1.6 },
  kid: { fleece: { kind: 'short', root: 0x4a2a16, tip: 0xa8693a, long: 0.12, scale: 1.4 }, iris: 0xffc53a, horn: 'sweep', horns: [0x6e5a48, 0x2e2622], wide: 0.82, tuft: 0, beard: 1, leg: 0x3a2218, lid: 0x7a4a2a, brow: 0.12, slot: 1, voice: 1.25 },
  nimbus: { fleece: { kind: 'storm', root: 0x2c3a5c, tip: 0xc3d0e6, long: 0.40, scale: 0.72 }, iris: 0x62c8ff, horn: 'curl', horns: [0xc7d4ea, 0x6f82ac], wide: 1.02, tuft: 0.56, leg: 0x5a6788, lid: 0x8794ae, brow: 0.35, voice: 0.86 },
  ingot: { fleece: { kind: 'steel', root: 0x24272d, tip: 0xd4dae2, long: 0.24, scale: 1.05 }, iris: 0xff8a30, horn: 'heavy', horns: [0x7e8590, 0x3a3e47], wide: 1.22, tuft: 0.46, leg: 0x2c2f36, lid: 0x3f434c, brow: 0.55, metal: 1, voice: 0.68 },
  umbra: { fleece: { kind: 'void', root: 0x160a2e, tip: 0x2a2140, long: 0.38, scale: 0.85 }, iris: 0xb06bff, horn: 'twist', horns: [0x4a3a70, 0x17102a], wide: 0.92, tuft: 0.5, leg: 0x120d1c, lid: 0x1c1530, brow: 0.3, glow: 1, voice: 0.78 },
};
let heads;
export async function loadHeads() {
  if (heads) return heads; const res = await fetch(new URL('../../assets/data/heads.bin.gz', import.meta.url)), buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let at = 4 + n; heads = {};
  const take = (T, len) => { const size = T.BYTES_PER_ELEMENT * len, a = new T(buf.slice(at, at + size)); at += size; return a; };
  for (const { id, verts, tris } of list) { const p = take(Int16Array, verts * 3), nor = take(Int8Array, verts * 3), col = take(Uint8Array, verts * 3), idx = take(Uint16Array, tris * 3), g = new THREE.BufferGeometry(), lin = new Float32Array(verts * 3), c = new THREE.Color(); for (let i = 0; i < verts; i++) { c.setRGB(col[i * 3] / 255, col[i * 3 + 1] / 255, col[i * 3 + 2] / 255, THREE.SRGBColorSpace); lin.set([c.r, c.g, c.b], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 16000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor, (v) => v / 127), 3)); g.setAttribute('color', new THREE.BufferAttribute(lin, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); heads[id] = g; }
  return heads;
}
// A tube along a curve, with the growth rings a horn has.
function hornGeometry(style, [c0, c1]) {
  const pos = [], nor = [], col = [], idx = [], A = new THREE.Color(c0), B = new THREE.Color(c1), S = { curl: 46, heavy: 54, sweep: 34, bud: 14, twist: 44 }[style], R = 12;
  const path = (t) => { if (style === 'curl' || style === 'heavy') { const k = style === 'heavy' ? 1.16 : 1, a = 1.75 + t * (style === 'heavy' ? 6.7 : 6.1), r = 0.50 * k * (1 - t * 0.58); return [0.46 + t * 0.66 * k + Math.sin(t * 3.14) * 0.12, 0.12 + Math.sin(a) * r * 1.06, 0.10 + Math.cos(a) * r]; } if (style === 'sweep') return [0.19 + t * 0.30, 0.52 + Math.sin(t * 1.9) * 0.92, 0.08 - t * t * 0.95]; if (style === 'twist') return [0.22 + t * 0.50 + Math.cos(t * 13) * 0.07 * t, 0.50 + t * 0.95 + Math.sin(t * 13) * 0.05, -0.12 - t * 0.35 + Math.sin(t * 13) * 0.07 * t]; return [0.27 + t * 0.16, 0.50 + t * 0.52, 0.14 - t * 0.20]; };
  const thick = { curl: 0.195, heavy: 0.235, sweep: 0.125, bud: 0.12, twist: 0.10 }[style];
  for (const side of [-1, 1]) {
    const base = pos.length / 3, up = new THREE.Vector3(0, 0, 1), T = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3();
    for (let i = 0; i <= S; i++) { const t = i / S; P.set(...path(t)); Q.set(...path(Math.min(1, t + 0.01))); if (t > 0.985) { Q.copy(P); P.set(...path(t - 0.01)); T.subVectors(Q, P).normalize(); P.copy(Q); } else T.subVectors(Q, P).normalize(); U.crossVectors(T, up).normalize(); if (i) { U.copy(W).addScaledVector(T, -W.dot(T)).normalize(); } W.copy(U); const V = new THREE.Vector3().crossVectors(T, U), ring = 1 + 0.075 * Math.pow(Math.abs(Math.sin(t * S * 0.42)), 0.6) - 0.05, r = thick * Math.pow(1 - t, 0.62) * ring + 0.006; for (let j = 0; j <= R; j++) { const a = j / R * 6.2832, x = Math.cos(a), y = Math.sin(a) * 0.86, n = U.clone().multiplyScalar(x).addScaledVector(V, y); pos.push((P.x + n.x * r) * side, P.y + n.y * r, P.z + n.z * r); n.normalize(); nor.push(n.x * side, n.y, n.z); const c = A.clone().lerp(B, Math.min(1, t * 1.1)).multiplyScalar(0.62 + 0.42 * Math.pow(Math.abs(Math.sin(t * S * 0.42)), 0.5)); col.push(c.r, c.g, c.b); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const a = base + i * (R + 1) + j, b = a + 1, c = a + R + 1, d = c + 1; if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const look = uniform(new THREE.Vector2()).onObjectUpdate(({ object }, self) => { if (object.userData.look) self.value.copy(object.userData.look); }), alarm = uniform(0).onObjectUpdate(({ object }, self) => { self.value = object.userData.alarm || 0; });
function eyeMaterial(o) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.08, metalness: 0 }), p = positionGeometry, d = vec2(p.x.sub(look.x.mul(0.34)), p.y.sub(look.y.mul(0.30))), r = length(d), front = step(0, p.z), iris = smoothstep(0.66, 0.62, r).mul(front), size = alarm.mul(-0.10).add(0.40), pupil = (o.slot ? smoothstep(0.04, 0.0, max(abs(d.y).sub(0.13), abs(d.x).sub(0.36))) : smoothstep(size, size.sub(0.05), r)).mul(front), C = vec3(color(o.iris));
  const ring = smoothstep(0.50, 0.66, r); let c = mix(vec3(0.93, 0.92, 0.90), mix(C.mul(1.15).add(d.y.mul(-0.5).mul(C)), C.mul(0.22), ring), iris); c = mix(c, vec3(0.012, 0.010, 0.016), pupil);
  const glint = smoothstep(0.17, 0.13, length(vec2(p.x.add(0.24), p.y.sub(0.36)))).mul(front).add(smoothstep(0.08, 0.05, length(vec2(p.x.sub(0.22), p.y.add(0.26)))).mul(front).mul(0.5)); m.colorNode = vec4(c, 1); m.emissiveNode = vec3(glint.mul(1.3)).add(o.glow ? C.mul(iris).mul(pupil.oneMinus()).mul(1.8) : vec3(0)); return m;
}
const kits = new Map();
function kit(kind, tier) {
  const key = kind + tier.shells; if (kits.has(key)) return kits.get(key); const B = BREEDS[kind], skin = new THREE.MeshStandardNodeMaterial({ roughness: B.metal ? 0.42 : 0.68, metalness: B.metal ? 0.75 : 0 }), c = attribute('color', 'vec3'), V = normalize(cameraPosition.sub(positionWorld)); skin.colorNode = vec4(c, 1); skin.emissiveNode = c.mul(env.sunColor).mul(0.05);
  const horn = new THREE.MeshStandardNodeMaterial({ roughness: 0.42, metalness: B.metal ? 0.85 : 0.0 }); horn.colorNode = vec4(c, 1); const flat = (h, r = 0.75) => new THREE.MeshStandardNodeMaterial({ color: h, roughness: r });
  const lid = new THREE.SphereGeometry(1.07, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), leg = new THREE.CylinderGeometry(0.115, 0.095, 0.62, 10).translate(0, -0.31, 0), hoof = new THREE.CylinderGeometry(0.12, 0.145, 0.15, 10).translate(0, -0.66, 0);
  const k = { shell: shellGeometry(tier.shells, tier.order > 1 ? 14 : 10), wool: fleeceMaterial({ ...B.fleece }), head: heads[kind], skin, horn, horns: hornGeometry(B.horn, B.horns), eye: new THREE.SphereGeometry(1, 22, 16), eyes: eyeMaterial(B), lid, lids: flat(B.lid), leg, hoof, legs: flat(B.leg), hooves: flat(0x17121a, 0.4), core: new THREE.SphereGeometry(0.80, 20, 14), coreMat: flat(B.fleece.root, 0.95), band: new THREE.TorusGeometry(0.60, 0.10, 10, 28), felt: flat(0xc4203f, 0.9), chime: new THREE.SphereGeometry(0.17, 16, 12), brass: new THREE.MeshStandardNodeMaterial({ color: 0xffb93a, metalness: 1, roughness: 0.25 }) }; kits.set(key, k); return k;
}
export function forgetKits() { for (const k of kits.values()) for (const m of [k.wool, k.skin, k.horn, k.eyes, k.lids, k.legs, k.hooves, k.coreMat, k.felt, k.brass]) m.dispose(); kits.clear(); }

const v = new THREE.Vector3(), q = new THREE.Quaternion();
export class Ram {
  constructor(kind, tier) {
    const B = this.breed = BREEDS[kind], K = kit(kind, tier), r = this.r = RAMS[kind].r; this.kind = kind; this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); this.body.scale.setScalar(r); const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
    this.wool = mesh(K.shell, K.wool, false); this.wool.frustumCulled = false; this.lag = new THREE.Vector3(); this.wool.userData.lag = this.lag; this.body.add(mesh(K.core, K.coreMat), this.wool);
    this.head = new THREE.Group(); this.head.scale.setScalar(kind === 'echo' ? 0.80 : 0.72); this.neck = new THREE.Group(); this.neck.add(this.head); this.body.add(this.neck); this.head.add(mesh(K.head, K.skin), mesh(K.horns, K.horn));
    this.look = new THREE.Vector2(); this.eyes = []; this.lids = [];
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.27 * B.wide, 0.17, 0.33); e.scale.setScalar(kind === 'echo' ? 0.215 : 0.195); e.rotation.y = s * 0.26; const ball = mesh(K.eye, K.eyes, false), lid = mesh(K.lid, K.lids, false), low = mesh(K.lid, K.lids, false); ball.userData.look = this.look; low.rotation.x = Math.PI; e.add(ball, lid, low); this.head.add(e); this.eyes.push(ball); lid.rotation.order = low.rotation.order = 'ZXY'; this.lids.push([lid, low, s]); }
    if (B.tuft) { this.tuft = mesh(K.shell, K.wool, false); this.tuft.frustumCulled = false; this.tuft.userData.lag = this.lag; this.tuft.scale.set(B.tuft * 0.86, B.tuft * 0.60, B.tuft * 0.8); this.tuft.position.set(0, 0.60, 0.0); this.head.add(this.tuft); }
    if (B.collar) { const band = mesh(K.band, K.felt), bell = mesh(K.chime, K.brass); band.position.set(0, -0.30, -0.36); band.rotation.x = 0.36; bell.position.set(0, -0.86, 0.02); this.head.add(band, bell); }
    if (B.beard) { this.beard = mesh(K.shell, K.wool, false); this.beard.frustumCulled = false; this.beard.userData.lag = this.lag; this.beard.scale.set(0.15, 0.32, 0.15); this.beard.position.set(0, -0.72, 0.66); this.head.add(this.beard); }
    this.legs = []; for (const [x, z] of [[-0.42, 0.30], [0.42, 0.30], [-0.42, -0.30], [0.42, -0.30]]) { const g = new THREE.Group(); g.position.set(x, -0.62, z); g.add(mesh(K.leg, K.legs), mesh(K.hoof, K.hooves)); this.body.add(g); this.legs.push(g); }
    this.time = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.shut = 0; this.stand = 1; this.squash = 0; this.squashV = 0; this.facing = 0.62; this.vel = new THREE.Vector3(); this.iron = 0; this.power = 0; this.dizzy = 0; this.effort = 0; this.gaze = new THREE.Vector2(); this.hop = 0; this.pose(0);
  }
  // `move` is the velocity the wool feels; `tilt` the turn of the whole animal about the viewing axis.
  update(dt, { x, y, z = 0, tilt = 0, vx = 0, vy = 0, stand = 0, gaze = null, scale = 1 }) {
    this.time += dt; const k = 1 - Math.exp(-dt * 9); this.stand += (stand - this.stand) * (1 - Math.exp(-dt * 11)); this.group.position.set(x, y, z); this.body.rotation.z = tilt;
    v.set(vx - this.vel.x, vy - this.vel.y, 0).multiplyScalar(-0.55); v.x -= vx * 0.026; v.y -= vy * 0.026; const c = Math.cos(-tilt), s = Math.sin(-tilt), lx = v.x * c - v.y * s, ly = v.x * s + v.y * c; v.set(lx, ly, 0).clampLength(0, 0.85); this.lag.lerp(v, 1 - Math.exp(-dt * 14)); this.vel.set(vx, vy, 0);
    const a = -170 * this.squash - 13 * this.squashV; this.squashV += a * Math.min(dt, 0.03); this.squash += this.squashV * Math.min(dt, 0.03); this.squash = Math.max(-0.42, Math.min(0.42, this.squash));
    if (gaze) this.gaze.lerp(gaze, k); this.look.copy(this.gaze); if (this.dizzy > 0) { this.dizzy -= dt; this.look.set(Math.cos(this.time * 9) * 0.8, Math.sin(this.time * 9) * 0.8); }
    this.blink -= dt; if (this.blink < 0) { this.blink = 1.6 + Math.random() * 3.6; this.shut = 1; } this.shut = Math.max(0, this.shut - dt * 7); this.scale = scale; this.pose(dt);
  }
  hit(force) { this.squashV -= Math.min(7, force * 0.42); this.shut = 1; }
  pose() {
    const r = this.r * (this.scale ?? 1), q1 = this.squash, breathe = Math.sin(this.time * 2.4) * 0.012 * this.stand; const R = r * 1.14; this.body.scale.set(R * (1 - q1 * 0.55), R * (1 + q1 + breathe), R * (1 - q1 * 0.45)); this.body.position.y = this.stand * r * 0.68 + (q1 < 0 ? q1 * r * 0.5 : 0);
    const bob = Math.sin(this.time * 1.7) * 0.05 * this.stand; this.neck.position.set(0.56, 0.24 + this.stand * 0.10 + bob * 0.4 - this.effort * 0.12, 0.30); this.neck.rotation.set(0, this.facing + bob * 0.8, 0); this.head.rotation.set(0.06 + this.effort * 0.34 - this.stand * 0.05, 0, bob * 0.6);
    const brow = this.breed.brow, sleepy = this.shut > 0 ? Math.sin(Math.min(1, this.shut) * Math.PI) : 0; for (const [up, low, side] of this.lids) { const open = 1 - Math.min(1, sleepy * 1.2 + brow * 0.42 + this.effort * 0.5); up.rotation.set(-open * 1.18 + 0.12, 0, side * (brow * 0.34 + this.effort * 0.42)); low.rotation.set(Math.PI + 1.22 - sleepy * 0.8 - this.effort * 0.35, 0, 0); }
    this.legs.forEach((l, i) => { l.scale.setScalar(0.25 + 0.75 * this.stand); l.position.y = -0.36 - this.stand * 0.30; l.rotation.z = Math.sin(this.time * 14 + (i % 3 ? 0 : Math.PI)) * this.hop * 0.7 * this.stand; });
    for (const o of [this.wool, this.tuft, this.beard]) if (o) { o.userData.iron = this.iron; o.userData.power = this.power; } for (const e of this.eyes) e.userData.alarm = this.effort;
  }
  dispose() { this.group.traverse((o) => { if (o.isMesh) o.dispatchEvent({ type: 'dispose' }); }); this.group.removeFromParent(); }
}
