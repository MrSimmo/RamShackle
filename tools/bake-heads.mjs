// Sculpts the six heads from blended distance fields and meshes them with surface nets.
//   node tools/bake-heads.mjs   → assets/data/heads.bin.gz
// Head space: +z is where the nose points, +y up, the skull about 0.5 across. src/cast/ram.js places the eyes and horns.
// File: uint32 count of JSON bytes, JSON [{ id, verts, tris }], then per head: int16 xyz, int8 normal xyz, uint8 rgb, uint16 indices.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const hex = (h) => [h >> 16, (h >> 8) & 255, h & 255].map((v) => v / 255), mix = (a, b, t) => a + (b - a) * t, sat = (v) => Math.min(1, Math.max(0, v)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; }, smax = (a, b, k) => -smin(-a, -b, k);
const ball = (x, y, z, r) => Math.hypot(x, y, z) - r, egg = (x, y, z, a, b, c) => { const k0 = Math.hypot(x / a, y / b, z / c), k1 = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1; };
const cone = (p, a, b, r1, r2) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], t = sat((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t); };

const HEADS = {
  bram: { face: 0x8a4c2c, muzzle: 0xf4e0c2, nose: 0x3a1f18, ear: 0xe09a80, long: 0.62, wide: 1.05, jaw: 0.32, earSize: 1.1, droop: 0.35, brow: 0.05, smile: 0.5 },
  echo: { face: 0xf6dfb8, muzzle: 0xfff1da, nose: 0xe08a86, ear: 0xf0a79a, long: 0.46, wide: 0.98, jaw: 0.28, earSize: 1.15, droop: 0.05, brow: 0, smile: 0.7 },
  kid: { face: 0x8a5632, muzzle: 0xf3e6d2, nose: 0x3a2620, ear: 0xd9a08a, long: 0.74, wide: 0.82, jaw: 0.25, earSize: 1.25, droop: -0.15, brow: 0.03, smile: 0.35 },
  nimbus: { face: 0x9aa7bd, muzzle: 0xc3cddd, nose: 0x3d4660, ear: 0x7f8aa8, long: 0.56, wide: 1.02, jaw: 0.33, earSize: 1.0, droop: 0.5, brow: 0.07, smile: -0.15 },
  ingot: { face: 0x3b3f47, muzzle: 0x50555f, nose: 0x1b1d22, ear: 0x5b5058, long: 0.58, wide: 1.22, jaw: 0.42, earSize: 0.8, droop: 0.2, brow: 0.12, smile: -0.3 },
  umbra: { face: 0x15101f, muzzle: 0x1f1730, nose: 0x07050c, ear: 0x3b2360, long: 0.60, wide: 0.92, jaw: 0.28, earSize: 1.1, droop: -0.05, brow: 0.06, smile: 0.2 },
};
function field(o) {
  const L = o.long, W = o.wide;
  return (x, y, z) => {
    const s = Math.abs(x), p = [s, y, z];
    let d = egg(x, y - 0.17, z + 0.08, 0.5 * W, 0.54, 0.54);
    d = smin(d, cone([x / W, y, z], [0, -0.08, 0.16], [0, -0.30, 0.16 + L], 0.40, o.jaw), 0.24);
    d = smin(d, ball(s - 0.27 * W, y + 0.13, z - 0.2, 0.24), 0.16);
    d = smin(d, cone(p, [0.1, 0.40, 0.36], [0.38 * W, 0.36, 0.20], 0.05 + o.brow, 0.06 + o.brow * 0.7), 0.13);
    d = smin(d, cone([x, y, z], [0, -0.05, -0.25], [0, -0.42, -0.85], 0.40, 0.44), 0.2);
    d = smax(d, -ball(s - 0.27 * W, y - 0.17, z - 0.45, 0.185), 0.07);                      // sockets
    const nz = 0.16 + L + o.jaw * 0.86, ny = -0.30 + o.jaw * 0.42;
    d = smin(d, egg(x, y - ny, z - nz, 0.16, 0.10, 0.075), 0.05);                           // nose
    d = smax(d, -egg(s - 0.075, y - ny + 0.012, z - nz - 0.075, 0.034, 0.028, 0.06), 0.02);
    const my = -0.30 - o.jaw * 0.38 + o.smile * s * s * 1.6;                                // mouth
    d += 0.035 * Math.exp(-(((y - my) / 0.018) ** 2)) * smooth(0.1 + L * 0.4, 0.25 + L * 0.6, z) * smooth(0.30, 0.20, s) + 0.022 * Math.exp(-((x / 0.014) ** 2)) * smooth(ny - 0.03, ny - 0.07, y) * smooth(my - 0.01, my + 0.02, y) * smooth(0.1 + L * 0.5, 0.2 + L, z);
    const e = o.earSize, a = -o.droop, ca = Math.cos(a), sa = Math.sin(a), ex = s - 0.40 * W, ey = y - 0.26, u = ex * ca + ey * sa, v = -ex * sa + ey * ca, w = z + 0.10 - u * 0.12;
    let ear = egg(u - 0.33 * e, v, w, 0.36 * e, 0.15 * e, 0.065); ear = smax(ear, -egg(u - 0.35 * e, v, w - 0.075, 0.27 * e, 0.095 * e, 0.06), 0.03);
    return smin(d, ear, 0.05);
  };
}
function paint(o, x, y, z, n, f) {
  const L = o.long, c = hex(o.face), m = hex(o.muzzle), k = hex(o.nose), e = hex(o.ear), s = Math.abs(x), nz = 0.16 + L + o.jaw * 0.86, ny = -0.30 + o.jaw * 0.42;
  const toMuzzle = smooth(0.18 + L * 0.35, 0.36 + L * 0.7, z), toNose = smooth(0.21, 0.15, Math.hypot(x * 0.95, (y - ny) * 1.6, z - nz)), inEar = smooth(0.46, 0.56, s) * smooth(0.15, 0.6, n[2]) * smooth(-0.02, 0.0, z + 0.14);
  let near = 0; for (let i = 1; i < 6; i++) { const h = i * 0.05; near += Math.max(0, h - f(x + n[0] * h, y + n[1] * h, z + n[2] * h)) / h / 5; }
  const shade = 1 - 0.75 * near; return c.map((v, i) => { let q = mix(v, m[i], toMuzzle); q = mix(q, e[i], inEar * 0.85); q = mix(q, k[i], toNose); return Math.round(sat(q * shade) * 255); });
}
function mesh(o) {
  const f = field(o), N = 72, lo = [-1.12, -1.0, -1.0], S = 2.4 / (N - 1), F = new Float32Array(N * N * N), id = new Int32Array(N * N * N).fill(-1), V = [], T = [], q = (i, j, k) => (k * N + j) * N + i;
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) F[q(i, j, k)] = f(lo[0] + i * S, lo[1] + j * S, lo[2] + k * S);
  for (let k = 0; k < N - 1; k++) for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) if (!(a & d)) { const b = a | d, va = F[q(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], vb = F[q(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))]; if ((va < 0) === (vb < 0)) continue; const t = va / (va - vb); n++; sx += (a & 1) + (d === 1 ? t : 0); sy += ((a >> 1) & 1) + (d === 2 ? t : 0); sz += (a >> 2) + (d === 4 ? t : 0); }
    if (n) { id[q(i, j, k)] = V.length; V.push([lo[0] + (i + sx / n) * S, lo[1] + (j + sy / n) * S, lo[2] + (k + sz / n) * S]); }
  }
  const quad = (a, b, c, d, flip) => { if (Math.min(a, b, c, d) < 0) return; if (flip) T.push(a, c, b, a, d, c); else T.push(a, b, c, a, c, d); };
  for (let k = 1; k < N - 1; k++) for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const v = F[q(i, j, k)] < 0;
    if (v !== F[q(i + 1, j, k)] < 0) quad(id[q(i, j - 1, k - 1)], id[q(i, j, k - 1)], id[q(i, j, k)], id[q(i, j - 1, k)], !v);
    if (v !== F[q(i, j + 1, k)] < 0) quad(id[q(i - 1, j, k - 1)], id[q(i - 1, j, k)], id[q(i, j, k)], id[q(i, j, k - 1)], !v);
    if (v !== F[q(i, j, k + 1)] < 0) quad(id[q(i - 1, j - 1, k)], id[q(i, j - 1, k)], id[q(i, j, k)], id[q(i - 1, j, k)], !v);
  }
  const E = 0.004, pos = new Int16Array(V.length * 3), nor = new Int8Array(V.length * 3), col = new Uint8Array(V.length * 3);
  V.forEach((p, i) => { for (let r = 0; r < 3; r++) { const d = f(...p), g = [0, 1, 2].map((a) => { const u = [...p], w = [...p]; u[a] += E; w[a] -= E; return (f(...u) - f(...w)) / (2 * E); }), l = Math.hypot(...g) || 1; if (r < 2) for (let a = 0; a < 3; a++) p[a] -= d * g[a] / (l * l); else { const n = g.map((v) => v / l); paint(o, ...p, n, f).forEach((c, a) => { col[i * 3 + a] = c; }); n.forEach((v, a) => { nor[i * 3 + a] = Math.round(v * 127); pos[i * 3 + a] = Math.round(p[a] * 16000); }); } } });
  return { pos, nor, col, idx: new Uint16Array(T), verts: V.length, tris: T.length / 3 };
}
const list = [], parts = [];
for (const [id, o] of Object.entries(HEADS)) { const m = mesh(o); if (m.verts > 65535) throw new Error('too many vertices'); list.push({ id, verts: m.verts, tris: m.tris }); for (const a of [m.pos, m.nor, m.col, m.idx]) parts.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); }
const json = Buffer.from(JSON.stringify(list)), size = Buffer.alloc(4); size.writeUInt32LE(json.length); const out = gzipSync(Buffer.concat([size, json, ...parts]), { level: 9 });
writeFileSync(fileURLToPath(new URL('../assets/data/heads.bin.gz', import.meta.url)), out); console.log(list.map((l) => `${l.id} ${l.verts}v ${l.tris}t`).join(', '), (out.length / 1024).toFixed(0), 'KB');
