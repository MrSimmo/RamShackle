// True frame cost: the time between one finished frame and the next, with never more than two on their way, as in a browser.
// Waiting for each frame alone leaves the chip half idle; it then slows its clock, and the numbers nearly double.
//   node tools/perf.mjs [level …]     Environment: W, H, DPR, TIER, FRAMES, PORT. Run it alone: anything else on the graphics card skews it.
// `rest` is a level waiting to be played, `busy` the frames while a ram brings the tower down.
import { readFileSync } from 'node:fs';
import { launch } from './browser.mjs';
const E = process.env, known = JSON.parse(readFileSync(new URL('../tests/unit/solutions.json', import.meta.url))), b = await launch('chromium'), ctx = await b.newContext({ viewport: { width: +(E.W || 2560), height: +(E.H || 1440) }, deviceScaleFactor: +(E.DPR || 1), serviceWorkers: 'block' });
// All four places load together, then each is timed on its own while the others stand still.
const pages = await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : ['larkrise-9', 'rustholt-9', 'hoarfell-9', 'emberhorn-9']).map(async (id) => {
  const p = await ctx.newPage(), log = []; p.on('pageerror', (e) => { console.error('pageerror', e.message); process.exit(1); }); p.on('console', (m) => { if (m.type() === 'error') log.push(m.text().slice(0, 900)); });
  await p.goto(`http://localhost:${E.PORT || 8160}/?nosw&tier=${E.TIER || 'ultra'}&level=${id}`); await p.waitForFunction(() => window.__booted || document.getElementById('boot').className === 'failed', null, { timeout: 30000, polling: 100 }); if (!await p.evaluate(() => window.__booted)) { console.error('did not start:\n' + log.join('\n')); process.exit(1); }
  await p.evaluate(() => { const g = window.ramshackle; g.governor.enabled = false; g.game.intro = 0; g.gfx.renderer.setAnimationLoop(null); }); return [id, p];
}));
for (const [id, p] of pages) {
  await p.bringToFront(); const r = await p.evaluate(async ([shot, frames]) => {
    const g = window.ramshackle, R = g.gfx.renderer, q = R.backend.device?.queue; let clock = performance.now(), calls = 0, tris = 0;
    const run = async (n) => { const done = [], js = [], flying = []; for (let i = 0; i < n; i++) { const a = performance.now(); clock += 16.7; R._nodes.nodeFrame.update(); R.info.reset(); g.tick(clock); js.push(performance.now() - a); calls = Math.max(calls, R.info.render.drawCalls); tris = Math.max(tris, R.info.render.triangles); if (q) { flying.push(q.onSubmittedWorkDone().then(() => done.push(performance.now()))); if (flying.length > 1) await flying.shift(); } else { R.getContext().finish(); done.push(performance.now()); } await Promise.resolve(); } await Promise.all(flying); const t = done.slice(1).map((v, i) => v - done[i]); const at = (l, k) => +l.slice(6).sort((x, y) => x - y)[Math.floor((l.length - 6) * k)].toFixed(1); return [at(t, 0.5), at(t, 0.95), at(js, 0.5)]; };
    await run(60); const [rest] = await run(frames), c = R.domElement; // the first run only brings the graphics chip up to speed
    g.game.seated = 1; g.game.throwRam(shot.dx, shot.dy); const [busy, busy95, js] = await run(frames * 2); return { rest, busy, busy95, js, calls, tris, size: `${c.width}x${c.height}`, webgpu: g.gfx.webgpu, tier: g.gfx.tierName };
  }, [known[id].shots[0], +(E.FRAMES || 50)]); console.log(id.padEnd(12), JSON.stringify(r));
}
await b.close();
