// Lightning, wool trails, aiming dots, weather in the air, clover, and the few lights that move.
import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, cameraViewMatrix, color, cos, cross, dot, float, floor, fract, instanceIndex, length, max, mix, mod, normalize, positionGeometry, positionPrevious, positionWorld, pow, saturate, sin, smoothstep, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry } from '../core/noise.js';
import { env } from '../world/sky.js';
const facing = () => [vec3(cameraViewMatrix[0].x, cameraViewMatrix[1].x, cameraViewMatrix[2].x), vec3(cameraViewMatrix[0].y, cameraViewMatrix[1].y, cameraViewMatrix[2].y)];
const quads = (n, attrs) => { const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; for (const k of Object.keys(q.attributes)) g.setAttribute(k, q.attributes[k]); for (const [k, [a, s, dyn]] of Object.entries(attrs)) { const b = new THREE.InstancedBufferAttribute(a, s); if (dyn) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = n; return g; };

export class Bolts {
  constructor() {
    this.max = 6; this.seg = 26; const n = this.max * (this.seg + 1) * 2, idx = []; this.g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.side = new THREE.BufferAttribute(new Float32Array(n * 2), 2); this.pos.setUsage(THREE.DynamicDrawUsage); this.side.setUsage(THREE.DynamicDrawUsage);
    for (let b = 0; b < this.max; b++) for (let i = 0; i < this.seg; i++) { const a = (b * (this.seg + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.g.setAttribute('position', this.pos); this.g.setAttribute('side', this.side); this.g.setIndex(idx);
    // The halo darkens what is behind it, so a bolt still shows against snow.
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false }), s = attribute('side', 'vec2'), core = pow(saturate(abs(s.x).oneMinus()), 5.0), halo = pow(saturate(abs(s.x).oneMinus()), 1.6).mul(0.22); m.colorNode = vec4(mix(vec3(0.35, 0.62, 2.4), vec3(3.2, 3.6, 5.0), core).mul(core.add(halo)).mul(s.y).mul(2.2), 1); m.opacityNode = saturate(core.add(halo.mul(2.6)).mul(s.y)); this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.list = [];
  }
  add(x0, y0, x1, y1, wide = 0.5, life = 0.34) { this.list.push({ x0, y0, x1, y1, wide, life, age: 0 }); if (this.list.length > this.max) this.list.shift(); }
  update(dt) {
    this.mesh.visible = this.list.length > 0; if (!this.list.length) return; const P = this.pos.array, S = this.side.array; P.fill(0); S.fill(0); this.list = this.list.filter((b) => (b.age += dt) < b.life);
    this.list.forEach((b, k) => { const rnd = mulberry((b.age * 28 | 0) * 71 + k * 13 + (b.x0 * 100 | 0)), dx = b.x1 - b.x0, dy = b.y1 - b.y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, bright = Math.pow(1 - b.age / b.life, 1.4) * (0.65 + rnd() * 0.35); let off = 0; for (let i = 0; i <= this.seg; i++) { const t = i / this.seg, a = (k * (this.seg + 1) + i) * 2; off = off * 0.72 + (rnd() - 0.5) * 0.75 * Math.min(1.4, l * 0.16); const o = off * Math.sin(Math.PI * Math.min(1, t * 1.02)), x = b.x0 + dx * t + nx * o, y = b.y0 + dy * t + ny * o; for (const s of [0, 1]) { const w = (s * 2 - 1) * b.wide; P.set([x + nx * w, y + ny * w, 0.35], (a + s) * 3); S.set([s * 2 - 1, bright], (a + s) * 2); } } });
    this.pos.needsUpdate = this.side.needsUpdate = true;
  }
}

// Little tufts of wool: the last throw's path stays in the air, and a dotted line shows where the next would start.
export class Dots {
  constructor(max, tint, { fade = false } = {}) {
    this.max = max; this.a = new Float32Array(max * 4); this.g = quads(max, { iA: [this.a, 4, true] }); const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), a = attribute('iA', 'vec4'), d = length(uv().sub(0.5)).mul(2); this.alpha = uniform(1); this.tint = uniform(new THREE.Color(tint));
    m.positionNode = Fn((b) => { const [r, u] = facing(), p = a.xyz.add(r.mul(positionGeometry.x).add(u.mul(positionGeometry.y)).mul(a.w)).toVar(); if (b.needsPreviousData()) positionPrevious.assign(p); return p; })(); m.colorNode = vec4(mix(vec3(0.05, 0.02, 0.03), this.tint, smoothstep(0.80, 0.66, d)), 1); m.opacityNode = smoothstep(1.0, 0.80, d).mul(mix(float(0.55), float(1), smoothstep(0.80, 0.66, d))).mul(this.alpha); this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 18; this.n = 0; this.g.instanceCount = 0;
  }
  clear() { this.n = 0; this.g.instanceCount = 0; this.mesh.visible = false; }
  add(x, y, size, z = 0) { if (this.n >= this.max) return; this.a.set([x, y, z, size], this.n * 4); this.n++; this.g.instanceCount = this.n; this.g.attributes.iA.needsUpdate = true; this.mesh.visible = true; }
}

const WEATHER = { pollen: { n: 260, size: [0.025, 0.05], fall: -0.05, drift: 0.55, tint: 0xfff3c0, glow: 1.5, sway: 0.6 }, leaves: { n: 170, size: [0.10, 0.17], fall: 0.85, drift: 1.5, tint: 0xf08a24, glow: 0, sway: 1.1, leaf: 1 }, snow: { n: 1500, size: [0.03, 0.075], fall: 1.0, drift: 0.7, tint: 0xffffff, glow: 0.35, sway: 0.5 }, embers: { n: 240, size: [0.025, 0.055], fall: -0.42, drift: 0.3, tint: 0xffa040, glow: 3.2, sway: 0.8 } };
export function makeWeather(look, tier) {
  const W = WEATHER[look.sprites], n = Math.round(W.n * [0.35, 0.6, 1, 1.5][tier.order]), rnd = mulberry(5), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }), r = attribute('iA', 'vec4'), size = mix(float(W.size[0]), float(W.size[1]), r.w), box = vec3(84, 26, 40);
  m.positionNode = Fn((b) => { const t = time.add(r.w.mul(40)), p = fract(r.xyz.add(vec3(t.mul(W.drift).div(box.x), t.mul(-W.fall).mul(r.w.mul(0.6).add(0.7)).div(box.y), 0))).mul(box).add(vec3(-24, -5, -21)).toVar(); p.x.addAssign(sin(t.mul(0.9).add(r.x.mul(40))).mul(W.sway)); p.y.addAssign(cos(t.mul(1.3).add(r.y.mul(40))).mul(W.sway * 0.35)); const [R, U] = facing(), c = positionGeometry, spin = W.leaf ? t.mul(2.2).add(r.x.mul(30)) : float(0), q = vec2(c.x.mul(cos(spin)).sub(c.y.mul(sin(spin))), c.x.mul(sin(spin)).add(c.y.mul(cos(spin)))).mul(W.leaf ? vec2(1, abs(sin(t.mul(3.1).add(r.z.mul(20)))).mul(0.8).add(0.2)) : vec2(1)); p.addAssign(R.mul(q.x).add(U.mul(q.y)).mul(size)); if (b.needsPreviousData()) positionPrevious.assign(p); return p; })();
  const u = uv().sub(0.5).mul(2), d = W.leaf ? length(u.mul(vec2(1, float(1.9).add(u.x.mul(0.7))))) : length(u); m.colorNode = vec4(mix(vec3(color(W.tint)), vec3(color(W.leaf ? 0xc33a16 : W.tint)), r.w).mul(env.sunColor.mul(0.6).add(env.haze.mul(0.4)).add(W.glow)), 1); m.opacityNode = (W.leaf ? smoothstep(1.0, 0.85, d) : smoothstep(1.0, 0.15, d)).mul(W.glow > 1 ? sin(time.mul(1.7).add(r.x.mul(50))).mul(0.4).add(0.6) : float(0.9)); const o = new THREE.Mesh(quads(n, { iA: [a, 4] }), m); o.frustumCulled = false; o.renderOrder = 15; return o;
}

