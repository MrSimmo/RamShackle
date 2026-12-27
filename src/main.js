// Starts everything, owns the frame loop, and moves between title, levels and play.
import * as THREE from 'three/webgpu';
import { Gfx, fx } from './core/gfx.js';
import { Governor, TIERS, guessTier } from './core/quality.js';
import { Store } from './core/store.js';
import { Stage } from './world/stage.js';
import { loadRidges } from './world/land.js';
import { forgetKits, loadHeads } from './cast/ram.js';
import { Sparks } from './fx/sparks.js';
import { Bolts, Clover, Dots, Flares } from './fx/effects.js';
import { Rig } from './game/camera.js';
import { Input } from './game/input.js';
import { Game } from './game/game.js';
import { titleLevel, topple } from './game/title.js';
import { Audio } from './audio/audio.js';
import { UI } from './ui/ui.js';
import { planks } from './ui/planks.js';
import { LEVELS, PLACES, byId } from './levels/levels.js';
import { offline } from './core/offline.js';

const $ = (id) => document.getElementById(id), query = new URLSearchParams(location.search), host = $('stage'), later = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(r));
$('boot-mark').innerHTML = planks('Ramshackle'); const progress = (p) => $('load').style.setProperty('--p', p);

async function start() {
  const store = new Store(), canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', 'The game'); canvas.setAttribute('role', 'img'); canvas.tabIndex = -1; host.append(canvas); const gfx = new Gfx(canvas); await gfx.init({ forceWebGL: query.has('webgl') }); progress(0.2);
  await Promise.all([loadRidges(), loadHeads(), document.fonts.load('600 16px Commissioner').catch(() => {})]); progress(0.45);
  const scene = new THREE.Scene(), rig = new Rig(), audio = new Audio(store), input = { on: null }; let ui, game, mode = 'boot', last = 0, busy = false, keyboard = false, hold = 0;
  const wantTier = () => (query.get('tier') in TIERS ? query.get('tier') : store.data.quality !== 'auto' ? store.data.quality : guessTier(gfx.webgpu));
  const makeSparks = () => { if (game?.sparks) { scene.remove(game.sparks.mesh); game.sparks.mesh.dispatchEvent({ type: 'dispose' }); game.sparks.mesh.geometry.dispose(); game.sparks.mesh.material.dispose(); game.sparks.step.dispose?.(); } const s = new Sparks(gfx.renderer, gfx.tier.sparks); scene.add(s.mesh); if (game) game.sparks = s; return s; };
  gfx.setTier(wantTier()); const bolts = new Bolts(), dots = new Dots(24, 0xffffff), trail = new Dots(120, 0xfff4dc), clover = new Clover(), flares = new Flares(); dots.alpha.value = 0.92; trail.alpha.value = 0.55; scene.add(bolts.mesh, dots.mesh, trail.mesh, clover.group, flares.group);
  const stage = new Stage(gfx.renderer, scene), governor = new Governor(gfx, (t) => { applyTier(t); });
  const calm = () => { const m = store.data.motion, c = m === 'less' || (m === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches); rig.calm = c; document.body.classList.toggle('calm', c); };
  const act = {
    sound: (n, ...a) => { audio.unlock(); audio[n](...a); }, keyboard: () => keyboard, focusGame: () => canvas.focus({ preventScroll: true }), cover: (v) => { rig.cover = Math.min(0.4, v); }, place: () => game.level?.place, canInstall: () => !matchMedia('(display-mode: standalone), (display-mode: fullscreen) and (pointer: coarse)').matches && !navigator.standalone, // on a computer, full screen may be just the browser window
    title: () => go('title', async () => { mode = 'title'; loadTitle(); await settle(); audio.music('larkrise'); ui.title(); titleFrame(); }),
    map: (place) => go('map' + place, async () => { const p = place || byId(store.data.last || store.resume()).place; mode = 'map'; await vista(p); ui.map(p); }), look: (p) => go('map' + p, async () => { await vista(p); ui.map(p); }),
    play: (id) => { if (!store.open(id)) return; if (mode === 'title' && !rig.calm) return charge(id); return go(id, () => play(id)); }, again: () => go('again', () => play(game.level.id, true)), pause: (on) => { game.paused = on; governor.hold = 1; }, settings: (k) => { calm(); audio.settings(); if (!k || k === 'quality') applyTier(wantTier()); },
    install: async () => { if (off.prompt) { const p = off.prompt; off.prompt = null; p.prompt(); } else ui.installSign(/iP(hone|ad|od)|Mac.*Mobile/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform))); }, update: () => off.apply(),
    about: () => `Drawing with ${gfx.webgpu ? 'WebGPU' : 'WebGL 2'} at ${canvas.width} × ${canvas.height}, ${gfx.tier.label.toLowerCase()} quality.${store.ok ? '' : ' This browser is not letting the game save.'}`,
  };
  ui = new UI($('ui'), $('say'), store, act); game = new Game({ gfx, scene, rig, stage, sparks: makeSparks(), bolts, dots, trail, clover, flares, audio, ui, store }); game.setTier(gfx.tier); calm();
  const off = offline({ ready: () => ui.offline(), update: () => ui.updateReady() });

  // Changing scene happens behind a short fade, and one at a time. The latest wish made meanwhile comes next.
  let doing = '', wish = null;
  async function go(name, work) { if (busy) { wish = name === doing ? null : [name, work]; return; } busy = true; doing = name; ui.root.dataset.busy = '1'; try { $('wipe').classList.add('on'); await later(rig.calm ? 60 : 270); ui.closeSign(); await work(); await frame(); await frame(); } finally { busy = false; doing = ''; governor.hold = 1.5; if (wish) { const w = wish; wish = null; go(...w); } else { $('wipe').classList.remove('on'); if (document.hidden && mode === 'play') ui.go('pause'); } } }
  let seen = ''; async function settle() { resize(); const key = stage.id + gfx.tierName + (stage.solid || ''); if (gfx.scenePass && key !== seen) { gfx.build(scene, rig.cam); await gfx.compile(); seen = key; } hold = 2; }
  let tallTitle = false; function loadTitle() { tallTitle = innerWidth < innerHeight; rig.cover = 0; const l = titleLevel(tallTitle); game.loadTitle(l); titleFrame(); mode = 'title'; }
  // Places the name and the flock clear of the menu, wherever the menu really is: beside it if there is room, else above it.
  function titleFrame() {
    const tall = innerWidth < innerHeight, m = ui?.screen === 'title' && ui.root.querySelector('.menu')?.getBoundingClientRect(), beside = !tall && m && m.right / innerWidth < 0.3, yaw = tall ? 0.03 : 0.04; let x0 = tall ? 2.6 : 1.2, x1 = tall ? 21.4 : 33.6, y = tall ? 5.9 : 1.6;
    if (beside) x0 = Math.min(x0, x1 - (x1 - 7.0) / (0.985 - m.right / innerWidth));
    for (let i = 0; i < 4; i++) { rig.frame(x0, x1, y - 3, y + 3, { yaw, pitch: 0.05, speed: 2 }); rig.snap(); rig.update(0); if (!m || beside) break; y += (m.top / innerHeight - 0.02 - rig.toScreen(12, 0, tall ? 10 : 12.5).y) * rig.unit * innerHeight; }
  }
  async function charge(id) { if (busy) return; busy = true; ui.show('charge', ''); audio.unlock(); doing = id; game.chargeTitle(); await later(1750); busy = false; wish = null; go(id, () => play(id)); }
  async function vista(p) { rig.cover = 0; const open = LEVELS.filter((l) => l.place === p), l = open.find((x) => !store.level(x.id).won) || open[8]; game.load(l.id, true); game.paused = false; await settle(); const b = game.box, tall = rig.tall; rig.frame(b.x0 - 14 + tall * 12, b.x1 + 2, -1.5, b.y1 + 5, { yaw: 0.10, pitch: 0.05 }); rig.snap(); audio.music(p); }
  async function play(id, again) { mode = 'play'; const l = byId(id); game.load(id, again); game.paused = false; await settle(); store.data.last = id; store.save(); audio.music(l.place); audio.layer(0); ui.play(game.m, l); if (!store.data.met.includes('ram-' + l.rams[0])) store.meet('ram-' + l.rams[0]); }
  function applyTier(name) { if (name === gfx.tierName) return; gfx.setTier(name); gfx.dynamicScale = 1; forgetKits(); makeSparks(); seen = ''; if (mode === 'title') { game.tier = gfx.tier; game.bodies = dropBodies(game.bodies); loadTitle(); } else { game.bodies = dropBodies(game.bodies); game.setTier(gfx.tier);  } gfx.build(scene, rig.cam); resize(); governor.hold = 3; }
  const dropBodies = (b) => { if (b) { b.group.removeFromParent(); b.group.traverse((o) => { if (o.isMesh) { o.dispatchEvent({ type: 'dispose' }); o.geometry.dispose(); o.material.dispose(); } }); } return null; };
  function resize() { gfx.resize(innerWidth, innerHeight); rig.resize(innerWidth, innerHeight); if (mode === 'title') { if (tallTitle !== innerWidth < innerHeight && !game.charging && !busy) loadTitle(); else titleFrame(); } ui?.measure(); }

  const size = () => [innerWidth, innerHeight];
  input.on = new Input(canvas, { down: (x, y) => { keyboard = false; audio.unlock(); if (mode === 'play') game.down(x, y, ...size()); }, move: (dx, dy) => game.drag(dx, dy), up: () => game.up(), cancel: () => game.cancel(), key: (code, repeat, target) => {
    keyboard = true; audio.unlock(); if (code === 'Escape' || (code === 'KeyP' && mode === 'play')) return !repeat && ui.back(); if (mode !== 'play' || ui.sign) return false; if (code === 'KeyR' && !repeat) { act.again(); return true; } if (target?.closest?.('button') && (code === 'Space' || code === 'Enter')) return false; if (['ShiftLeft', 'ShiftRight'].includes(code)) { input.on.keys.add(code); return false; } return repeat && (code === 'Space' || code === 'Enter') ? true : game.key(code); } });
  addEventListener('pointerdown', () => { keyboard = false; audio.unlock(); }, true); addEventListener('resize', () => { game.cancel(); resize(); }); matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', calm);
  document.addEventListener('visibilitychange', () => { input.on.reset(); audio.sleep(document.hidden); if (document.hidden && mode === 'play' && !ui.sign && !game.paused) ui.go('pause'); last = 0; });
  gfx.renderer.onDeviceLost = () => window.__bootFail('The graphics card stopped responding. Reload to carry on: your progress is saved.', true);

  function tick(now) {
    const real = last ? Math.min((now - last) / 1000, 0.25) : 1 / 60; last = now; const dt = Math.min(real, 0.1); if (mode === 'title') game.updateTitle(dt, topple); else game.update(dt, input.on.keys);
    bolts.update(dt); flares.update(dt); game.sparks.update(game.paused ? 0 : dt * (mode === 'title' ? 1 : game.slow)); stage.update(dt, mode !== 'play' || game.moving); rig.update(dt); ui.frame(dt); gfx.aimSun(stage.sunDir, stage.look.sunSeen); gfx.render(); game.bodies?.flushed(); if (!busy) governor.frame(real);
  }
  progress(0.6); gfx.resize(innerWidth, innerHeight); rig.resize(innerWidth, innerHeight); mode = 'title'; loadTitle(); gfx.build(scene, rig.cam); await gfx.compile(); seen = stage.id + gfx.tierName + (stage.solid || ''); progress(0.95);
  const first = query.get('level'); if (first && byId(first)) { mode = 'play'; game.load(first); gfx.build(scene, rig.cam); await gfx.compile(); audio.music(game.level.place); ui.play(game.m, game.level); } else { audio.music('larkrise'); ui.title(); titleFrame(); }
  window.ramshackle = { gfx, scene, rig, stage, game, ui, store, audio, act, fx, THREE, tick, governor, get mode() { return mode; }, get busy() { return busy; } }; gfx.renderer.setAnimationLoop(tick); await frame(); await frame(); progress(1); window.__booted = true; $('boot').classList.add('gone'); setTimeout(() => { $('boot').hidden = true; }, 600);
}
start().catch((e) => { console.error(e); window.__bootFail(/WebGPU|WebGL/.test(e.message) ? window.__bootOld : 'The game could not start. Reload to try again.'); });
