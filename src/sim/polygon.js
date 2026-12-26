// Convex polygons as flat arrays [x0, y0, x1, y1, …], counter-clockwise.
import { between, hypot } from './math.js';

export const box = (hw, hh) => [-hw, -hh, hw, -hh, hw, hh, -hw, hh];

export function area(p) {
  let a = 0;
  for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; }
  return a / 2;
}

// Area, centre of mass, and second moment about that centre for unit density.
export function massOf(p) {
  let a = 0, cx = 0, cy = 0, inertia = 0;
  const ox = p[0], oy = p[1];
  for (let i = 2; i + 3 < p.length; i += 2) {
    const ax = p[i] - ox, ay = p[i + 1] - oy, bx = p[i + 2] - ox, by = p[i + 3] - oy, d = ax * by - ay * bx;
    a += d / 2; cx += d * (ax + bx) / 6; cy += d * (ay + by) / 6;
    inertia += d * (ax * ax + ax * bx + bx * bx + ay * ay + ay * by + by * by) / 12;
  }
  cx /= a; cy /= a;
  return { area: a, x: cx + ox, y: cy + oy, inertia: inertia - a * (cx * cx + cy * cy) };
}

// Keeps the part where nx*x + ny*y <= d.
export function clip(p, nx, ny, d) {
  const out = [], n = p.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n, a = nx * p[i] + ny * p[i + 1] - d, b = nx * p[j] + ny * p[j + 1] - d;
    if (a <= 0) out.push(p[i], p[i + 1]);
    if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const t = a / (a - b); out.push(p[i] + (p[j] - p[i]) * t, p[i + 1] + (p[j + 1] - p[i + 1]) * t); }
  }
  return tidy(out);
}

// Drops corners closer than 1 cm: they give useless edge normals.
function tidy(p) {
  const out = [];
  for (let i = 0; i < p.length; i += 2) {
    const k = out.length;
    if (k && hypot(p[i] - out[k - 2], p[i + 1] - out[k - 1]) < 0.01) continue;
    out.push(p[i], p[i + 1]);
  }
  while (out.length > 2 && hypot(out[0] - out[out.length - 2], out[1] - out[out.length - 1]) < 0.01) out.length -= 2;
  return out;
}

// Cuts a polygon into the cells nearest each site.
export function cells(p, sites) {
  return sites.map((s, i) => {
    let c = p;
    for (let j = 0; j < sites.length && c.length >= 6; j++) {
      if (j === i) continue;
      const nx = sites[j][0] - s[0], ny = sites[j][1] - s[1];
      c = clip(c, nx, ny, (nx * (sites[j][0] + s[0]) + ny * (sites[j][1] + s[1])) / 2);
    }
    return c;
  }).filter((c) => c.length >= 6 && area(c) > 0.002);
}

// Break patterns. `x, y` is the point struck, in the polygon's own frame.
export function shatter(p, x, y, style, owner) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < p.length; i += 2) { minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]); minY = Math.min(minY, p[i + 1]); maxY = Math.max(maxY, p[i + 1]); }
  const w = maxX - minX, h = maxY - minY, along = w >= h, long = along ? w : h, thick = along ? h : w;
  if (style === 'splinter' && long > thick * 1.7) {
    // Timber snaps across at the blow, then one side splits along the grain.
    const at = Math.min(Math.max(along ? x : y, (along ? minX : minY) + long * 0.22), (along ? maxX : maxY) - long * 0.22), lean = between(owner, -0.5, 0.5);
    const nx = along ? 1 : lean, ny = along ? lean : 1, d = at + lean * (along ? (minY + maxY) / 2 : (minX + maxX) / 2);
    const parts = [clip(p, nx, ny, d), clip(p, -nx, -ny, -d)], k = parts[0].length < 6 ? 1 : parts[1].length < 6 ? 0 : area(parts[0]) > area(parts[1]) ? 0 : 1;
    if (long > thick * 4.5 && parts[k].length >= 6) {
      const tilt = between(owner, -0.07, 0.07), mx = along ? tilt : 1, my = along ? 1 : tilt, c = massOf(parts[k]), e = mx * c.x + my * c.y;
      parts.splice(k, 1, clip(parts[k], mx, my, e), clip(parts[k], -mx, -my, -e));
    }
    return parts.filter((c) => c.length >= 6 && area(c) > 0.002);
  }
  const n = style === 'shards' ? 7 : style === 'splinter' ? 3 : 5, sites = [];
  const reach = style === 'shards' ? 0.75 : 0.95;
  for (let i = 0; i < n; i++) sites.push([minX + w * between(owner, 0.5 - reach / 2, 0.5 + reach / 2), minY + h * between(owner, 0.5 - reach / 2, 0.5 + reach / 2)]);
  // Pieces are smaller near the blow.
  for (let i = 0; i < 2; i++) sites.push([Math.min(maxX, Math.max(minX, x + between(owner, -0.18, 0.18) * w)), Math.min(maxY, Math.max(minY, y + between(owner, -0.18, 0.18) * h))]);
  return cells(p, sites);
}
