// The shepherd's crook that throws the rams: a green ash staff that bends back with the pull and whips forward.
import * as THREE from 'three/webgpu';
import { attribute, float, mix, saturate, smoothstep, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from '../core/noise.js';
import { CROOK } from '../sim/match.js';
const RINGS = 72, SIDES = 12, FOOT = new THREE.Vector3(CROOK.x - 1.02, -0.35, 0);
export class Crook {
  constructor() {
    const n = (RINGS + 1) * (SIDES + 1), g = this.g = new THREE.BufferGeometry(), idx = [], along = new Float32Array(n * 2); this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage); this.nor.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j <= SIDES; j++) { const k = i * (SIDES + 1) + j; along[k * 2] = i / RINGS; along[k * 2 + 1] = j / SIDES; if (i < RINGS && j < SIDES) idx.push(k, k + SIDES + 1, k + 1, k + 1, k + SIDES + 1, k + SIDES + 2); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('along', new THREE.BufferAttribute(along, 2)); g.setIndex(idx);
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), a = attribute('along', 'vec2'), grain = noise(vec2(a.x.mul(1.4), a.y.mul(1.0))), fine = noise(vec2(a.x.mul(3.0), a.y.mul(5.0))), band = (c, w) => smoothstep(w, w * 0.8, a.x.sub(c).abs()), wrap = band(0.55, 0.045).add(band(0.20, 0.035)), brass = band(0.985, 0.02).add(band(0.61, 0.012));
    let c = mix(vec3(0.36, 0.19, 0.085), vec3(0.80, 0.53, 0.28), saturate(grain.r.mul(0.8).add(fine.g.mul(0.5)).sub(0.15))); c = mix(c, vec3(0.55, 0.045, 0.13).mul(a.x.mul(520).sin().mul(0.25).add(0.8)), saturate(wrap)); c = mix(c, vec3(1.0, 0.68, 0.26), saturate(brass)); m.colorNode = vec4(c, 1); m.metalnessNode = saturate(brass); m.roughnessNode = mix(mix(float(0.52), float(0.85), saturate(wrap)), float(0.25), saturate(brass));
    this.mesh = new THREE.Mesh(g, m); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.x = 0; this.y = 0; this.vx = 0; this.vy = 0; this.bend(0, 0);
  }
  hold(dx, dy) { this.x = dx; this.y = dy; this.vx = this.vy = 0; }
  release(power) { this.vx = -this.x * 26 * (0.6 + power * 0.4); this.vy = -this.y * 26 * (0.6 + power * 0.4); }
  // After the throw it springs about its rest position until the energy is gone.
  update(dt, held) { if (!held) { for (let i = 0; i < 4; i++) { const h = Math.min(dt, 0.05) / 4; this.vx += (-this.x * 900 - this.vx * 9) * h; this.vy += (-this.y * 900 - this.vy * 9) * h; this.x += this.vx * h; this.y += this.vy * h; } const l = Math.hypot(this.x, this.y), max = 2.1; if (l > max) { this.x *= max / l; this.y *= max / l; } } this.bend(this.x, this.y); }
  bend(dx, dy) {
    const cx = CROOK.x + dx, cy = CROOK.y + dy, lean = -dx * 0.24 + dy * 0.05, R = 0.92, P = [], at = (a) => new THREE.Vector3(cx + Math.cos(a + lean) * R, cy + Math.sin(a + lean) * R, 0), start = 3.34, end = 0.22, top = at(start), dir = new THREE.Vector3(Math.sin(start + lean), -Math.cos(start + lean), 0);
    const reach = FOOT.distanceTo(top), b1 = FOOT.clone().add(new THREE.Vector3(-0.05, reach * 0.42, 0)), b2 = top.clone().addScaledVector(dir, -reach * 0.33), split = 40; for (let i = 0; i <= split; i++) { const t = i / split, u = 1 - t; P.push(new THREE.Vector3().addScaledVector(FOOT, u * u * u).addScaledVector(b1, 3 * u * u * t).addScaledVector(b2, 3 * u * t * t).addScaledVector(top, t * t * t)); }
    for (let i = 1; i <= RINGS - split; i++) { const t = i / (RINGS - split); P.push(at(start + (end - start) * t)); if (t > 0.82) { const c = (t - 0.82) / 0.18; P[P.length - 1].x += c * c * 0.20; P[P.length - 1].y += c * c * 0.16; } }
    const pos = this.pos.array, nor = this.nor.array; for (let i = 0; i <= RINGS; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(RINGS, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, t = i / RINGS, r = 0.20 - t * 0.075 + (t > 0.97 ? 0.035 : 0) + (Math.abs(t - 0.55) < 0.045 || Math.abs(t - 0.20) < 0.035 ? 0.018 : 0) + Math.sin(t * 40) * 0.004; for (let j = 0; j <= SIDES; j++) { const w = j / SIDES * Math.PI * 2, c = Math.cos(w), s = Math.sin(w), k = (i * (SIDES + 1) + j) * 3, e = i === RINGS ? 0.001 : r; pos[k] = P[i].x + nx * c * e; pos[k + 1] = P[i].y + ny * c * e; pos[k + 2] = -s * e; nor[k] = nx * c; nor[k + 1] = ny * c; nor[k + 2] = -s; } }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
