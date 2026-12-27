import { defineConfig } from '@playwright/test';
import { chromiumArgs, executable } from './tools/browser.mjs';

// Served from a sub-path, as GitHub Pages serves a project site.
export const PORT = 8161, BASE = '/ramshackle/';
export default defineConfig({
  testDir: './tests/e2e', testMatch: '*.spec.mjs', fullyParallel: true,
  workers: 5, // every test drives the real graphics card; many more starve each other
  timeout: 45_000, reporter: [['list']], outputDir: 'test-results/run',
  use: { baseURL: `http://localhost:${PORT}${BASE}`, browserName: 'chromium', viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, // as on phones and Retina screens: at 1, a canvas shown at the wrong size looks right
  serviceWorkers: 'block', launchOptions: { executablePath: executable('chromium'), args: chromiumArgs }, trace: 'off' },
  webServer: { command: `"${process.execPath}" tools/serve.mjs ${PORT} ${BASE}`, url: `http://localhost:${PORT}${BASE}`, reuseExistingServer: false },
});
