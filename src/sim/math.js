// Exact-arithmetic helpers. Math.sin and friends may differ in the last digit between machines, and in a
// falling tower that digit becomes a different result, so the simulation uses only + - * / sqrt floor (ADR-0002).
export const PI = 3.141592653589793;
const TAU = PI * 2;

export function sin(a) {
  a -= Math.floor(a / TAU + 0.5) * TAU;
  if (a > PI / 2) a = PI - a; else if (a < -PI / 2) a = -PI - a;
  const q = a * a;
  return a * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800 + q / 6227020800))))));
}
export const cos = (a) => sin(a + PI / 2);
export const hypot = (x, y) => Math.sqrt(x * x + y * y);
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// Mulberry32. The state lives in the object it belongs to, so cloning a world clones its luck.
export function random(owner) {
  owner.seed = (owner.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(owner.seed ^ (owner.seed >>> 15), 1 | owner.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const between = (owner, lo, hi) => lo + (hi - lo) * random(owner);
