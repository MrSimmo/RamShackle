// Starts a Playwright browser from whatever build is in the local cache. The Playwright install
// next to this repo expects a different build number from the ones downloaded on this machine.
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const load = createRequire(import.meta.url), pw = load('playwright'), wanted = Object.fromEntries(JSON.parse(readFileSync(join(dirname(load.resolve('playwright-core/package.json')), 'browsers.json'))).browsers.map((b) => [b.name, +b.revision]));
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const TAIL = {
  chromium: 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
  webkit: 'pw_run.sh',
};

// The build closest to the one this Playwright was made for: a much newer one no longer speaks its language.
const far = (engine, dir) => Math.abs(dir.split('-')[1] - wanted[engine]);
export function executable(engine) {
  if (!existsSync(cache)) return undefined;
  const builds = readdirSync(cache).filter((d) => d.startsWith(engine + '-')).sort((a, b) => far(engine, a) - far(engine, b));
  for (const b of builds) { const p = join(cache, b, TAIL[engine]); if (existsSync(p)) return p; }
  return undefined;
}

// ANGLE on Metal plus WebGPU, so headless runs use the real GPU.
export const chromiumArgs = ['--headless=new', '--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];

export function launch(engine = 'chromium', options = {}) {
  return pw[engine].launch({ executablePath: executable(engine), ...(engine === 'chromium' ? { args: chromiumArgs } : {}), ...options });
}
