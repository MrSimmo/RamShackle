// AC5, AC6: one visit, then no server at all. Each test runs its own server so that it can be switched off.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { expect, test } from '@playwright/test';
import { launch } from '../../tools/browser.mjs';
// The runner applies the config's `serviceWorkers: 'block'` to every context, even in a browser a test starts itself.
const free = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
for (const engine of ['chromium', 'webkit']) test(`plays with the server gone (${engine})`, async () => {
  const port = await free(), server = spawn(process.execPath, ['tools/serve.mjs', String(port), '/some/where/']), url = `http://localhost:${port}/some/where/`; let browser;
  try {
    await new Promise((ok) => server.stdout.once('data', ok)); browser = await launch(engine); const page = await (await browser.newContext({ viewport: { width: 1000, height: 600 }, serviceWorkers: 'allow' })).newPage(), asked = [], errors = []; page.on('request', (r) => asked.push(r.url())); page.on('pageerror', (e) => errors.push(e.message)); const up = () => page.waitForFunction(() => window.__booted, null, { timeout: 30_000, polling: 100 });
    await page.goto(url + '?tier=low'); await up(); await page.waitForFunction(() => navigator.serviceWorker.controller && window.ramshackle.ui.offlineReady, null, { timeout: 12_000, polling: 100 }); server.kill(); await new Promise((ok) => server.once('exit', ok)); await expect(fetch(url)).rejects.toThrow();
    await page.goto(url + '?tier=low&level=hoarfell-4'); await up(); expect(await page.evaluate(() => { const g = window.ramshackle; g.game.intro = 0; g.game.seated = 1; g.game.throwRam(-2.8, -1); return g.game.m.used; })).toBe(1); await page.waitForFunction(() => window.ramshackle.game.m.time > 1, null, { polling: 100 }); await page.goto(url + 'some/deep/link'); await up(); expect(page.url()).toBe(url); expect(asked.filter((u) => !u.startsWith(url) && !u.startsWith('data:') && !u.startsWith('blob:'))).toEqual([]); expect(errors).toEqual([]);
  } finally { await browser?.close(); server.kill(); }
});
