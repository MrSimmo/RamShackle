// Small modelling helpers: many coloured boxes, tubes and turned shapes merged into one mesh.
import * as THREE from 'three/webgpu';
import { abs, attribute, float, normalWorld, positionWorld, saturate, vec2, vec4 } from 'three/tsl';
import { noise } from '../core/noise.js';
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.glow = []; this.idx = []; this.n = 0; this.light = 0; }
  geo(g, tint, matrix) {
    if (matrix) g.applyMatrix4(matrix); const p = g.attributes.position, n = g.attributes.normal, c = new THREE.Color(tint), ix = g.index;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.col.push(c.r, c.g, c.b); this.glow.push(this.light); }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.n); else for (let i = 0; i < p.count; i++) this.idx.push(i + this.n); this.n += p.count; g.dispose(); return this;
  }
  box(x, y, z, sx, sy, sz, tint, ry = 0, rx = 0, rz = 0) { return this.geo(new THREE.BoxGeometry(sx, sy, sz), tint, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); }
  rod(a, b, r, tint, seg = 8, r2 = r) { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), l = D.length(); return this.geo(new THREE.CylinderGeometry(r2, r, l, seg), tint, new THREE.Matrix4().compose(A.addScaledVector(D, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.divideScalar(l)), new THREE.Vector3(1, 1, 1))); }
  ball(x, y, z, r, tint, sy = 1, sx = 1, sz = 1) { return this.geo(new THREE.SphereGeometry(r, 14, 10), tint, new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, sy, sz))); }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1)); g.setIndex(this.idx); return g; }
  mesh(material = built()) { const m = new THREE.Mesh(this.geometry(), material); m.castShadow = m.receiveShadow = true; return m; }
}
export function built({ rough = 0.85, metal = 0, wear = 0.4 } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: metal }), P = positionWorld, N = abs(normalWorld), q = N.y.greaterThan(0.6).select(P.xz, N.x.greaterThan(0.6).select(P.zy, P.xy)), a = noise(q.mul(vec2(0.35, 0.35))), b = noise(q.mul(vec2(0.5, 2.6))), c = attribute('color', 'vec3');
  m.colorNode = vec4(c.mul(a.r.mul(wear).add(b.g.mul(wear)).add(1 - wear)), 1); m.emissiveNode = c.mul(attribute('glow', 'float')); m.roughnessNode = saturate(float(rough).add(b.g.sub(0.5).mul(0.25))); return m;
}
