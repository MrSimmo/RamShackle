// Bakes the mountain range every place looks out on: ridged noise, a hero peak, then rainfall erosion.
//   node tools/bake-ridges.mjs [preview.pgm]   → assets/data/ridges.bin.gz
// File: N×N heights (uint16, left-to-right differences, high bytes then low bytes), openness (uint8), water flow (uint8).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const N = 512; let seed = 90210;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const perm = Array.from({ length: 512 }, () => rnd() * Math.PI * 2), at = (x, y) => perm[((x * 73) ^ (y * 179)) & 511], fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const noise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, g = (i, j) => { const a = at(xi + i, yi + j); return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); }, u = fade(fx), v = fade(fy), a = g(0, 0) + (g(1, 0) - g(0, 0)) * u, b = g(0, 1) + (g(1, 1) - g(0, 1)) * u; return (a + (b - a) * v) * 1.5; };
const ridged = (x, y, oct) => { let s = 0, a = 0.5, f = 1, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x * f, y * f)); n = n * n * w; w = Math.min(1, n * 1.7); s += n * a; a *= 0.48; f *= 2.07; } return s; };
const mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const peak = (u, v, cu, cv, r, h, sharp, turn) => { const dx = u - cu, dy = v - cv, d = Math.hypot(dx, dy) / r, a = Math.atan2(dy, dx) * 4 + turn; return h * Math.pow(Math.max(0, 1 - d * (1 + 0.16 * Math.cos(a))), sharp); };

// v = 0 is nearest the player. A river valley runs towards the viewer between two ranges.
const H = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const u = i / (N - 1), v = j / (N - 1), wx = noise(u * 5 + 9, v * 5) * 0.05, wy = noise(u * 5, v * 5 + 31) * 0.05, a = u + wx, b = v + wy;
  const river = 0.47 + 0.07 * Math.sin(v * 7), side = Math.abs(a - river), valley = smooth(0.03, 0.34 - 0.1 * b, side), back = smooth(0.62, 0.95, b);
  let h = ridged(a * 4.2 + 3, b * 4.2, 7) * mix(0.10, 0.62, Math.max(valley, back * 0.8)) * (0.45 + 0.55 * smooth(0, 0.5, b)) + 0.16 * Math.max(valley, back);
  h += peak(a, b, 0.665, 0.60, 0.19, 0.62, 1.55, 0.7) + peak(a, b, 0.25, 0.71, 0.20, 0.44, 1.4, 2) + peak(a, b, 0.86, 0.44, 0.16, 0.26, 1.3, 1) + peak(a, b, 0.09, 0.42, 0.15, 0.24, 1.3, 3) + peak(a, b, 0.47, 0.9, 0.2, 0.34, 1.4, 0);
  H[j * N + i] = h * smooth(-0.02, 0.12, v) + 0.002 * noise(u * 40, v * 40);
}
// Rainfall: each drop runs downhill, picks up what it can carry and leaves it where the slope eases.
const flow = new Float32Array(N * N), R = 2, brush = []; let bw = 0;
for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.hypot(x, y); if (d < R + 0.01) { brush.push([y * N + x, R + 0.5 - d]); bw += R + 0.5 - d; } }
for (let n = 0; n < 340000; n++) {
  let x = rnd() * (N - 8) + 4, y = rnd() * (N - 8) + 4, dx = 0, dy = 0, speed = 1, water = 1, load = 0;
  for (let s = 0; s < 56; s++) {
    const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, k = yi * N + xi, a = H[k], b = H[k + 1], c = H[k + N], d = H[k + N + 1], gx = (b - a) * (1 - fy) + (d - c) * fy, gy = (c - a) * (1 - fx) + (d - b) * fx, h = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
    dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92; const l = Math.hypot(dx, dy); if (l < 1e-9) break; dx /= l; dy /= l; x += dx; y += dy; if (x < 4 || y < 4 || x > N - 5 || y > N - 5) break;
    const X = x | 0, Y = y | 0, q = Y * N + X, u = x - X, v = y - Y, nh = H[q] * (1 - u) * (1 - v) + H[q + 1] * u * (1 - v) + H[q + N] * (1 - u) * v + H[q + N + 1] * u * v, dh = nh - h, cap = Math.max(-dh * 3.2, 0.0004) * speed * water; flow[k] += water;
    if (load > cap || dh > 0) { const drop = dh > 0 ? Math.min(dh, load) : (load - cap) * 0.3; load -= drop; H[k] += drop * (1 - fx) * (1 - fy); H[k + 1] += drop * fx * (1 - fy); H[k + N] += drop * (1 - fx) * fy; H[k + N + 1] += drop * fx * fy; }
    else { const take = Math.min((cap - load) * 0.3, -dh); for (const [o, w] of brush) H[k + o] -= take * w / bw; load += take; }
    speed = Math.min(3, Math.sqrt(Math.max(0.01, speed * speed - dh * 24))); water *= 0.985;
  }
}
let lo = Infinity, hi = -Infinity; for (const h of H) { lo = Math.min(lo, h); hi = Math.max(hi, h); } for (let i = 0; i < H.length; i++) H[i] = (H[i] - lo) / (hi - lo);
// Openness: how much sky each point sees, from the horizon in 16 directions. Heights are 0.36 of the width.
const open = new Uint8Array(N * N), wet = new Uint8Array(N * N), rise = 0.36 * N; let top = 0;
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  let sky = 0; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, cx = Math.cos(a), cy = Math.sin(a); let m = 0; for (let r = 1; r < 48; r = r * 1.45 + 0.6) { const x = Math.round(i + cx * r), y = Math.round(j + cy * r); if (x < 0 || y < 0 || x >= N || y >= N) break; m = Math.max(m, (H[y * N + x] - H[j * N + i]) * rise / r); } sky += 1 - m / Math.sqrt(1 + m * m); }
  open[j * N + i] = Math.round(sky / 16 * 255); top = Math.max(top, flow[j * N + i]);
}
for (let i = 0; i < wet.length; i++) wet[i] = Math.round(255 * Math.min(1, Math.log1p(flow[i]) / Math.log1p(top) * 1.15));
const high = new Uint8Array(N * N), low = new Uint8Array(N * N); let last = 0; for (let i = 0; i < H.length; i++) { const q = Math.round(H[i] * 65535), d = (q - last) & 65535; last = q; high[i] = d >> 8; low[i] = d & 255; }
const file = gzipSync(Buffer.concat([high, low, open, wet]), { level: 9 }); writeFileSync(fileURLToPath(new URL('../assets/data/ridges.bin.gz', import.meta.url)), file); console.log('ridges', (file.length / 1024).toFixed(0), 'KB');
if (process.argv[2]) { const px = Buffer.alloc(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i, gx = (H[k + 1] - H[k - 1]) * rise / 2, gy = (H[k + N] - H[k - N]) * rise / 2, l = Math.hypot(gx, gy, 1); px[k] = Math.max(0, Math.min(255, 235 * Math.max(0.08, (-gx * 0.6 + gy * 0.45 + 0.66) / l) * (open[k] / 255))); } writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P5\n${N} ${N}\n255\n`), px])); }
