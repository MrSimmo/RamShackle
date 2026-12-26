// Renderer, post-processing chain and dynamic resolution.
import * as THREE from 'three/webgpu';
import {
  Fn, If, Loop, abs, convertToTexture, cos, dot, exp, float, fract, frameId, interleavedGradientNoise, length, luminance, max, min, mix, mrt, normalView, output, packNormalToRGB, pass,
  perspectiveDepthToViewZ, pow, sRGBTransferOETF, sample, saturate, screenCoordinate, sin, smoothstep, sqrt, step, time, uniform, uniformArray, unpackRGBToNormal, uv, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { bloom } from '../../vendor/three/addons/tsl/display/BloomNode.js';
import { ao } from '../../vendor/three/addons/tsl/display/GTAONode.js';
import { taau } from '../../vendor/three/addons/tsl/display/TAAUNode.js';
import { TIERS } from './quality.js';

// What a place or the game can change without rebuilding the chain.
export const fx = {
  exposure: uniform(1), saturation: uniform(1), contrast: uniform(1), vignette: uniform(0.3), bloom: uniform(0.3),
  warm: uniform(new THREE.Vector3(1, 1, 1)), cool: uniform(new THREE.Vector3(1, 1, 1)), occlusion: uniform(new THREE.Vector3(0.22, 0.24, 0.32)),
  sun: uniform(new THREE.Vector3(0.5, 0.5, 0)), shaft: uniform(new THREE.Vector3(1, 1, 1)), // sun's place on screen and how visible it is
  aspect: uniform(1), blur: uniform(1), near: uniform(0.1), far: uniform(2000),
  focus: uniform(40), dof: uniform(1),
  ripples: uniformArray([0, 1, 2, 3].map(() => new THREE.Vector4(0.5, 0.5, 0, 0))), // x, y, radius, strength
  hole: uniform(new THREE.Vector4(0.5, 0.5, 0.1, 0)),                                // Umbra's pull bends the picture
  flash: uniform(new THREE.Vector3(0, 0, 0)), fade: uniform(0),
};

// Compresses only the brightest part, and keeps its hue.
const shoulder = Fn(([c]) => {
  const peak = max(c.r, max(c.g, c.b)).toVar(), start = 0.70, d = 1 - start, np = float(1).sub(float(d * d).div(peak.add(d - start))), g = float(1).sub(float(1).div(peak.sub(np).mul(0.14).add(1)));
  return peak.lessThan(start).select(c, mix(c.mul(np.div(max(peak, 1e-4))), vec3(np), g));
});

export class Gfx {
  constructor(canvas) { this.canvas = canvas; this.dynamicScale = 1; this.nodes = []; this.ghost = mrt({ velocity: vec4(0), normal: vec4(0) }); }
  async init({ forceWebGL = false } = {}) {
    try { this.renderer = new THREE.WebGPURenderer({ canvas: this.canvas, antialias: false, forceWebGL, powerPreference: 'high-performance' }); await this.renderer.init(); } catch (e) { throw new Error('No WebGPU adapter or WebGL 2 context', { cause: e }); }
    this.webgpu = this.renderer.backend.isWebGPUBackend === true; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
  }
  // Tablets have about half the graphics power of a desktop with the same chip, and hands to keep cool.
  setTier(name) { const t = TIERS[name]; this.tierName = name; this.tier = matchMedia('(pointer: coarse)').matches ? { ...t, maxPixels: Math.min(t.maxPixels, 3.4e6) } : t; }
  resize(w, h) {
    this.width = Math.max(1, w); this.height = Math.max(1, h); const t = this.tier; let r = Math.min(devicePixelRatio || 1, t.maxRatio); const px = this.width * this.height * r * r; if (px > t.maxPixels) r *= Math.sqrt(t.maxPixels / px);
    if (!t.taa) r *= this.dynamicScale; // without temporal upscaling, load is shed through the output size
    this.renderer.setPixelRatio(r); this.renderer.setSize(this.width, this.height, false); fx.aspect.value = this.width / this.height; if (this.scenePass && t.taa) this.scenePass.setResolutionScale(t.scale * this.dynamicScale);
  }
  setDynamicScale(s) { if (Math.abs(s - this.dynamicScale) < 0.01) return; this.dynamicScale = s; this.resize(this.width, this.height); }

  build(scene, camera) {
    const t = this.tier, own = (n) => { this.nodes.push(n); return n; }; this.scene = scene; this.camera = camera; if (this.pipeline) { this.pipeline.dispose(); for (const n of this.nodes) n.dispose(); }
    this.nodes = []; this.tame(scene);
    const sp = this.scenePass = own(pass(scene, camera, { samples: t.taa ? 0 : t.msaa }));
    if (t.taa || t.ao) {
      const targets = { output }; if (t.taa) targets.velocity = velocity; if (t.ao) targets.normal = packNormalToRGB(normalView);
      const keep = new THREE.BlendMode(THREE.NormalBlending); sp.setMRT(mrt(targets).setBlendMode('velocity', keep).setBlendMode('normal', keep)); if (t.ao) sp.getTexture('normal').type = THREE.UnsignedByteType;
    }
    if (t.taa) sp.setResolutionScale(t.scale * this.dynamicScale);
    const color = sp.getTextureNode('output'), depth = sp.getTextureNode('depth'), dist = (u) => perspectiveDepthToViewZ(depth.sample(u).r, fx.near, fx.far).negate(); let hdr = color;
    if (t.ao) {
      const n = sp.getTextureNode('normal'), a = own(ao(depth, sample((u) => unpackRGBToNormal(n.sample(u).rgb)), camera)); a.resolutionScale = t.order > 2 ? 1 : 0.5; a.radius.value = 0.9; a.scale.value = 1.1; a.samples.value = t.order > 2 ? 16 : 10; a.useTemporalFiltering = t.taa;
      hdr = vec4(color.rgb.mul(mix(vec3(1), mix(fx.occlusion, vec3(1), a.getTextureNode().r), smoothstep(110.0, 60.0, sp.getViewZNode().negate()))), 1);
    }
    if (t.dof) {
      // Far and very near things soften, so the towers read first. A golden-angle disc before the temporal filter, which averages its noise away.
      const src = own(convertToTexture(hdr)), coc = (d) => saturate(abs(float(1).sub(fx.focus.div(d))).sub(0.18).mul(0.9)).mul(fx.dof), N = t.dof;
      hdr = Fn(() => {
        const u = uv().toVar(), col = src.sample(u).rgb.toVar(), own1 = coc(dist(u)).toVar(), R = own1.mul(0.0034).toVar();
        If(own1.greaterThan(0.03), () => {
          const acc = col.toVar(), w = float(1).toVar(), g = interleavedGradientNoise(screenCoordinate.xy.add(float(frameId.mod(16)).mul(5.588))).toVar();
          Loop(N, ({ i }) => { const f = float(i).add(g), a = f.mul(2.39996), q = u.add(vec2(cos(a), sin(a).mul(fx.aspect)).mul(sqrt(f.div(N)).mul(R))), k = saturate(coc(dist(q)).mul(5.0)).toVar(), s = src.sample(q).rgb.toVar(); k.mulAssign(luminance(s).mul(0.4).add(1.0)); acc.addAssign(min(s, 14.0).mul(k)); w.addAssign(k); });
          col.assign(acc.div(w));
        });
        return vec4(col, 1);
      })();
    }
    if (t.taa) hdr = own(taau(own(convertToTexture(hdr)), depth, sp.getTextureNode('velocity'), camera)).getTextureNode();
    const base = own(convertToTexture(hdr));
    const composed = Fn(() => {
      const u0 = uv().toVar(), u = u0.toVar(), dark = float(1).toVar(), glow = float(0).toVar(), stretch = vec2(fx.aspect, 1);
      // Shockwaves and Umbra bend the picture by moving where each pixel is read from.
      Loop(4, ({ i }) => { const r = fx.ripples.element(i), v = u0.sub(r.xy).mul(stretch), d = length(v), ring = exp(d.sub(r.z).mul(26.0).mul(d.sub(r.z).mul(26.0)).negate()); u.subAssign(v.div(max(d, 1e-4)).div(stretch).mul(ring.mul(r.w))); });
      If(fx.hole.w.greaterThan(0.001), () => { const v = u0.sub(fx.hole.xy).mul(stretch), d = max(length(v), 1e-4).toVar(), k = fx.hole.z.div(d).toVar(), bend = k.mul(k).mul(exp(d.div(fx.hole.z).mul(-0.55))).mul(fx.hole.w); u.subAssign(v.div(stretch).mul(min(bend, 1.4))); dark.assign(mix(float(1), smoothstep(0.30, 0.50, d.div(fx.hole.z)), fx.hole.w)); glow.assign(exp(abs(d.div(fx.hole.z).sub(0.52)).mul(-11.0)).mul(fx.hole.w)); });
      const col = base.sample(u).rgb.toVar(), g = interleavedGradientNoise(screenCoordinate.xy).toVar();
      if (t.blur) { const v0 = sp.getTextureNode('velocity').sample(u).xy.mul(vec2(0.5, -0.5)).mul(0.45).mul(fx.blur), l = length(v0), v = v0.mul(min(1.0, float(0.022).div(max(l, 1e-5)))).toVar(); If(l.greaterThan(0.0014), () => { const acc = col.toVar(); Loop(7, ({ i }) => { acc.addAssign(base.sample(u.add(v.mul(float(i).add(g).div(7.0).sub(0.5)))).rgb); }); col.assign(acc.div(8.0)); }); }
      if (t.shafts) If(fx.sun.z.greaterThan(0.01), () => {
        const to = fx.sun.xy.sub(u), acc = float(0).toVar(), N = t.shafts; Loop(N, ({ i }) => { const f = float(i).add(g).div(N); acc.addAssign(step(0.99999, depth.sample(u.add(to.mul(f.mul(0.94)))).r).mul(f.oneMinus().mul(0.6).add(0.4))); });
        col.addAssign(fx.shaft.mul(acc.div(N)).mul(pow(saturate(length(to.mul(stretch)).mul(0.62).oneMinus()), 2.0)).mul(fx.sun.z).mul(0.36));
      });
      return vec4(col.mul(dark).add(vec3(0.55, 0.22, 1.25).mul(glow.mul(1.6))), 1);
    })();
    let final = composed; if (t.bloom) { const tex = own(convertToTexture(composed)), b = own(bloom(tex, 1, 0.65, 1.0)); final = tex.add(b.mul(fx.bloom)); }
    const graded = Fn(() => {
      const c = uv().sub(0.5).mul(vec2(min(fx.aspect, 1.9), 1)), r = dot(c, c), col = final.rgb.mul(fx.exposure).add(fx.flash).toVar(); col.mulAssign(mix(float(1), smoothstep(1.2, 0.12, r), fx.vignette)); col.assign(shoulder(col));
      const l = luminance(col).toVar(); col.mulAssign(mix(fx.cool, fx.warm, smoothstep(0.03, 0.6, l))); col.assign(max(vec3(0), mix(vec3(l), col, fx.saturation))); col.assign(mix(col, col.mul(col).mul(vec3(3).sub(col.mul(2))), fx.contrast)); col.mulAssign(fx.fade.oneMinus());
      const grain = fract(sin(dot(screenCoordinate.xy.add(fract(time).mul(61.0)), vec2(12.9898, 78.233))).mul(43758.5453)).sub(0.5); return vec4(sRGBTransferOETF(saturate(col)).add(grain.mul(0.009)), 1);
    })();
    this.pipeline = new THREE.RenderPipeline(this.renderer, graded); this.pipeline.outputColorTransform = false;
  }
  // Dust, glass and glows write alpha 0 to the motion and normal targets, which keeps what is behind them there.
  tame(root) { const m = this.tier.taa || this.tier.ao ? this.ghost : null; root.traverse((o) => { if (o.material?.transparent && o.material.mrtNode !== m) { o.material.mrtNode = m; o.material.needsUpdate = true; } }); }
  // Builds every shader ahead of time, including for things out of view, so the first look at something never stutters.
  async compile() {
    this.tame(this.scene); const off = []; this.scene.traverse((o) => { if (o.isMesh && (o.frustumCulled || !o.visible)) { off.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; } });
    try { await this.scenePass.compileAsync(this.renderer); } finally { for (const [o, f, v] of off) { o.frustumCulled = f; o.visible = v; } }
  }
  aimSun(dir, strength = 1) {
    const cam = this.camera, v = (this._v ||= new THREE.Vector3()), f = (this._f ||= new THREE.Vector3()); v.copy(cam.position).addScaledVector(dir, 1000).project(cam); cam.getWorldDirection(f);
    const facing = f.dot(dir), edge = 1 - Math.min(1, Math.max(0, (Math.max(Math.abs(v.x), Math.abs(v.y)) - 1) / 1.1)); fx.sun.value.set(v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, facing > 0.05 ? edge * strength : 0); fx.near.value = cam.near; fx.far.value = cam.far;
  }
  render() { this.pipeline.render(); }
}
