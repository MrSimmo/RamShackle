// Dust, splinters, sparks and snow. Positions are stepped on the graphics card, on WebGPU and WebGL 2 alike.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, attribute, cameraPosition, cameraViewMatrix, color, cos, cross, dot, float, floor, fract, hash, instanceIndex, instancedArray, int, length, max, min, mix, mod, normalize, positionGeometry, saturate, sin, smoothstep, time, uniform, uniformArray, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from '../core/noise.js';
import { env } from '../world/sky.js';

const BURSTS = 10;
export const KIND = { dust: 0, spark: 1, chip: 2, tuft: 3 };
export class Sparks {
  constructor(renderer, count) {
    this.renderer = renderer; this.count = count; this.next = 0; this.queue = []; this.busy = 0; const pos = instancedArray(count, 'vec4'), vel = instancedArray(count, 'vec4'), col = instancedArray(count, 'vec4'), zero = () => Array.from({ length: BURSTS }, () => new THREE.Vector4());
    this.u = { a: uniformArray(zero()), b: uniformArray(zero()), c: uniformArray(zero()), d: uniformArray(zero()), e: uniformArray(zero()) }; this.dt = uniform(0.016); this.salt = uniform(0); this.floor = uniformArray(Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, -99, 0))); const { a, b, c, d, e } = this.u, dt = this.dt;
    // a: first index, how many, life, kind.  b: place, spread.  c: velocity, scatter.  d: colour, size.  e: gravity, drag, upward bias.
    this.step = Fn(() => {
      const P = pos.element(instanceIndex), V = vel.element(instanceIndex), K = col.element(instanceIndex), i = float(instanceIndex), p = P.toVar(), v = V.toVar(), k = K.toVar(), born = float(-1).toVar();
      Loop(BURSTS, ({ i: j }) => { const s = a.element(j), off = mod(i.sub(s.x).add(count), float(count)); If(off.lessThan(s.y), () => { born.assign(float(j)); }); });
      If(born.greaterThan(-0.5), () => {
        const j = int(born), s = a.element(j), at = b.element(j), go = c.element(j), dye = d.element(j), h = (n) => hash(i.mul(1.37).add(this.salt.mul(97.0)).add(n)), th = h(1).mul(6.28318), z = h(2).mul(2).sub(1), q = z.mul(z).oneMinus().sqrt(), dir = vec3(q.mul(cos(th)), z, q.mul(sin(th)).mul(0.7)), speed = h(3).mul(h(4).mul(0.6).add(0.4));
        p.assign(vec4(at.xyz.add(dir.mul(at.w.mul(h(5)))), s.z.mul(h(6).mul(0.65).add(0.35)))); v.assign(vec4(go.xyz.add(dir.mul(go.w.mul(speed))).add(vec3(0, e.element(j).z.mul(h(7)), 0)), s.w.add(h(8).mul(0.9)))); k.assign(vec4(dye.xyz.mul(h(9).mul(0.5).add(0.72)), dye.w.mul(h(10).mul(0.9).add(0.45))));
      }).ElseIf(p.w.greaterThan(0), () => {
        const kind = floor(v.w), g = kind.lessThan(0.5).select(float(-0.4), kind.lessThan(1.5).select(float(11), kind.lessThan(2.5).select(float(17), float(1.6)))), drag = kind.lessThan(0.5).select(float(2.6), kind.lessThan(1.5).select(float(0.9), kind.lessThan(2.5).select(float(0.35), float(2.4))));
        v.y.subAssign(g.mul(dt)); v.xyz.mulAssign(max(0, float(1).sub(drag.mul(dt)))); If(kind.greaterThan(2.5), () => { v.x.addAssign(sin(time.mul(3).add(i)).mul(dt).mul(2.2)); }); p.xyz.addAssign(v.xyz.mul(dt)); p.w.subAssign(dt);
        Loop(5, ({ i: n }) => { const f = this.floor.element(n); If(p.x.greaterThan(f.x).and(p.x.lessThan(f.y)).and(p.y.lessThan(f.z.add(0.03))).and(p.y.greaterThan(f.z.sub(0.7))).and(kind.greaterThan(0.5)), () => { p.y.assign(f.z.add(0.03)); v.y.assign(v.y.abs().mul(0.34)); v.x.mulAssign(0.62); v.z.mulAssign(0.62); }); });
      });
      P.assign(p); V.assign(v); K.assign(k);
    })().compute(count);
    const A = pos.toAttribute(), B = vel.toAttribute(), D = col.toAttribute(), quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; for (const n of Object.keys(quad.attributes)) g.setAttribute(n, quad.attributes[n]); g.instanceCount = count;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fog: false }), kind = floor(B.w).toVarying(), life = saturate(A.w).toVarying(), tint = D.toVarying(), rand = fract(float(instanceIndex).mul(0.7548)).toVarying(), at = uv();
    m.positionNode = Fn(() => {
      const c1 = positionGeometry.xy, right = vec3(cameraViewMatrix[0].x, cameraViewMatrix[1].x, cameraViewMatrix[2].x), up = vec3(cameraViewMatrix[0].y, cameraViewMatrix[1].y, cameraViewMatrix[2].y), on = A.w.greaterThan(0).select(float(1), float(0)), k = floor(B.w), sp = length(B.xyz), dir = B.xyz.div(max(sp, 0.001));
      const grow = k.lessThan(0.5).select(float(2.2).sub(saturate(A.w).mul(1.3)), smoothstep(0, 0.25, A.w)), spin = time.mul(k.lessThan(0.5).select(float(0.3), float(6.0)).mul(fract(float(instanceIndex).mul(0.317)).sub(0.5))).add(float(instanceIndex)), r = vec2(c1.x.mul(cos(spin)).sub(c1.y.mul(sin(spin))), c1.x.mul(sin(spin)).add(c1.y.mul(cos(spin)))).toVar();
      const flat = k.greaterThan(1.5).and(k.lessThan(2.5)); r.assign(flat.select(r.mul(vec2(1, 0.42)), r)); const free = right.mul(r.x).add(up.mul(r.y)), streak = dir.mul(c1.y.mul(sp.mul(0.045).add(1))).add(normalize(cross(dir, cameraPosition.sub(A.xyz)).add(vec3(0.0001))).mul(c1.x.mul(0.30))), isSpark = k.greaterThan(0.5).and(k.lessThan(1.5)); return A.xyz.add(isSpark.select(streak, free).mul(D.w).mul(grow).mul(on));
    })();
    const soft = smoothstep(0.5, 0.06, length(at.sub(0.5))), puff = noise(at.mul(0.23).add(vec2(rand, rand.mul(3.7)))).r, isDust = kind.lessThan(0.5), isSpark = kind.greaterThan(0.5).and(kind.lessThan(1.5)), isChip = kind.greaterThan(1.5).and(kind.lessThan(2.5)), lit = env.haze.mul(0.42).add(env.sunColor.mul(0.62));
    const alpha = isDust.select(soft.mul(smoothstep(0.30, 0.72, puff.add(soft.mul(0.25)))).mul(smoothstep(0, 0.6, life)).mul(0.55), isSpark.select(float(0), isChip.select(float(1), soft.mul(0.85).mul(smoothstep(0, 0.3, life))))), body = tint.xyz.mul(lit).mul(isDust.select(puff.mul(0.7).add(0.6), at.y.mul(0.5).add(0.72)));
    m.colorNode = Fn(() => vec4(isSpark.select(tint.xyz.mul(smoothstep(0.5, 0.0, length(at.sub(0.5))).mul(4.0)).mul(life), body.mul(alpha)), 1))(); m.opacityNode = alpha; m.outputNode = vec4(isSpark.select(tint.xyz.mul(smoothstep(0.5, 0.0, length(at.sub(0.5))).mul(4.0)).mul(life), body.mul(alpha)), alpha);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
  }
  ground(list) { this.floor.array.forEach((v, i) => { const g = list[i]; v.set(g ? g.x0 : 0, g ? g.x1 : 0, g ? g.y : -99, 0); }); }
  burst(kind, { x, y, z = 0, spread = 0.2, vx = 0, vy = 0, vz = 0, scatter = 3, up = 0, n = 20, life = 1, tint = 0xffffff, size = 0.12, power = 1 }) {
    n = Math.max(1, Math.round(n * Math.min(1, 0.28 + this.count / 60000))); const c = tmp.set(tint).multiplyScalar(power); this.queue.push([[0, n, life, kind], [x, y, z, spread], [vx, vy, vz, scatter], [c.r, c.g, c.b, size], [0, 0, up, 0]]); if (this.queue.length > 40) this.queue.shift(); this.busy = Math.max(this.busy, life + 0.5);
  }
  update(dt) {
    const u = this.u; for (let j = 0; j < BURSTS; j++) { const q = this.queue.shift(); if (!q) { u.a.array[j].set(0, 0, 0, 0); continue; } q[0][0] = this.next; this.next = (this.next + q[0][1]) % this.count; [u.a, u.b, u.c, u.d, u.e].forEach((t, i) => t.array[j].set(...q[i])); }
    this.busy -= dt; if (this.busy < -0.2 && !this.queue.length) { this.mesh.visible = false; return; } this.mesh.visible = true; this.dt.value = Math.min(dt, 0.05); this.salt.value = (this.salt.value + 0.6180339) % 53; this.renderer.compute(this.step);
  }
}
const tmp = new THREE.Color();
