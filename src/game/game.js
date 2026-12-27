// Runs a level: steps the simulation at its own fixed rate and turns what happens into pictures and sound.
import * as THREE from 'three/webgpu';
import { fx } from '../core/gfx.js';
import { CROOK, canTap, createMatch, launch, shotFrom, tap, tick } from '../sim/match.js';
import { STEP } from '../sim/physics.js';
import { RAMS } from '../sim/materials.js';
import { byId } from '../levels/levels.js';
import { Bodies } from './bodies.js';
import { Ram } from '../cast/ram.js';
import { Bell } from '../cast/bell.js';
import { Crook } from '../cast/crook.js';
import { gusts } from '../world/flora.js';
import { env } from '../world/sky.js';
import { KIND } from '../fx/sparks.js';

const CHIP = { timber: 0x9a6a3c, slate: 0x7d8490, ice: 0xd8f2ff, iron: 0x50555f, bale: 0xe0b64c, cheese: 0xffc648, charge: 0xc22a20 }, DUST = { timber: 0xc9b190, slate: 0xaeb2b8, ice: 0xeaf7ff, bale: 0xecd9a0, cheese: 0xf2dca0, charge: 0x8d8079, iron: 0x9a9a9a }, WOOL = { bram: 0xffcfa2, echo: 0xffd468, kid: 0xb07a4a, nimbus: 0xc3d0e6, ingot: 0xb8c0cc, umbra: 0x4a3a70 }, SEAT = { x: CROOK.x, y: CROOK.y };
const len = (o) => Math.hypot(o.x, o.y);

