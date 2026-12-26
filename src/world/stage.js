// Puts one place together: sun, sky, mountains, the ledge or the rock stacks a level stands on, plants and props.
import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, color, float, length, mix, normalize, positionGeometry, positionLocal, positionPrevious, positionWorld, pow, saturate, dot, smoothstep, time, vec2, vec3, vec4 } from 'three/tsl';
import { mulberry, noise } from '../core/noise.js';
import { fx } from '../core/gfx.js';
import { LOOKS } from './looks.js';
import { air, env, makeReflections, makeSky } from './sky.js';
import { BACK, groundMaterial, ledgeY, makeLedge, makeMountains, makeRock, makeStack, rockMaterial } from './land.js';
import { makeFlowers, makeForest, makeGrass, makeTrees } from './flora.js';
import { LANTERNS, cable, makeProps } from './props.js';
import { makeWeather } from '../fx/effects.js';

const FLIP = { larkrise: false, rustholt: true, hoarfell: false, emberhorn: true };
export class Stage {
  constructor(renderer, scene) { this.renderer = renderer; this.scene = scene; this.root = new THREE.Group(); this.set = new THREE.Group(); scene.add(this.root, this.set); this.sunDir = new THREE.Vector3(); this.wake = 0; }
  load(id, tier) {
    if (this.id === id && this.tier === tier) return; this.unload(); this.id = id; this.tier = tier; const look = this.look = LOOKS[id], R = this.root;
    this.sunDir.set(...look.sun).normalize(); env.sunDir.value.copy(this.sunDir); env.sunColor.value.set(look.sunColor); env.haze.value.set(look.haze); env.glow.value.set(look.glow); env.hazeNear.value = look.hazeNear; env.hazeFar.value = look.hazeFar; env.hazeMax.value = look.hazeMax;
    const sun = this.sun = new THREE.DirectionalLight(look.sunColor, look.sunPower), t = new THREE.Vector3(15, 3, 0); sun.position.copy(t).addScaledVector(this.sunDir, 70); sun.target.position.copy(t); sun.castShadow = true; sun.shadow.mapSize.setScalar(tier.shadow); const c = sun.shadow.camera; c.left = -34; c.right = 34; c.top = 24; c.bottom = -20; c.near = 5; c.far = 150; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
    const fill = new THREE.DirectionalLight(look.fill, look.fillPower); fill.position.set(8, 9, 30); fill.target.position.set(14, 2, 0); R.add(sun, sun.target, fill, fill.target);
    if (id === 'emberhorn') { this.lamps = LANTERNS.slice(0, 2).map(([x, z]) => { const l = new THREE.PointLight(0xffb470, 46, 20, 1.6); l.position.set(x + 0.55, ledgeY(x, z) + 2.2, z + 0.5); R.add(l); return l; }); }
    this.reflections = makeReflections(this.renderer, look); this.scene.environment = this.reflections.texture; this.scene.environmentIntensity = look.env;
    const sky = makeSky(look, tier); R.add(sky); this.mountains = makeMountains(look, tier, FLIP[id]); sky.renderOrder = 9; this.mountains.renderOrder = 8; // drawn last, so covered pixels cost nothing
    R.add(this.mountains); if (id !== 'emberhorn' || tier.order > 1) { const f = makeForest(look, tier.trees, FLIP[id]); if (f) R.add(f); } R.add(id === 'emberhorn' ? cloudSea(look) : mist(look)); R.add(makeWeather(look, tier));
    this.groundMat = groundMaterial(look); this.rockMat = rockMaterial(look);
    fx.exposure.value = look.exposure; fx.saturation.value = look.saturation; fx.contrast.value = look.contrast; fx.warm.value.set(...look.warm); fx.cool.value.set(...look.cool); fx.bloom.value = look.bloom; fx.vignette.value = look.vignette; fx.shaft.value.set(env.sunColor.value.r, env.sunColor.value.g, env.sunColor.value.b); this.solid = null;
  }
  // The ground of one level. Levels on open meadow share theirs; rock stacks differ each time.
  ground(m) {
    const { look, tier, id } = this, flats = m.grounds.filter((b) => b.data.x0 !== undefined), solid = flats.length === 1, key = solid ? 'open' : m.id; clear(this.rocks); this.rocks = new THREE.Group(); this.set.add(this.rocks);
    if (this.solid !== key) {
      clear(this.land); const g = this.land = new THREE.Group(); this.set.add(g); this.solid = key; const x1 = solid ? 92 : 8, x0 = solid ? -62 : -44, rim = (x, z) => (Math.abs(x + 11.47) / 18.53) ** 5 + (Math.abs(z - 3) / 17) ** 5; g.add(makeLedge(look, x0, x1, this.groundMat, solid ? undefined : (x, z) => (x > -11 || Math.abs(z - 3) > 15 ? Math.max(0, rim(x, z) - 0.90) * 30 : 0))); g.children[0].renderOrder = 7; const props = makeProps(id, solid); if (props) g.add(props);
      if (!solid) { const cliff = new THREE.Mesh(makeStack(-30, 7.06, -0.06, 34, 7), this.rockMat); cliff.receiveShadow = cliff.castShadow = true; cliff.position.z = 3; g.add(cliff); }
      const inside = (x) => solid || x < 6.6, snowy = look.ground === 'snow'; if (!snowy) { g.add(makeGrass(look, solid ? tier.grass : tier.grass * 0.4 | 0, { x0: solid ? -26 : -24, x1: solid ? 54 : 6.8, clear: (x, z) => !inside(x) || (!solid && x > -11 && rim(x, z) > 0.86) || (x > 1.3 && x < 2.7 && Math.abs(z) < 0.5) })); const f = solid && makeFlowers(look, [120, 260, 700, 1300][tier.order]); if (f) g.add(f); }
      const rnd = mulberry(31), trees = [], n = Math.round((solid ? 46 : 14) * look.treeDensity); for (let i = 0, tries = 0; i < n && tries < 900; tries++) { const x = solid ? -44 + rnd() * 122 : -40 + rnd() * 30, z = BACK + 3.5 - rnd() * 16, h = 5.5 + rnd() * 6.5, mid = solid && x > 3 && x < 37; if ((mid && (z > BACK - 6.5 || rnd() < 0.55)) || (Math.abs(x + 11.5) < 4.5 && z > -14) || (Math.abs(x - 43) < 5 && z > -14)) continue; trees.push({ x, y: ledgeY(x, z) - 0.25, z, h: mid ? h * 0.8 : h, turn: rnd() * 6.28, tint: rnd() }); i++; } g.add(makeTrees(look, trees));
    }
    m.grounds.forEach((b, i) => { const d = b.data; let geo; if (d.x0 !== undefined) { if (solid || d.x1 <= 7) return; geo = makeStack(d.x0, d.x1, d.y, Math.min(8.5, 4 + (d.x1 - d.x0) * 0.42), i * 17 + 3); } else geo = makeRock(d.points, d.look === 'tower' || d.look === 'mast' || d.look === 'pivot' ? 0.9 : 5.4, i * 13 + 5, { taper: 0 }); const o = new THREE.Mesh(geo, this.rockMat); if (d.look === 'tower') o.position.z = -0.35; o.castShadow = o.receiveShadow = true; this.rocks.add(o); });
    for (const g of m.movers) this.rocks.add(cable(g.data.x0, g.data.x1, g.y));
  }
  // Shadows are the dearest single thing in a frame, so while nothing moves they are redrawn every third frame.
  update(dt, moving = true) { this.beat = ((this.beat || 0) + 1) % 3; this.sun.shadow.needsUpdate = moving || this.beat === 0; env.wake.value += (this.wake - env.wake.value) * (1 - Math.exp(-dt * 0.8)); if (this.lamps) this.lamps.forEach((l, i) => { l.intensity = 40 + Math.sin(performance.now() * 0.009 + i * 2) * 4 + Math.sin(performance.now() * 0.023 + i) * 3; }); }
  unload() { clear(this.land); clear(this.rocks); this.land = this.rocks = null; this.lamps = null; for (const o of [...this.root.children]) { this.root.remove(o); release(o); } if (this.reflections) { this.scene.environment = null; this.reflections.dispose(); this.reflections = null; } this.groundMat?.dispose(); this.rockMat?.dispose(); this.sun?.shadow?.dispose?.(); }
}
// three keeps every mesh it has drawn until the mesh itself says it is finished.
export function release(root) { root.traverse((o) => { if (o.isMesh) { o.dispatchEvent({ type: 'dispose' }); o.geometry.dispose(); o.userData.tex?.dispose(); } }); }
function clear(group) { if (!group) return; group.removeFromParent(); release(group); }

