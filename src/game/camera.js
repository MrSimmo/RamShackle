// Frames the action. Wide screens look side-on. Tall screens swing round behind the crook, so a phone held
// upright still shows the ram and the towers at a useful size.
import * as THREE from 'three/webgpu';
import { fx } from '../core/gfx.js';
const FOV = 24, T = Math.tan(FOV * Math.PI / 360), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Rig {
  constructor() { this.cam = new THREE.PerspectiveCamera(FOV, 1, 1, 2600); this.now = { x: 14, y: 6, w: 34, h: 15, yaw: 0, pitch: 0.055 }; this.want = { ...this.now }; this.speed = 2.6; this.shake = 0; this.t = 0; this.calm = false; this.target = new THREE.Vector3(); this.cover = 0; }
  resize(w, h) { this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.pxHeight = h; }
  get tall() { return clamp((1.25 - this.cam.aspect) / 0.75, 0, 1); }
  // `cover` is the share of the screen's height hidden by the controls along the top.
  // Box to keep in view, in world units.
  frame(x0, x1, y0, y1, { speed = 2.6, yaw = null, pitch = 0.055 } = {}) { const w = this.want; w.x = (x0 + x1) / 2; w.y = (y0 + y1) / 2; w.w = x1 - x0; w.h = y1 - y0; w.yaw = yaw ?? -this.tall * 1.08 - 0.045 * (1 - this.tall); w.pitch = pitch + this.tall * 0.09; this.speed = speed; }
  snap() { Object.assign(this.now, this.want); }
  bump(n) { if (!this.calm) this.shake = Math.min(1, this.shake + n); }
  update(dt) {
    this.t += dt; const n = this.now, w = this.want; for (const k of Object.keys(n)) n[k] = damp(n[k], w[k], this.speed, dt); this.shake *= Math.exp(-dt * 5.5); const a = this.cam.aspect, c = Math.cos(n.yaw), s = Math.sin(n.yaw), across = n.w * Math.abs(c) + 0.7, deep = n.w * Math.abs(s) * 0.5;
    const d = Math.max(across / 2 / (T * a), n.h / (1 - this.cover) / 2 / T) * (1 + 0.04 * Math.abs(s)) + deep * 0.62, sway = this.calm ? 0 : 1, dx = Math.sin(this.t * 0.23) * 0.25 * sway, dy = Math.sin(this.t * 0.31 + 1) * 0.12 * sway, k = this.shake * this.shake * 0.7; this.dist = d;
    const view = 2 * T * d, lift = Math.max(0, n.h / 2 - view / 2 + this.cover * view); this.target.set(n.x + Math.sin(this.t * 47) * k * 0.5, n.y + lift + Math.sin(this.t * 53 + 2) * k * 0.6, 0); const p = this.cam.position; p.set(this.target.x + s * Math.cos(n.pitch) * d + dx, this.target.y + Math.sin(n.pitch) * d + dy, c * Math.cos(n.pitch) * d); p.y = Math.max(p.y, 1.6); this.cam.lookAt(this.target); this.cam.rotateZ(Math.sin(this.t * 41) * k * 0.012); this.cam.updateMatrixWorld(); fx.focus.value = d;
  }
  // World units covered by one screen pixel at the lane.
  get unit() { return 2 * T * this.dist / this.pxHeight; }
  // Where a point on screen meets the plane the game is played on.
  toPlane(px, py, w, h) { const v = V.set(px / w * 2 - 1, 1 - py / h * 2, 0.5).unproject(this.cam).sub(this.cam.position), t = -this.cam.position.z / v.z; return { x: this.cam.position.x + v.x * t, y: this.cam.position.y + v.y * t }; }
  toScreen(x, y, z = 0) { V.set(x, y, z).project(this.cam); return { x: V.x * 0.5 + 0.5, y: 0.5 - V.y * 0.5 }; }
}
const V = new THREE.Vector3();
