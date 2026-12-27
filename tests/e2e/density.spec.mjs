// AC9: the scene fills the window exactly, whatever the pixel density. At density 1 a missing size goes unnoticed.
import { expect, test } from '@playwright/test';
import { launch } from '../../tools/browser.mjs';
import { game, open, ready } from './helpers.mjs';
// Real windows: phones with and without the browser's bars, laptops, tablets.
test('on the title the menu covers neither the name nor the flock', async ({ page }) => {
  await open(page); const bad = []; for (const [w, h] of [[390, 664], [390, 844], [320, 568], [430, 740], [844, 390], [844, 334], [568, 320], [1232, 710], [1024, 640], [1366, 1024], [768, 1024], [2560, 1440]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200); bad.push(...await game(page, (g) => { const at = (x, y, z = 0) => { const s = g.rig.toScreen(x, y, z); return [s.x * innerWidth, s.y * innerHeight]; }, spots = []; for (const b of g.game.m.world.bodies) if (b.data.letter !== undefined) spots.push(['letter', ...at(b.minX, b.minY, 0.6)], ['letter', ...at(b.maxX, b.maxY, 0.6)]); for (const r of g.game.queue) spots.push([r.kind, ...at(r.at.x, r.r, r.at.z)]); const boards = [...document.querySelectorAll('.menu .board')].map((e) => e.getBoundingClientRect()), out = new Set(); for (const [n, x, y] of spots) { if (x < 4 || x > innerWidth - 4 || y < 4 || y > innerHeight - 4) out.add(`${n} is off the screen`); for (const q of boards) if (x > q.left && x < q.right && y > q.top && y < q.bottom) out.add(`${n} is covered`); } return [...out].map((t) => `${innerWidth}×${innerHeight}: ${t}`); }));
  } expect(bad).toEqual([]);
});
const shown = (page) => page.evaluate(() => { const r = document.querySelector('#stage canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
for (const [engine, dpr, width, height] of [['chromium', 1, 1280, 720], ['chromium', 2, 1232, 710], ['chromium', 1.5, 1000, 640], ['webkit', 3, 390, 844], ['webkit', 2, 1024, 768]]) test(`the scene fills a ${width}×${height} window at ${dpr}x in ${engine}`, async ({ baseURL }) => {
  const browser = await launch(engine); try {
    const page = await (await browser.newContext({ baseURL, viewport: { width, height }, deviceScaleFactor: dpr, serviceWorkers: 'block' })).newPage(); await open(page, '&level=larkrise-1', { tier: 'medium' }); await ready(page); expect(await shown(page), 'in play').toEqual([0, 0, width, height]);
    // The point the game thinks is under the finger is the point that is drawn there.
    const [at, want] = await game(page, (g) => { const b = g.game.m.bells[0], s = g.rig.toScreen(b.x, b.y), p = g.rig.toPlane(s.x * innerWidth, s.y * innerHeight, innerWidth, innerHeight); return [[p.x, p.y], [b.x, b.y]]; }); expect(at[0]).toBeCloseTo(want[0], 1); expect(at[1]).toBeCloseTo(want[1], 1);
    for (const t of ['low', 'high']) { await game(page, (g, q) => { history.replaceState(null, '', '?nosw'); g.store.set('quality', q); g.act.settings('quality'); }, t); expect(await shown(page), t).toEqual([0, 0, width, height]); }
    await game(page, (g) => g.gfx.setDynamicScale(0.62)); expect(await shown(page), 'after slowing down').toEqual([0, 0, width, height]); await page.setViewportSize({ width: height, height: width }); await expect.poll(() => shown(page), { message: 'after turning' }).toEqual([0, 0, height, width]); await game(page, (g) => g.act.title()); await expect(page.getByRole('button', { name: 'Levels' })).toBeVisible(); expect(await shown(page), 'title').toEqual([0, 0, height, width]); expect(page.errors).toEqual([]);
  } finally { await browser.close(); }
});
