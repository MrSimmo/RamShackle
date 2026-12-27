import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
export const solutions = JSON.parse(readFileSync(new URL('../unit/solutions.json', import.meta.url)));
// Everything won, and motion off so that signs need no waiting for.
export const FULL = JSON.stringify({ v: 1, motion: 'less', levels: Object.fromEntries(Object.keys(solutions).map((id) => [id, { won: true, par: true, clover: false, racket: 5000, tries: 2 }])), met: ['ram-bram', 'ram-echo', 'ram-kid', 'ram-nimbus', 'ram-ingot', 'ram-umbra'] });
// Opens the game and fails on any error it reports.
export async function open(page, query = '', { save = null, tier = 'low' } = {}) {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.errors = errors;
  if (save !== null) await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('ramshackle/save', s); sessionStorage.setItem('seeded', '1'); } }, save);
  await page.goto(`./?nosw&tier=${tier}${query}`); await booted(page); return page;
}
export const booted = (page) => page.waitForFunction(() => window.__booted, null, { timeout: 30_000, polling: 100 });
export const game = (page, fn, arg) => page.evaluate(`(${fn})(window.ramshackle, ${JSON.stringify(arg ?? null)})`);
export const until = (page, fn, arg, timeout = 20_000) => page.waitForFunction(`(${fn})(window.ramshackle, ${JSON.stringify(arg ?? null)})`, null, { timeout, polling: 60 });
export const ready = (page) => until(page, (g) => g.mode === 'play' && !g.busy && g.game.ready && !document.getElementById('wipe').classList.contains('on'));
// How far to drag, in pixels, for a given pull.
export const drag = (page, dx, dy) => game(page, (g, [x, y]) => { const u = Math.max(g.rig.unit, 0.022) * 1.05; return [x / u, -y / u]; }, [dx, dy]);
// Something was drawn: many different colours, not one flat fill. The loading screen takes half a second to fade off it.
export async function drawn(page) { await page.waitForFunction(() => document.getElementById('boot').hidden, null, { polling: 60 }); const n = await page.evaluate(async (src) => { const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode(); const c = document.createElement('canvas'); c.width = 96; c.height = 54; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 96, 54); const d = x.getImageData(0, 0, 96, 54).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add((d[k] >> 4) * 256 + (d[k + 1] >> 4) * 16 + (d[k + 2] >> 4)); return s.size; }, (await page.locator('#stage canvas').screenshot()).toString('base64')); expect(n, 'different colours on screen').toBeGreaterThan(60); }
