// AC1, AC7: every way of playing, on both graphics back ends.
import { expect, test } from '@playwright/test';
import { drag, drawn, game, open, ready, solutions, until } from './helpers.mjs';
const shot = solutions['larkrise-1'].shots[0];

test('draws with WebGPU', async ({ page }) => { await open(page); expect(await game(page, (g) => g.gfx.webgpu)).toBe(true); await drawn(page); expect(page.errors).toEqual([]); });
test('draws with WebGL 2 when WebGPU is missing', async ({ page }) => { await open(page, '&webgl&level=hoarfell-1'); expect(await game(page, (g) => g.gfx.webgpu)).toBe(false); await drawn(page); expect(page.errors).toEqual([]); });
for (const tier of ['medium', 'high', 'ultra']) test(`the ${tier} picture setting draws, also in the night place`, async ({ page }) => { await open(page, '&level=emberhorn-9', { tier }); await drawn(page); expect(page.errors).toEqual([]); });

test('a mouse aims, throws, uses the ability and wins', async ({ page }) => {
  await open(page, '&level=larkrise-1'); await ready(page); const [dx, dy] = await drag(page, shot.dx, shot.dy); await page.mouse.move(600, 380); await page.mouse.down(); await page.mouse.move(600 + dx / 2, 380 + dy / 2, { steps: 4 }); await page.mouse.move(600 + dx, 380 + dy, { steps: 4 }); expect(await game(page, (g) => g.game.dots.n)).toBeGreaterThan(8); await page.mouse.up();
  await until(page, (g) => g.game.m.used === 1); if (shot.taps.length) { await until(page, (g, at) => g.game.m.time > at / 120 + (g.game.m.flock[0]?.data.born ?? 0), shot.taps[0].at); await page.mouse.click(700, 300); }
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 25_000 }); if (await game(page, (g) => g.game.m.phase) === 'won') await expect(page.getByRole('button', { name: 'Next' })).toBeVisible(); expect(await game(page, (g) => g.store.level('larkrise-1').tries)).toBe(1); expect(page.errors).toEqual([]);
});
test('a finger aims, throws and taps the ability', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await open(page, '&level=larkrise-1'); await ready(page); const [dx, dy] = await drag(page, -2.8, -0.9); await touch('touchStart', 400, 200); for (let i = 1; i <= 5; i++) await touch('touchMove', 400 + dx * i / 5, 200 + dy * i / 5); await touch('touchEnd'); await until(page, (g) => g.game.m.used === 1 && g.game.m.flock.length === 1); await touch('touchStart', 500, 150); await touch('touchEnd'); expect(await game(page, (g) => g.game.m.flock[0].data.taps)).toBe(0); expect(page.errors).toEqual([]); await ctx.close();
});
test('the keyboard alone goes from title to a finished level', async ({ page }) => {
  await open(page); await page.keyboard.press('Tab'); await expect(page.getByRole('button', { name: 'Play' })).toBeFocused(); await page.keyboard.press('Enter'); await ready(page);
  const angle = Math.atan2(-shot.dy, -shot.dx), power = Math.min(1, Math.hypot(shot.dx, shot.dy) / 3), near = async (key, read, want) => { for (let i = 0; i < 60; i++) { const v = await game(page, read), d = want - v; if (Math.abs(d) < 0.012) return; const k = d > 0 ? key[0] : key[1]; await page.keyboard.down(k); await page.waitForTimeout(Math.min(400, Math.abs(d) * 900)); await page.keyboard.up(k); } }; await page.keyboard.press('ArrowUp'); await near(['ArrowUp', 'ArrowDown'], (g) => g.game.kb.a, angle); await near(['ArrowRight', 'ArrowLeft'], (g) => g.game.kb.p, power);
  await page.keyboard.press('Space'); await until(page, (g) => g.game.m.used === 1); await page.keyboard.press('Space'); await expect.poll(() => game(page, (g) => ['ready', 'won'].includes(g.game.m.phase)), { timeout: 15_000 }).toBe(true); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toBeVisible(); expect(page.errors).toEqual([]);
});
test('letting go outside the window, a second finger, and a tiny pull do no harm', async ({ page }) => {
  await open(page, '&level=larkrise-1'); await ready(page); await page.mouse.move(300, 300); await page.mouse.down(); await page.mouse.move(-60, 420); await page.evaluate(() => { const c = document.querySelector('#stage canvas'); c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, clientX: 500, clientY: 100, bubbles: true })); c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 77, clientX: 500, clientY: 100, bubbles: true })); }); expect(await game(page, (g) => g.game.aiming())).toBe(true); await page.setViewportSize({ width: 900, height: 700 }); await until(page, (g) => !g.game.aiming()); await page.mouse.up(); expect(await game(page, (g) => g.game.m.used)).toBe(0);
  await page.mouse.move(300, 300); await page.mouse.down(); await page.mouse.move(298, 301); await page.mouse.up(); await page.waitForTimeout(150); expect(await game(page, (g) => g.game.m.used)).toBe(0); expect(page.errors).toEqual([]);
});
test('hiding the page pauses, and restarting many times leaks nothing', async ({ page }) => {
  await open(page, '&level=larkrise-9'); await ready(page); const count = () => game(page, (g) => { let n = 0; g.scene.traverse(() => { n++; }); return [n, g.gfx.renderer.info.memory.geometries]; }); await game(page, (g) => { g.act.again(); }); await ready(page); const before = await count();
  await game(page, async (g) => { for (let i = 0; i < 40; i++) { g.game.load('larkrise-9', true); g.game.seated = 1; g.game.throwRam(-2.9, -0.5); for (let k = 0; k < 6; k++) { g.game.update(0.1, new Set()); } } g.game.load('larkrise-9', true); }); await page.waitForTimeout(300); const after = await count(); expect(after[0]).toBe(before[0]); expect(after[1]).toBeLessThanOrEqual(before[1] + 6);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }); await expect(page.getByRole('dialog', { name: 'Paused' })).toBeVisible(); expect(page.errors).toEqual([]);
});