export class Clover {
  constructor() {
    const pos = [], idx = [], nor = [], mid = []; for (let l = 0; l < 4; l++) { const a = l * Math.PI / 2 + 0.785, c = Math.cos(a), s = Math.sin(a), k = pos.length / 3; for (let i = 0; i <= 28; i++) { const t = i / 28 * Math.PI * 2, u = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 17) / 29 * 0.66 + 0.02, v = Math.sin(t) ** 3 * 0.335; pos.push(c * u - s * v, s * u + c * v, 0.05 * Math.sin(t) ** 2); nor.push(0, 0, 1); mid.push(1); } pos.push(c * 0.34, s * 0.34, 0.10); nor.push(0, 0, 1); mid.push(0); for (let i = 0; i < 28; i++) idx.push(k + 29, k + i + 1, k + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 1)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.4 }), e = attribute('mid', 'float'); m.colorNode = vec4(mix(vec3(0.16, 0.62, 0.22), vec3(0.03, 0.34, 0.14), e), 1); m.emissiveNode = mix(vec3(0.20, 0.95, 0.30), vec3(0.85, 1.0, 0.35), smoothstep(0.75, 1.0, e)).mul(sin(time.mul(2.4)).mul(0.12).add(0.55));
    this.group = new THREE.Group(); this.leaf = new THREE.Mesh(g, m); this.leaf.castShadow = true; const hm = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), d = length(uv().sub(0.5)).mul(2); hm.colorNode = vec4(vec3(0.35, 1.0, 0.40).mul(pow(saturate(d.oneMinus()), 2.4).mul(0.40).add(smoothstep(0.06, 0.0, abs(d.sub(0.74))).mul(0.20))), 1); this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), hm); this.halo.position.z = -0.1; this.group.add(this.leaf, this.halo); this.t = 0; this.out = 0;
  }
  set(c) { this.data = c; this.out = c && c.taken ? 1 : 0; this.group.visible = !!c && !c.taken; if (c) this.group.position.set(c.x, c.y, 0); }
  update(dt, camera) { if (!this.data) return; this.t += dt; if (this.data.taken) this.out = Math.min(1, this.out + dt * 3.4); this.group.visible = this.out < 1; const s = (1 + 0.7 * this.out) * (1 - this.out * this.out); this.group.scale.setScalar(Math.max(0.001, s * 1.05)); this.leaf.rotation.set(0, Math.sin(this.t * 1.1) * 0.7 + this.out * 9, Math.sin(this.t * 0.8) * 0.2); this.group.position.y = this.data.y + Math.sin(this.t * 1.7) * 0.12; this.halo.quaternion.copy(camera.quaternion); }
}

// A fixed set of lights that are always there and usually dark: adding a light would recompile every shader.
export class Flares {
  constructor(n = 3) { this.group = new THREE.Group(); this.list = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 24, 1.7); l.userData = { power: 0, decay: 5 }; this.group.add(l); return l; }); this.next = 0; }
  flash(x, y, tint, power, decay = 5, z = 2.2) { const l = this.list[this.next]; this.next = (this.next + 1) % this.list.length; l.position.set(x, y, z); l.color.set(tint); l.userData.power = power; l.userData.decay = decay; }
  update(dt) { for (const l of this.list) { l.userData.power *= Math.exp(-dt * l.userData.decay); l.intensity = l.userData.power < 0.05 ? 0 : l.userData.power; } }
}
