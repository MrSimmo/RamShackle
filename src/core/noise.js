// One small tiling texture that almost every surface reads:
// r soft clouds, g finer grain, b distance to the nearest cell, a distance to the nearest cell border.
import * as THREE from 'three/webgpu';
import { texture } from 'three/tsl';

export function mulberry(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const S = 256, rnd = mulberry(5), turn = Float32Array.from({ length: 4096 }, () => rnd() * 6.2832), jx = Float32Array.from({ length: 4096 }, rnd), jy = Float32Array.from({ length: 4096 }, rnd), fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function gradient(x, y, period, salt) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, g = (i, j) => { const a = turn[(((yi + j) % period) * 67 + ((xi + i) % period) + salt * 131) & 4095]; return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j); };
  const u = fade(fx), v = fade(fy), a = g(0, 0) + (g(1, 0) - g(0, 0)) * u, b = g(0, 1) + (g(1, 1) - g(0, 1)) * u; return a + (b - a) * v;
}
const layers = (x, y, period, n, salt) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += gradient(x * period, y * period, period, salt + i) * a; a *= 0.5; period *= 2; } return s; };
const data = new Uint8Array(S * S * 4), C = 12;
for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
  const x = i / S, y = j / S, cx = x * C, cy = y * C, xi = Math.floor(cx), yi = Math.floor(cy); let d1 = 9, d2 = 9;
  for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = ((yi + b + C) % C) * C + ((xi + a + C) % C), d = Math.hypot(xi + a + jx[k] - cx, yi + b + jy[k] - cy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  const k = (j * S + i) * 4; data[k] = 255 * Math.min(1, Math.max(0, 0.5 + layers(x, y, 4, 5, 0) * 0.95)); data[k + 1] = 255 * Math.min(1, Math.max(0, 0.5 + layers(x, y, 16, 4, 9) * 0.95)); data[k + 2] = 255 * Math.min(1, d1); data[k + 3] = 255 * Math.min(1, d2 - d1);
}
export const noiseTexture = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
noiseTexture.wrapS = noiseTexture.wrapT = THREE.RepeatWrapping; noiseTexture.magFilter = THREE.LinearFilter; noiseTexture.minFilter = THREE.LinearMipmapLinearFilter; noiseTexture.generateMipmaps = true; noiseTexture.anisotropy = 4; noiseTexture.needsUpdate = true;
export const noise = (uv, level) => (level === undefined ? texture(noiseTexture, uv) : texture(noiseTexture, uv).level(level));
