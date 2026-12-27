// Offline play. Every file of one version is stored together at install, and requests are answered from that
// store first, always. Nothing expires and nothing is checked with a server, so an installed copy keeps working
// for as long as the browser keeps its data.
/* precache:start */
const VERSION = '0016a28e691c';
const FILES = [
 "index.html",
 "manifest.webmanifest",
 "css/main.css",
 "src/audio/audio.js",
 "src/audio/score.js",
 "src/boot-guard.js",
 "src/cast/bell.js",
 "src/cast/crook.js",
 "src/cast/fleece.js",
 "src/cast/ram.js",
 "src/core/gfx.js",
 "src/core/noise.js",
 "src/core/offline.js",
 "src/core/quality.js",
 "src/core/store.js",
 "src/fx/effects.js",
 "src/fx/sparks.js",
 "src/game/bodies.js",
 "src/game/camera.js",
 "src/game/game.js",
 "src/game/input.js",
 "src/game/title.js",
 "src/levels/levels.js",
 "src/main.js",
 "src/sim/builder.js",
 "src/sim/match.js",
 "src/sim/materials.js",
 "src/sim/math.js",
 "src/sim/physics.js",
 "src/sim/polygon.js",
 "src/ui/icons.js",
 "src/ui/planks.js",
 "src/ui/ui.js",
 "src/world/build.js",
 "src/world/flora.js",
 "src/world/land.js",
 "src/world/looks.js",
 "src/world/props.js",
 "src/world/sky.js",
 "src/world/stage.js",
 "vendor/three/addons/math/Halton.js",
 "vendor/three/addons/tsl/display/BloomNode.js",
 "vendor/three/addons/tsl/display/DepthOfFieldNode.js",
 "vendor/three/addons/tsl/display/GTAONode.js",
 "vendor/three/addons/tsl/display/GaussianBlurNode.js",
 "vendor/three/addons/tsl/display/TAAUNode.js",
 "vendor/three/addons/tsl/display/TRAANode.js",
 "vendor/three/addons/tsl/utils/TAAUtils.js",
 "vendor/three/addons/utils/Reprojection.js",
 "vendor/three/three.core.js",
 "vendor/three/three.nodes.js",
 "vendor/three/three.tsl.js",
 "vendor/three/three.webgpu.js",
 "assets/data/heads.bin.gz",
 "assets/data/ridges.bin.gz",
 "assets/fonts/commissioner-latin.woff2",
 "assets/icons/apple-touch-icon.png",
 "assets/icons/icon-192.png",
 "assets/icons/icon-512.png",
 "assets/icons/icon-maskable-512.png"
];
/* precache:end */
// Copies in different folders of one site share its storage, so the folder is part of the name.
const SCOPE = self.registration.scope, PREFIX = 'ramshackle' + new URL(SCOPE).pathname + '@', CACHE = PREFIX + VERSION;
const url = (file) => new URL(file, SCOPE).href;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // All or nothing: a half-filled store would break offline play, so any failure aborts the install.
  try { await cache.addAll(FILES.map((f) => new Request(url(f), { cache: 'reload' }))); } catch (err) { await caches.delete(CACHE); throw err; }
  // The first install takes over at once. An update waits until the player accepts it.
  if (!self.registration.active) await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => { if (e.data === 'activate') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), page = req.mode === 'navigate';
    // Any address inside the game opens the game, whatever its query string.
    // A deeper address would look for the game's files in the wrong folder, so it is sent to the front door.
    if (page && ![SCOPE, url('index.html')].includes(req.url.split(/[?#]/)[0])) return Response.redirect(SCOPE, 302);
    const hit = await cache.match(page ? url('index.html') : req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req), file = page ? 'index.html' : decodeURIComponent(new URL(req.url).pathname.slice(new URL(SCOPE).pathname.length));
      if (res.ok && FILES.includes(file)) await cache.put(url(file), res.clone()); // mends a file the browser dropped
      return res;
    } catch { return new Response('Offline', { status: 503, statusText: 'Offline' }); }
  })());
});