// Night: a floor of cloud below the rock stacks, lit from inside when bells ring.
function cloudSea(look) {
  const g = new THREE.PlaneGeometry(1500, 1100, 150, 110).rotateX(-Math.PI / 2).translate(0, 0, -430), m = new THREE.MeshBasicNodeMaterial({ fog: false }), h = (p) => noise(p.mul(0.0075).add(vec2(time.mul(0.0021), 0)), 0).r.add(noise(p.mul(0.021).sub(vec2(time.mul(0.0032), 0)), 0).r.mul(0.42)), C = (x) => vec3(color(x));
  m.positionNode = Fn((b) => { const p = positionGeometry, q = vec3(p.x, h(p.xz).mul(13).sub(19.5), p.z).toVar(); if (b.needsPreviousData()) positionPrevious.assign(q); return q; })();
  m.colorNode = Fn(() => { const p = positionWorld.xz, e = 3.0, a = h(p), n = normalize(vec3(a.sub(h(p.add(vec2(e, 0)))).mul(13), e * 0.62, a.sub(h(p.add(vec2(0, e)))).mul(13))), v = positionWorld.sub(cameraPosition).toVar(), d = length(v), lit = saturate(dot(n, env.sunDir).mul(0.6).add(0.4)), fine = noise(p.mul(0.055).add(vec2(time.mul(0.006), 0))).g; const c = mix(C(0x1a1c44), C(0x7f8fe0), pow(lit, 1.6).mul(fine.mul(0.4).add(0.8))).mul(a.mul(0.7).add(0.42)).add(vec3(0.05, 0.42, 0.26).mul(env.wake.mul(0.16).add(0.05)).mul(n.y)); return vec4(air(c, d, normalize(v)), 1); })(); const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
// Thin sheets of morning mist hanging over the valley.
function mist(look) {
  const k = new THREE.Group(); for (const [y, z, s] of [[-16, -88, 1], [-6, -170, 1.6], [6, -290, 2.4]]) { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), u = positionLocal.xy.mul(0.0042 / s), n = noise(u.mul(vec2(1, 3.2)).add(vec2(time.mul(0.0016 / s), 0))).r; m.colorNode = vec4(mix(env.haze, env.glow, 0.25), 1); m.opacityNode = smoothstep(0.42, 0.74, n).mul(smoothstep(24 * s, 3 * s, positionLocal.y.abs())).mul(0.55); const o = new THREE.Mesh(new THREE.PlaneGeometry(520 * s, 48 * s), m); o.position.set(10, y, z); o.renderOrder = -5; o.frustumCulled = false; k.add(o); } return k;
}
