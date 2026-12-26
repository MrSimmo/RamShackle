// Screenshots for visual review.
//   node tools/shot.mjs 'out.png|page?query|js to run once it is up' ...
// The js runs in an async function with g (the game), wait(ms) and until(fn).
// Environment: W, H, DPR, ENGINE, PORT, TOUCH, SAVE (json), LOG, SETTLE. A WxH in the file name wins over W and H.
import { launch } from './browser.mjs';
const E = process.env, jobs = process.argv.slice(2).map((a) => { const [out, query = '', ...js] = a.split('|'); return { out, query, js: js.join('|') }; });

// One browser each, four at a time.
await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => { for (let j; (j = jobs.shift());) await shoot(j); }));

async function shoot({ out, query, js }) {
  const browser = await launch(E.ENGINE || 'chromium'), size = out.match(/(\d{3,4})x(\d{3,4})/);
  const ctx = await browser.newContext({ viewport: { width: +(size?.[1] ?? E.W ?? 1440), height: +(size?.[2] ?? E.H ?? 900) }, deviceScaleFactor: +(E.DPR || 1), hasTouch: !!E.TOUCH, serviceWorkers: 'block' });
  const page = await ctx.newPage(), logs = [];
  if (E.SAVE) await page.addInitScript((s) => localStorage.setItem('ramshackle/save', s), E.SAVE);
  page.on('console', (m) => { if (m.type() !== 'log' || E.LOG) logs.push(m.type() + ': ' + m.text().slice(0, 1500)); });
  let fail; const failed = new Promise((_, r) => { fail = r; }); failed.catch(() => {});
  page.on('pageerror', (e) => { logs.push('pageerror: ' + (e.stack || e.message).slice(0, 1200)); fail(e); });
  page.on('response', (r) => { if (r.status() >= 400) logs.push(r.status() + ' ' + r.url()); });
  let res;
  try {
    await page.goto(`http://localhost:${E.PORT || 8160}/${query}`);
    await Promise.race([failed, page.waitForFunction(() => { if (document.getElementById('boot')?.className === 'failed') throw new Error('the game did not start'); return window.__booted; }, null, { timeout: 20000 })]);
    if (js) res = await Promise.race([failed, page.evaluate(`(async () => { const g = window.ramshackle, raf = () => new Promise((r) => requestAnimationFrame(r)), wait = (ms) => new Promise((r) => setTimeout(r, ms)); const until = async (fn, ms = 20000) => { const t = performance.now(); while (!fn()) { if (performance.now() - t > ms) throw new Error('until timed out: ' + fn); await raf(); } }; ${js} })()`)]);
    await page.waitForTimeout(+(E.SETTLE || 250));
  } catch (e) { logs.push('stopped: ' + e.message.slice(0, 500)); }
  await page.screenshot({ path: out });
  console.log(out.split('/').pop(), res === undefined ? '' : JSON.stringify(res));
  if (logs.length) console.log([...new Set(logs)].slice(0, 10).join('\n'));
  await browser.close();
}