export class Game {
  constructor({ gfx, scene, rig, stage, sparks, bolts, dots, trail, clover, flares, audio, ui, store }) {
    Object.assign(this, { gfx, scene, rig, stage, sparks, bolts, dots, trail, clover, flares, audio, ui, store }); this.crook = new Crook(); scene.add(this.crook.mesh); this.bodies = null; this.m = null; this.rams = new Map(); this.queue = []; this.leaving = []; this.bells = new Map(); this.ropes = new Map(); this.cars = new Map(); this.pull = null; this.acc = 0; this.slow = 1; this.slowFor = 0; this.freeze = 0; this.paused = false; this.time = 0; this.ripples = []; this.pullers = new Map(); this.ended = 0; this.kb = { a: 0.55, p: 0.8, on: false }; this.ropeMat = new THREE.MeshStandardNodeMaterial({ color: 0x8a6a42, roughness: 0.9 }); this.ropeGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 7); this.gust = 0;
  }
  // A new picture quality rebuilds everything seen, round the same match: nothing the player has done is lost.
  setTier(tier) { this.tier = tier; this.bodies = null; if (this.m) this.load(this.level.id, true, this.m); }
  load(id, keepCamera = false, going = null) {
    const l = this.level = byId(id), placeId = l.place; this.clear(); this.stage.load(placeId, this.tier); if (!this.bodies || this.bodies.place !== placeId || this.bodies.tier !== this.tier) { if (this.bodies) { this.bodies.group.removeFromParent(); this.bodies.group.traverse((o) => { if (o.isMesh) { o.dispatchEvent({ type: 'dispose' }); o.geometry.dispose(); o.material.dispose(); } }); } this.bodies = new Bodies(this.stage.look, this.tier, placeId); this.bodies.place = placeId; this.bodies.tier = this.tier; this.scene.add(this.bodies.group); this.fresh = true; }
    const m = this.m = going || createMatch(l); if (!going) m.events.length = 0; this.stage.ground(m); this.sparks.ground(m.grounds.filter((b) => b.data.x0 !== undefined).map((b) => b.data)); this.stage.wake = m.bells.filter((b) => b.data.rung).length / m.bells.length; for (const b of m.bells) { const o = new Bell(b.data.size); if (b.data.rung) o.gold = o.want = 1; this.scene.add(o.group); this.bells.set(b.id, o); }
    this.queue = m.queue.map((kind, i) => { const r = new Ram(kind, this.tier); this.scene.add(r.group); r.at = this.spot(i); return r; }); this.clover.set(m.clover); this.trail.clear(); this.dots.clear(); this.crook.hold(0, 0); this.crook.bend(0, 0); this.pull = null; this.acc = 0; this.slow = 1; this.slowTo = 1; this.slowFor = 0; this.freeze = 0; this.kb.on = false; this.gfx.tame(this.scene);
    if (going) { this.intro = 0; this.sync(0); return; }
    this.ended = 0; this.seated = 0; this.before = null; this.saved = null; this.hero = null; this.follow = null; this.bounds();
    if (!keepCamera) { this.intro = 2.3; const b = this.box; this.rig.frame(b.x0 - 1, b.x1 + 1, -0.6, b.y1 + 0.5, {}); this.rig.snap(); } else { this.intro = 0; } this.sync(0); this.gfx.tame(this.scene);
  }
  clear() { for (const r of [...this.rams.values(), ...this.queue, ...this.leaving]) r.dispose(); for (const b of this.bells.values()) b.dispose(); for (const r of this.ropes.values()) { r.dispatchEvent({ type: 'dispose' }); r.removeFromParent(); } for (const c of this.cars.values()) { c.traverse((q) => { if (q.isMesh) { q.dispatchEvent({ type: 'dispose' }); q.geometry.dispose(); } }); c.removeFromParent(); } this.cars.clear(); this.rams.clear(); this.queue = []; this.leaving = []; this.bells.clear(); this.ropes.clear(); this.bodies?.clear(); this.bolts.list.length = 0; this.ripples.length = 0; this.pullers.clear(); fx.hole.value.w = 0; fx.flash.value.set(0, 0, 0); this.m = null; }
  bounds() { let x0 = 99, x1 = -99, y1 = 0, y0 = 0; for (const b of this.m.world.bodies) { if (b.kind === 'static' && b.data.x0 !== undefined) { if (b.data.x0 > 7) { x0 = Math.min(x0, b.data.x0); x1 = Math.max(x1, b.data.x1); y0 = Math.min(y0, b.data.y); } continue; } if (b.maxX > 70) continue; x0 = Math.min(x0, b.minX); x1 = Math.max(x1, b.maxX); y1 = Math.max(y1, b.maxY); } for (const g of this.m.movers) { x0 = Math.min(x0, g.data.x0 - 1.5); x1 = Math.max(x1, g.data.x1 + 1.5); } const c = this.m.clover; if (c) { x1 = Math.max(x1, c.x + 1); y1 = Math.max(y1, c.y + 0.9); y0 = Math.min(y0, c.y - 0.6); } this.box = { x0, x1, y0, y1: Math.max(y1, 5) }; }
  spot(i) { return { x: CROOK.x - 2.9 - i * 1.6 - (i % 2) * 0.15, z: i % 2 ? 1.25 : 0.25 }; }
  // Keeps the whole field in view, crook included.
  overview(speed = 2.2) { const b = this.box, tall = this.rig.tall, room = 0.45 + tall * 0.35; this.rig.frame(-1.7 + tall * 1.4, b.x1 + 1.2, Math.min(-1.0, b.y0 - 1.2) - room, Math.max(b.y1 + 1.4, 9.2) + tall * 1.5, { speed }); }

  // ---- the title ----
  loadTitle(level) {
    this.clear(); this.level = level; this.stage.load('larkrise', this.tier); if (!this.bodies || this.bodies.place !== 'larkrise' || this.bodies.tier !== this.tier) { if (this.bodies) { this.bodies.group.removeFromParent(); this.bodies.group.traverse((o) => { if (o.isMesh) { o.dispatchEvent({ type: 'dispose' }); o.geometry.dispose(); o.material.dispose(); } }); } this.bodies = new Bodies(this.stage.look, this.tier, 'larkrise'); this.bodies.place = 'larkrise'; this.bodies.tier = this.tier; this.scene.add(this.bodies.group); }
    const m = this.m = createMatch(level); m.events.length = 0; this.stage.ground(m); this.sparks.ground(m.grounds.map((b) => b.data)); this.clover.set(null); this.clover.group.visible = false; this.trail.clear(); this.dots.clear(); this.crook.hold(0, 0); this.crook.bend(0, 0); this.pull = null; this.acc = 0; this.slow = 1; this.paused = false; this.charging = 0; this.hero = null; this.follow = null;
    this.queue = Object.keys(RAMS).map((kind, i) => { const r = new Ram(kind, this.tier); this.scene.add(r.group); r.at = innerWidth < innerHeight ? { x: 5.2 + i * 2.7, z: 5 + (i % 2) * 5 } : { x: 10.6 + i * 3.05, z: 8 + (i % 2) * 4.5 }; r.facing = 0.4 - (i - 2.5) * 0.13; return r; }); this.bodies.sync(m.world, 1); this.gfx.tame(this.scene);
  }
  chargeTitle() { if (this.charging) return; this.charging = 1; const b = launch(this.m, -3, 0.1), r = this.queue.shift(); this.rams.set(b.id, r); b.data.punch = 1; this.follow = b.id; this.crook.release(1); this.audio.launch(1, 1); for (const q of this.queue) q.joy = 3; }
  updateTitle(dt, topple) {
    this.time += dt; const m = this.m; if (this.charging) { this.acc += dt; let n = 0; while (this.acc >= STEP && n++ < 14) { tick(m); if (this.hitAt !== undefined && this.charging > 1) topple(m, this.hitAt, STEP); this.bodies.record(m.world); this.acc -= STEP; } for (const e of m.events.splice(0)) { if (e.type === 'knock' && this.charging === 1) { this.charging = 2; this.hitAt = e.x; this.audio.smash('timber', 1.5, 14); this.rig.bump(0.6); } if (e.type === 'hit' || e.type === 'break' || e.type === 'knock') this['on_' + e.type]?.(e); } }
    this.bodies.sync(m.world, Math.min(1, this.acc / STEP)); for (const b of m.world.bodies) if (b.data.type === 'ram') { const r = this.rams.get(b.id); if (r) r.update(dt, { x: b.x, y: b.y, tilt: b.data.touched < 0 ? 0 : b.angle, vx: b.vx, vy: b.vy, stand: 0 }); }
    const mouse = this.mouse || G.set(0, 0.1); this.queue.forEach((r, i) => { r.joy = Math.max(0, (r.joy || 0) - dt); const j = r.joy > 0 ? Math.abs(Math.sin((this.time + i * 0.17) * 8.5)) * 0.7 : Math.max(0, Math.sin(this.time * 0.8 + i * 2.1) - 0.93) * 6 * Math.abs(Math.sin(this.time * 9)); r.hop = j; r.update(dt, { x: r.at.x, y: RAMS[r.kind].r + j, z: r.at.z, stand: 1, gaze: mouse }); }); this.crook.update(dt, false); this.dents(dt);
  }

  // ---- what the player does ----
  aiming() { return !!this.pull; }
  get moving() { return !!this.pull || this.leaving.length > 0 || this.seated < 1 || this.m?.phase === 'busy' || this.m?.movers.length > 0 || !!this.m?.world.bodies.some((b) => b.awake && b.kind === 'dynamic'); }
  get ready() { return !!this.m && this.m.phase === 'ready' && this.queue.length > 0 && !this.paused && this.seated > 0.6; }
  down(x, y, w, h) { if (!this.m || this.paused) return; this.intro = 0; if (this.m.phase === 'busy') { const p = this.rig.toPlane(x, y, w, h); this.tapAt(p.x, p.y); return; } if (this.m.phase === 'ready' && this.queue.length) { this.pull = { x: 0, y: 0 }; this.kb.on = false; this.audio.grab(); } }
  drag(dx, dy) { if (!this.pull || this.kb.on) return; const u = Math.max(this.rig.unit, 0.022) * 1.05, x = dx * u, y = -dy * u, l = Math.hypot(x, y), k = l > CROOK.pull ? CROOK.pull / l : 1; this.pull = { x: Math.min(0.6, x * k), y: y * k }; }
  up() { if (!this.pull || this.kb.on) return; const p = this.pull; this.pull = null; if (this.ready) this.throwRam(p.x, p.y); }
  cancel() { if (!this.kb.on) this.pull = null; }
  tapAt(x, y) { if (this.m && this.m.phase === 'busy' && canTap(this.m) && tap(this.m, x, y)) { this.ui.did('tap'); return true; } return false; }
  key(code) { if (!this.m || this.paused) return false; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) { if (this.m.phase === 'ready') { this.intro = 0; this.kb.on = true; this.aimKeys(0); } return true; } if (code === 'Space' || code === 'Enter') { if (this.m.phase === 'busy') { const r = this.m.flock[this.m.flock.length - 1], near = r && this.m.bells.filter((b) => !b.data.rung).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0]; this.tapAt(near ? near.x : 99, near ? near.y : 0); } else if (this.ready) { if (!this.kb.on) { this.kb.on = true; this.aimKeys(0); } else { const p = this.pull; this.kb.on = false; this.pull = null; if (p) this.throwRam(p.x, p.y); } } return true; } return false; }
  aimKeys(dt, keys) { const k = this.kb; if (keys) { const f = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.25 : 1; k.a += ((keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0)) * dt * 0.6 * f; k.p += ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * dt * 0.45 * f; } k.a = Math.min(1.5, Math.max(-0.35, k.a)); k.p = Math.min(1, Math.max(0.2, k.p)); this.pull = { x: -Math.cos(k.a) * CROOK.pull * k.p, y: -Math.sin(k.a) * CROOK.pull * k.p }; }
  throwRam(dx, dy) {
    const b = launch(this.m, dx, dy); if (!b) return; const r = this.queue.shift(), s = shotFrom(dx, dy); this.rams.set(b.id, r); r.effort = 0; r.px = b.x; r.py = b.y; r.seen = b.id; this.follow = b.id; this.crook.release(s.power); this.trail.clear(); this.trailAt = 0; this.dots.clear(); this.audio.launch(s.power, r.breed.voice); this.puff(b.x, b.y, r.kind, 14, 2.4); this.rig.bump(0.10 * s.power); this.seated = 0; this.ui.did('launch'); this.ui.flock(this.m); this.store.count('throws');
  }

  // ---- every frame ----
  update(real, keys) {
    this.time += real; if (!this.m) return; const m = this.m; if (this.paused) { this.sync(0); return; }
    if (this.kb.on && m.phase === 'ready') this.aimKeys(real, keys);
    if (this.freeze > 0) this.freeze -= real; else { if (this.slowFor > 0) { this.slowFor -= real; if (this.slowFor <= 0) this.slowTo = 1; } this.slow += ((this.slowTo ?? 1) - this.slow) * (1 - Math.exp(-real * 9)); this.acc += Math.min(real, 0.1) * this.slow; let n = 0; while (this.acc >= STEP && n++ < 14) { tick(m); this.bodies.record(m.world); this.acc -= STEP; for (const r of this.rams.values()) r.old = null; } if (n >= 14) this.acc = 0; }
    const dt = real * (this.freeze > 0 ? 0.05 : this.slow); this.happen(); this.sync(dt); this.view(real); this.tell(real);
  }
  sync(dt) {
    const m = this.m, a = Math.min(1, this.acc / STEP); this.bodies.sync(m.world, a); const bodies = m.world.bodies;
    for (const b of bodies) {
      if (b.data.type === 'bell') { const o = this.bells.get(b.id); if (o) o.update(dt, b.x + b.vx * this.acc, b.y + b.vy * this.acc, b.angle, b.w); }
      if (b.data.type === 'gondola') this.car(b);
      if (b.data.type === 'ram') { let r = this.rams.get(b.id); if (!r) { r = new Ram(b.data.kind, this.tier); this.scene.add(r.group); this.rams.set(b.id, r); this.gfx.tame(r.group); } const v = Math.hypot(b.vx, b.vy), fly = b.data.touched < 0; r.iron = b.data.mode === 'iron' ? Math.min(1, r.iron + dt * 9) : r.iron; r.power = Math.max(b.data.mode === 'pull' ? 1 : 0, r.power - dt * 2); r.effort += ((b.data.mode === 'charge' ? 1 : 0) - r.effort) * Math.min(1, dt * 12); r.facing = fly ? 1.0 : 0.72; r.update(dt, { x: b.x + b.vx * this.acc, y: b.y + b.vy * this.acc, tilt: fly && b.data.mode !== 'pull' ? Math.atan2(b.vy, b.vx) * 0.75 : b.angle, vx: b.vx, vy: b.vy, stand: 0, gaze: fly ? G.set(0.15, v > 1 ? b.vy / v * 0.5 : 0) : null }); if (fly && b.data.shot === m.used) { this.trailAt -= dt; if (this.trailAt <= 0) { this.trailAt = 0.055; this.trail.add(b.x, b.y, 0.10 + (this.trail.n % 3) * 0.035, -0.02); } } }
    }
    for (const [id, r] of this.rams) if (!bodies.some((b) => b.id === id) && !this.leaving.includes(r)) { this.rams.delete(id); r.dispose(); }
    this.waiting(dt); this.gone(dt); this.crookAndRam(dt); this.strings(); this.clover.update(dt, this.rig.cam); this.dents(dt);
  }
  // The next ram sits in the crook; the rest wait their turn and watch.
  crookAndRam(dt) {
    const m = this.m, r = this.queue[0], loaded = r && (m.phase === 'ready' || m.used === 0) && m.phase !== 'won' && m.phase !== 'lost', p = this.pull; if (loaded) this.seated = Math.min(1, this.seated + dt * 2.6 + (dt === 0 ? 0 : 0.001)); const held = !!p && loaded; if (held) { this.crook.hold(p.x, p.y); } this.crook.update(dt, held);
    if (loaded && r) { const t = this.seated, e = t * t * (3 - 2 * t), s = r.from || (r.from = { ...r.at }), sx = SEAT.x + this.crook.x, sy = SEAT.y + this.crook.y, x = s.x + (sx - s.x) * e, y = (RAMS[r.kind].r) * (1 - e) + sy * e + Math.sin(e * Math.PI) * 1.5, z = s.z * (1 - e); const l = held ? len(p) / CROOK.pull : 0; r.effort += ((held ? l * 0.7 : 0) - r.effort) * Math.min(1, dt * 10); r.facing = 0.72 + l * 0.2; r.update(dt, { x, y, z, tilt: held ? -p.x * 0.05 + Math.atan2(-p.y, -p.x || 1e-3) * 0.35 * l : Math.sin(this.time * 1.3) * 0.03, stand: 1 - e, gaze: G.set(0.35, held ? 0.3 : 0.1) }); }
    if (held) { const s = shotFrom(p.x, p.y); this.dots.clear(); if (s.power >= 0.12) { const long = m.id.startsWith('larkrise') ? 17 : 12; for (let i = 1; i <= long; i++) { const t = i * 0.062; this.dots.add(s.x + s.vx * t, s.y + s.vy * t - m.world.gravity * t * t / 2, 0.34 * (1 - i / (long + 6))); } } this.audio.stretch(s.power); } else { this.dots.clear(); this.audio.stretch(0); }
  }
  waiting(dt) { const m = this.m, first = m.phase === 'ready' || m.used === 0 ? 1 : 0; this.queue.forEach((r, i) => { if (i < first && m.phase !== 'won') return; const s = this.spot(i - first + (first ? 0 : 0)), k = 1 - Math.exp(-dt * 4.5), move = Math.abs(s.x - r.at.x); r.at.x += (s.x - r.at.x) * k; r.at.z += (s.z - r.at.z) * k; r.from = { ...r.at }; r.hop = Math.min(1, move * 2) + (r.joy > 0 ? 0.6 : 0); r.joy = Math.max(0, (r.joy || 0) - dt); const j = r.joy > 0 ? Math.abs(Math.sin((this.time + i * 0.19) * 8.5)) * 0.75 : move > 0.05 ? Math.abs(Math.sin(this.time * 13 + i)) * 0.18 : 0; r.facing = 0.62 + Math.sin(this.time * 0.4 + i * 2) * 0.25; const f = this.follow && this.rams.get(this.follow); r.update(dt, { x: r.at.x, y: RAMS[r.kind].r + j, z: r.at.z, stand: 1, gaze: f ? G.set(0.6, Math.max(-0.4, Math.min(0.7, (f.group.position.y - 2) / 8))) : G.set(Math.sin(this.time * 0.5 + i) * 0.5, 0) }); }); }
  // A ram that has done its bit gets up, shakes and hops off towards the player.
  gone(dt) { this.leaving = this.leaving.filter((r) => { r.t += dt; const t = r.t, up = Math.min(1, t * 2.4), hop = Math.max(0, t - 0.75), x = r.ox - hop * 2.1, z = hop * 5.6, floor = r.oy; r.hop = hop > 0 ? 1 : 0; r.facing = 0.3 - Math.min(1, hop * 2) * 1.0; r.update(dt, { x, y: floor + Math.abs(Math.sin(hop * 7.5)) * 0.8, z, tilt: r.tilt0 * (1 - up) + (t < 0.75 ? Math.sin(t * 40) * 0.12 * (1 - t) : 0), stand: up, scale: Math.max(0.01, Math.min(1, (2.0 - t) * 3)) }); if (t < 2) return true; this.puff(x, floor + 0.3, r.kind, 12, 2, z); r.dispose(); return false; }); }
  strings() { const live = new Set(); for (const j of this.m.world.joints) { if (j.type !== 'rope') continue; live.add(j); let o = this.ropes.get(j); if (!o) { o = new THREE.Mesh(this.ropeGeo, this.ropeMat); o.castShadow = true; this.scene.add(o); this.ropes.set(j, o); } const { a, b } = j, ax = a.x + a.c * j.ax - a.s * j.ay, ay = a.y + a.s * j.ax + a.c * j.ay, bx = b.x + b.c * j.bx - b.s * j.by, by = b.y + b.s * j.bx + b.c * j.by, l = Math.hypot(bx - ax, by - ay); o.position.set((ax + bx) / 2, (ay + by) / 2, 0); o.scale.set(1, l, 1); o.rotation.z = Math.atan2(by - ay, bx - ax) - Math.PI / 2; } for (const [j, o] of this.ropes) if (!live.has(j)) { o.dispatchEvent({ type: 'dispose' }); o.removeFromParent(); this.ropes.delete(j); } }
  car(b) { let o = this.cars.get(b); if (!o) { const w = b.data.width, k = new THREE.Group(), M = new THREE.MeshStandardNodeMaterial({ color: 0xa32c33, roughness: 0.45, metalness: 0.2 }), S = this.steel ||= new THREE.MeshStandardNodeMaterial({ color: 0x39414d, roughness: 0.4, metalness: 0.85 }), add = (x, y, z, sx, sy, sz, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; k.add(q); }; add(0, 0, 0, w, 0.3, 1.5, M); add(0, 0.17, 0.78, w, 0.10, 0.06, S); for (const s of [-1, 1]) { add(s * (w / 2 - 0.08), 2.6, -0.62, 0.09, 5.0, 0.09, S); } add(0, 5.1, -0.62, w, 0.09, 0.09, S); add(0, 5.35, -0.3, 0.7, 0.4, 0.7, S); this.scene.add(k); o = k; this.cars.set(b, o); this.gfx.tame(k); } o.position.set(b.x + b.vx * this.acc, b.y, 0); }

  // ---- events from the simulation ----
  happen() { const e = this.m.events; if (!e.length) return; const list = e.splice(0); let hits = 0; for (const o of list) { if (o.type === 'hit' && ++hits > 14) continue; this['on_' + o.type]?.(o); } }
  at(id) { return this.m.world.bodies.find((b) => b.id === id); }
  puff(x, y, kind, n = 14, scatter = 2.5, z = 0) { this.sparks.burst(KIND.tuft, { x, y, z, spread: 0.35, scatter, up: 1.5, n: n * 2, life: 1.8, tint: WOOL[kind], size: 0.13 }); }
  ripple(x, y, power, size = 1) { if (this.rig.calm) return; this.ripples.push({ x, y, t: 0, power, size }); if (this.ripples.length > 4) this.ripples.shift(); }
  flash(r, g, b) { if (!this.rig.calm) fx.flash.value.set(r, g, b); }
  on_ready() { this.ui.flock(this.m); this.follow = null; this.audio.hop(); this.ui.nextRam(this.queue[0]?.kind); }
  on_knock(o) { const r = this.rams.get(o.id); if (r) { r.hit(o.force); if (o.force > 7) r.dizzy = 1.6; this.puff(o.x, o.y, r.kind, Math.min(30, 6 + o.force), 3.2); this.audio.thud(o.force); if (o.force > 9) { this.rig.bump(Math.min(0.5, o.force * 0.02)); this.freeze = this.rig.calm ? 0 : 0.035; } } }
  on_hit(o) {
    this.audio.hit(o.ma, o.mb, o.force, o.x); const mat = CHIP[o.ma] ? o.ma : CHIP[o.mb] ? o.mb : null, big = Math.min(1, o.force / 16); if (o.force > 2.4) this.sparks.burst(KIND.dust, { x: o.x, y: o.y, spread: 0.25, scatter: 1.2 + big * 2, n: 5 + big * 18, life: 0.9 + big * 0.6, tint: o.ma === 'ground' || o.mb === 'ground' ? (this.stage.look.ground === 'snow' ? 0xf4faff : 0xbfa988) : DUST[mat] || 0xc9bda8, size: 0.35 + big * 0.5 }); if (mat && o.force > 3.5) this.sparks.burst(o.ma === 'iron' || o.mb === 'iron' ? KIND.spark : KIND.chip, { x: o.x, y: o.y, scatter: 4 + big * 6, up: 2, n: 5 + big * 24, life: 1.3, tint: mat === 'iron' ? 0xffb050 : CHIP[mat], size: mat === 'iron' ? 0.06 : 0.09, power: mat === 'iron' ? 2 : 1 });
  }
  on_crack(o) { this.audio.crack(o.mat, o.x); this.sparks.burst(KIND.chip, { x: o.x, y: o.y, spread: 0.4, scatter: 2.5, n: 10, life: 1, tint: CHIP[o.mat], size: 0.07 }); }
  on_break(o) {
    const big = Math.min(1.6, Math.sqrt(o.area)), t = CHIP[o.mat]; this.audio.smash(o.mat, big, o.x); this.sparks.burst(KIND.chip, { x: o.x, y: o.y, z: 0, spread: 0.55 * big + 0.1, vx: o.vx * 0.4, vy: o.vy * 0.4 + 1, scatter: o.mat === 'ice' ? 9 : 6.5, up: 2.5, n: (o.mat === 'ice' ? 150 : 80) * big, life: 2.2, tint: t, size: o.mat === 'ice' ? 0.085 : 0.11, power: o.mat === 'ice' ? 1.5 : 1 }); this.sparks.burst(KIND.dust, { x: o.x, y: o.y, spread: 0.6 * big, scatter: 2.2, vx: o.vx * 0.2, n: 26 * big, life: 1.6, tint: DUST[o.mat] || 0xffffff, size: 0.75 * big }); if (o.mat === 'bale') this.sparks.burst(KIND.tuft, { x: o.x, y: o.y, spread: 0.6, scatter: 5, n: 120, life: 2.6, tint: 0xf2cf68, size: 0.10 });
    this.rig.bump(0.10 * big); if (o.gen === 0) this.ui.racket(this.m.racket);
  }
  on_crumble(o) { this.sparks.burst(KIND.dust, { x: o.x, y: o.y, n: 5, scatter: 0.8, life: 0.7, tint: DUST[o.mat] || 0xffffff, size: 0.3 }); }
  on_ring(o) {
    const bell = this.bells.get(o.id); bell?.ring(o.force, o.first); this.audio.bell(o.note, o.size, o.force, o.first, o.x); const s = o.size === 'great' ? 2 : o.size === 'middle' ? 1.35 : 1; this.ripple(o.x, o.y, (o.first ? 0.016 : 0.005) * s, s); if (!o.first) return;
    this.sparks.burst(KIND.spark, { x: o.x, y: o.y, spread: 0.3 * s, scatter: 9 * s, up: 3, n: 90 * s, life: 1.2, tint: 0xffb545, size: 0.10, power: 1.6 }); this.sparks.burst(KIND.dust, { x: o.x, y: o.y, spread: 0.4, scatter: 3, n: 16, life: 1.1, tint: 0xffe2a0, size: 0.6 }); this.flares.flash(o.x, o.y + 0.4, 0xffb347, 70 * s, 2.8); this.stage.wake = 1 - o.left / this.m.bells.length; for (const r of this.queue) r.joy = 0.8; this.audio.layer(1 - o.left / this.m.bells.length); this.ui.bells(this.m); this.ui.racket(this.m.racket);
    if (o.left === 0 && !this.rig.calm) { this.slowTo = 0.22; this.slowFor = 1.25; this.hero = { x: o.x, y: o.y, t: 1.7 }; }
  }
  on_charge(o) { this.audio.charge(); this.ripple(o.x, o.y, 0.012, 0.7); this.sparks.burst(KIND.dust, { x: o.x, y: o.y, scatter: 5, n: 34, life: 0.8, tint: 0xffffff, size: 0.55 }); }
  on_double(o) { this.audio.double(); this.puff(o.x, o.y, 'echo', 22, 4); this.ripple(o.x, o.y, 0.010, 0.6); }
  on_kick(o) { this.audio.kick(); const r = this.rams.get(o.id); if (r) r.squashV = 6; this.ripple(o.x - o.dx, o.y - o.dy, 0.012, 0.7); this.sparks.burst(KIND.dust, { x: o.x - o.dx * 0.6, y: o.y - o.dy * 0.6, vx: -o.dx * 7, vy: -o.dy * 7, scatter: 3, n: 40, life: 0.7, tint: 0xffffff, size: 0.5 }); }
  on_bolt(o) { this.bolts.add(o.x, o.y, o.x2, o.y2, 0.75, 0.42); this.bolts.add(o.x, o.y, o.x2 + 0.4, o.y2, 0.35, 0.26); this.audio.thunder(); this.flash(0.28, 0.36, 0.6); this.rig.bump(0.55); this.flares.flash(o.x2, o.y2 + 1, 0x8fc4ff, 700, 6); this.ripple(o.x2, o.y2, 0.03, 1.4); this.sparks.burst(KIND.spark, { x: o.x2, y: o.y2, scatter: 14, up: 5, n: 160, life: 1, tint: 0x9fd0ff, size: 0.10, power: 2 }); const r = this.rams.get(o.id); if (r) r.power = 1.6; this.blow(o.x2, 3, 1); }
  on_arc(o) { this.bolts.add(o.x, o.y, o.x2, o.y2, 0.32, 0.5); this.sparks.burst(KIND.spark, { x: o.x2, y: o.y2, scatter: 6, n: 24, life: 0.7, tint: 0x9fd0ff, size: 0.07, power: 2 }); }
  on_iron(o) { this.audio.iron(); this.ripple(o.x, o.y, 0.012, 0.6); this.sparks.burst(KIND.spark, { x: o.x, y: o.y, scatter: 6, n: 40, life: 0.6, tint: 0xffa050, size: 0.07, power: 2 }); }
  on_pull(o) { this.pullers.set(o.id, { t: 0, r: o.r }); this.audio.pull(); this.ripple(o.x, o.y, 0.02, 1.2); }
  on_burst(o) { this.pullers.delete(o.id); this.audio.burst(); this.ripple(o.x, o.y, 0.045, 1.8); this.rig.bump(0.5); this.flares.flash(o.x, o.y, 0xa060ff, 420, 4); this.sparks.burst(KIND.spark, { x: o.x, y: o.y, scatter: 13, n: 170, life: 1.1, tint: 0xa45cff, size: 0.10, power: 2 }); this.blow(o.x, 4, 1.2); }
  on_blast(o) { this.audio.blast(o.x); this.flash(0.55, 0.30, 0.10); this.rig.bump(0.85); this.ripple(o.x, o.y, 0.05, 2); this.flares.flash(o.x, o.y + 0.5, 0xff8a30, 900, 4.5); this.sparks.burst(KIND.spark, { x: o.x, y: o.y, scatter: 17, up: 6, n: 260, life: 1.4, tint: 0xff8a2a, size: 0.13, power: 2.4 }); this.sparks.burst(KIND.spark, { x: o.x, y: o.y, spread: 0.6, scatter: 6, n: 160, life: 0.5, tint: 0xffc060, size: 0.55, power: 1.3 }); this.sparks.burst(KIND.dust, { x: o.x, y: o.y, spread: 0.7, scatter: 6, up: 2.5, n: 120, life: 2.6, tint: 0x5e5450, size: 1.7 }); this.blow(o.x, 5, 1.8); if (!this.rig.calm) this.freeze = 0.05; this.ui.racket(this.m.racket); }
  on_snap(o) { this.audio.snap(); this.sparks.burst(KIND.chip, { x: o.x, y: o.y, n: 12, scatter: 3, tint: 0xb08a56, size: 0.06 }); }
  on_clover(o) { this.audio.clover(); this.sparks.burst(KIND.spark, { x: o.x, y: o.y, scatter: 7, n: 90, life: 1.3, tint: 0x5cff70, size: 0.09, power: 1.4 }); this.ui.clover(true); this.ui.racket(this.m.racket); if (this.m.phase === 'won') this.record(); }
  on_gone(o) { if (o.y < 0) this.sparks.burst(KIND.dust, { x: o.x, y: Math.max(o.y, -9), spread: 0.8, scatter: 2.5, up: 3, n: 40, life: 2, tint: 0xb0b8f0, size: 1.2 }); const r = this.rams.get(o.id); if (r) this.audio.baa(r.breed.voice * 0.9, 0.35); }
  on_leave(o) { const r = this.rams.get(o.id); if (!r) return; this.rams.delete(o.id); r.t = 0; r.ox = o.x; r.oy = o.y; r.tilt0 = Math.atan2(Math.sin(o.angle), Math.cos(o.angle)); r.dizzy = 0; this.leaving.push(r); this.audio.baa(r.breed.voice, 0.5); }
  // Saved at once, not when the sign appears: the player may leave in between.
  record() { this.before ||= { ...this.store.level(this.level.id) }; this.saved = this.store.result(this.level.id, this.m, this.before); }
  on_won() { this.ui.closeSign(); this.record(); this.ended = 1e-6; this.audio.win(); for (const r of this.queue) r.joy = 9; }
  on_lost() { this.record(); this.ended = 1e-6; this.audio.lose(); }
  blow(x, radius, power) { const g = gusts.array[this.gust++ % 3]; g.set(x, 0, 0.5, power); }

  dents(dt) {
    for (const g of gusts.array) { g.z += dt * 9; g.w *= Math.exp(-dt * 2.6); } fx.flash.value.multiplyScalar(Math.exp(-dt * 11)); const cam = this.rig, R = fx.ripples.array; for (let i = 0; i < 4; i++) { const r = this.ripples[i]; if (!r || r.t > 0.9) { R[i].w = 0; continue; } r.t += dt; const s = cam.toScreen(r.x, r.y); R[i].set(s.x, s.y, r.t * 0.62 * Math.sqrt(r.size), r.power * Math.max(0, 1 - r.t / 0.9)); } this.ripples = this.ripples.filter((r) => r.t <= 0.9);
    const [id, h] = this.pullers.entries().next().value || [], b = id && this.at(id), H = fx.hole.value; if (b) { h.t += dt; const s = cam.toScreen(b.x, b.y), e = cam.toScreen(b.x, b.y + 1), k = Math.min(1, h.t * 4) * Math.min(1, Math.max(0, 1.32 - h.t) * 9); H.set(s.x, s.y, Math.abs(e.y - s.y) * 1.5, this.rig.calm ? 0 : k); if (Math.random() < 0.7) { const a = Math.random() * 6.28; this.sparks.burst(KIND.spark, { x: b.x + Math.cos(a) * 4, y: b.y + Math.sin(a) * 4, vx: -Math.cos(a) * 13 - Math.sin(a) * 6, vy: -Math.sin(a) * 13 + Math.cos(a) * 6, scatter: 1, n: 14, life: 0.4, tint: 0xa45cff, size: 0.07, power: 1.6 }); } } else H.w *= Math.exp(-dt * 16);
  }
  // Decides what the camera should be looking at.
  view(dt) {
    const m = this.m, b = this.box, f = this.follow && this.at(this.follow); if (this.hero) { this.hero.t -= dt; this.rig.frame(this.hero.x - 6, this.hero.x + 6, this.hero.y - 3, this.hero.y + 4, { speed: 3 }); if (this.hero.t <= 0) this.hero = null; return; } if (this.intro > 0) { this.intro -= dt; if (this.intro < 1.35) this.overview(2.5); return; }
    if (m.phase === 'won') { this.rig.frame(b.x0 - 5, b.x1 + 3, -1.5, Math.max(8, b.y1 + 1), { speed: 1.1 }); return; }
    if (f && m.phase === 'busy' && !this.pull) { const near = f.data.touched >= 0 || f.x > b.x0 - 6, x0 = near ? Math.min(b.x0 - 3.5, f.x - 2) : Math.min(f.x - 5, b.x0 - 3), top = Math.max(b.y1 + 1.2, Math.min(f.y + 2, 17), 7.5); this.rig.frame(Math.max(-5, x0), b.x1 + 2.5, Math.min(-1.2, b.y0 - 1), top, { speed: 2.4 }); return; } this.overview();
  }
  tell(dt) { if (this.ended && this.ended < 99) { this.ended += dt; if (this.ended > (this.m.phase === 'won' ? 2.5 : 1.0)) { this.ended = 99; this.record(); this.ui.result(this.m, this.level, this.saved); } } }
}
const G = new THREE.Vector2();
