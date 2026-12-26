// Static file server for local play, tests and other devices on the network.
//   node tools/serve.mjs [port] [base] [--lan]
// `base` mimics a GitHub Pages project path, e.g. /ramshackle/
// `--lan` lets other devices in, and with a certificate in .lan/ also serves HTTPS, which browsers require
// for WebGPU and offline install anywhere but localhost (README, "Other devices").
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { hostname, networkInterfaces } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHIP } from './build-sw.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url))), PUBLIC = new Set([...SHIP, 'sw.js']), HTTPS_PORT = 8446;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8' };

// The file a request may have, or null. Nothing hidden, ever: the folder also holds git history and a private
// key. On the network, only what the published site would contain.
export async function fileFor(url, base = '/', lan = false) {
  try {
    const path = decodeURIComponent(new URL(url, 'http://x').pathname); if (!path.startsWith(base)) return null;
    const file = resolve(root, './' + (path.slice(base.length) || 'index.html')), parts = file.slice(root.length + 1).split(sep);
    if (!file.startsWith(root + sep) || parts.some((p) => p.startsWith('.')) || (lan && !PUBLIC.has(parts[0]))) return null;
    return (await stat(file)).isFile() ? file : null;
  } catch { return null; }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2), lan = args.includes('--lan'), [port = '8160', base = '/'] = args.filter((a) => !a.startsWith('--'));
  const handle = async (req, res) => {
    const file = await fileFor(req.url, base, lan); if (!file) { res.writeHead(404).end('not found'); return; }
    try { const body = await readFile(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' }).end(body); } catch { res.writeHead(404).end('not found'); }
  };
  const hosts = lan ? [...Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address), hostname()] : ['localhost'];
  const listen = (server, scheme, p) => server.listen(Number(p), lan ? '0.0.0.0' : '127.0.0.1', () => { for (const h of hosts) console.log(`${scheme}://${h}:${p}${base}`); });
  listen(createServer(handle), 'http', port);
  const cert = join(root, '.lan/cert.pem'), key = join(root, '.lan/key.pem');
  if (lan && existsSync(cert) && existsSync(key)) listen(createSecureServer({ cert: readFileSync(cert), key: readFileSync(key) }, handle), 'https', HTTPS_PORT);
  else if (lan) console.log('No certificate in .lan/, so HTTP only: other devices get WebGL 2 and no offline install.');
}
