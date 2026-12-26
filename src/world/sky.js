// Sky dome (gradient, sun, drifting clouds, stars, aurora) and the reflections made from it.
import * as THREE from 'three/webgpu';
import { Fn, If, Loop, abs, color, dot, exp, float, floor, fract, length, max, mix, normalize, positionLocal, pow, saturate, sin, smoothstep, time, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { noise } from '../core/noise.js';

export const env = { sunDir: uniform(new THREE.Vector3(0, 1, 0)), sunColor: uniform(new THREE.Color(1, 1, 1)), haze: uniform(new THREE.Color(0.7, 0.8, 0.9)), hazeNear: uniform(60), hazeFar: uniform(900), hazeMax: uniform(0.9), glow: uniform(new THREE.Color(1, 0.9, 0.7)), wake: uniform(0) };

// Colour of the air between the eye and something `d` away in direction `dir`.
export const air = Fn(([col, d, dir]) => {
  const t = saturate(d.sub(env.hazeNear).div(env.hazeFar)), k = float(1).sub(exp(t.mul(-2.6))).mul(env.hazeMax), toSun = pow(saturate(dot(dir, env.sunDir).mul(0.5).add(0.5)), 5.0);
  return mix(col, mix(env.haze, env.glow.mul(1.15), toSun.mul(0.7)), k);
});

export function skyColor(look, layers) {
  const C = (h) => vec3(color(h));
  return Fn(([dir]) => {
    const up = dir.y.toVar(), s = dot(dir, env.sunDir).toVar(), h = saturate(up), day = 1 - look.stars;
    const col = mix(C(look.horizon), C(look.zenith), pow(h, 0.52)).toVar();
    col.assign(mix(col, C(look.glow).mul(1.15), pow(saturate(s.mul(0.5).add(0.5)), 7.0).mul(exp(h.mul(-2.6))).mul(0.85)));
    col.addAssign(env.sunColor.mul(pow(saturate(s), 900.0).mul(day ? 9.0 : 0.0).add(pow(saturate(s), 60.0).mul(day ? 0.34 : 0.05))));
    if (look.stars) {
      const g = dir.xz.div(up.add(0.35)).mul(34.0), cell = floor(g), f = fract(g).sub(0.5), rnd = fract(sin(dot(cell, vec2(127.1, 311.7))).mul(43758.55)), off = vec2(fract(rnd.mul(17.3)), fract(rnd.mul(91.7))).sub(0.5).mul(0.7);
      col.addAssign(vec3(0.85, 0.9, 1).mul(smoothstep(0.075, 0.0, length(f.sub(off))).mul(smoothstep(0.62, 1.0, rnd)).mul(sin(time.mul(rnd.mul(3).add(1)).add(rnd.mul(90))).mul(0.3).add(0.9)).mul(smoothstep(0.02, 0.35, up)).mul(2.6)));
      const milky = noise(dir.xy.mul(0.7).add(0.2)).r; col.addAssign(vec3(0.10, 0.09, 0.24).mul(smoothstep(0.35, 0.8, milky)).mul(exp(abs(dir.x.mul(0.8).add(dir.y).sub(0.75)).mul(-4.0))));
      // Curtains of light: thin wandering lines, smeared upwards. They brighten as bells wake the mountain.
      const glow = vec3(0).toVar();
      Loop(9, ({ i }) => {
        const f1 = float(i).div(9.0), p = dir.xz.div(up.add(0.16).add(f1.mul(0.13))).toVar(), w = noise(p.mul(0.09).add(vec2(time.mul(0.004), time.mul(-0.002)))).r, line = noise(vec2(p.x.mul(0.10).add(w.mul(0.9)).add(time.mul(0.003)), p.y.mul(0.05).add(w))).r;
        const band = smoothstep(0.075, 0.0, abs(line.sub(0.5))).mul(noise(p.mul(vec2(0.9, 0.05)).add(time.mul(0.01))).g.mul(1.1).add(0.25)); glow.addAssign(mix(vec3(0.08, 1.0, 0.55), vec3(0.62, 0.16, 1.0), f1).mul(band.mul(f1.oneMinus().mul(0.75).add(0.25))));
      });
      col.addAssign(glow.mul(smoothstep(0.03, 0.22, up)).mul(smoothstep(0.95, 0.4, up)).mul(env.wake.mul(0.12).add(0.085)));
    }
    const cl = up.add(0.09).toVar(), q = dir.xz.div(cl).mul(0.052).add(vec2(time.mul(0.0011), 0)).toVar(), d = float(0).toVar(), dl = float(0).toVar(), a = 0.5; let f = 1, amp = a;
    const toSun = normalize(env.sunDir.xz.add(vec2(1e-4))).mul(0.018);
    for (let i = 0; i < layers; i++) { d.addAssign(noise(q.mul(f).add(i * 0.31), 0).r.mul(amp)); dl.addAssign(noise(q.add(toSun).mul(f).add(i * 0.31), 0).r.mul(amp)); f *= 2.13; amp *= 0.5; }
    const total = 1 - 0.5 ** layers, n = d.div(total), n2 = dl.div(total), lo = 0.63 - look.cover * 0.32, cover = smoothstep(lo, lo + 0.20, n), lit = saturate(n.sub(n2).mul(5.0).add(0.62));
    const cloud = mix(C(look.cloudShade), C(look.cloud).mul(1.12), lit).add(env.sunColor.mul(pow(saturate(s), 10.0)).mul(cover.oneMinus()).mul(day ? 0.55 : 0.05));
    col.assign(mix(col, cloud, cover.mul(smoothstep(0.015, 0.16, up)).mul(0.92)));
    return vec4(col, 1);
  });
}

export function makeSky(look, tier) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }), shade = skyColor(look, tier.clouds); m.colorNode = shade(normalize(positionLocal));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); dome.scale.setScalar(1500); dome.frustumCulled = false; return dome;
}
// Soft image of the sky and ground, so metal and ice have something real to reflect.
export function makeReflections(renderer, look) {
  const scene = new THREE.Scene(), m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false }), sky = skyColor({ ...look }, 3), g = new THREE.Color(look.floor).multiplyScalar(0.55);
  m.colorNode = Fn(() => { const d = normalize(positionLocal).toVar(), below = vec3(g.r, g.g, g.b).mul(max(0.35, float(1).add(d.y.mul(0.8)))); return vec4(mix(below, sky(normalize(vec3(d.x, max(d.y, 0.01), d.z))).rgb.min(9.0), smoothstep(-0.05, 0.03, d.y)), 1); })();
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), m)); const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(scene, 0.02); p.dispose(); m.dispose(); return rt;
}
