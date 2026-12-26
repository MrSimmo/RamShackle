// Visual tiers. `scale` is render size relative to the output; temporal upscaling fills in the rest.
// `maxPixels` caps the output, so a 5K screen does not cost more than the tier was tuned for.
export const TIERS = {
  low: { label: 'Low', order: 0, maxPixels: 0.95e6, maxRatio: 1.25, scale: 1, msaa: 0, taa: false, ao: false, bloom: false, shafts: 0, dof: 0, blur: false, shadow: 1024, shells: 12, wool: 10, grass: 7000, trees: 700, sparks: 4000, ridge: 128, clouds: 3 },
  medium: { label: 'Medium', order: 1, maxPixels: 2.2e6, maxRatio: 1.75, scale: 1, msaa: 4, taa: false, ao: false, bloom: true, shafts: 10, dof: 0, blur: false, shadow: 2048, shells: 20, wool: 16, grass: 22000, trees: 1600, sparks: 12000, ridge: 192, clouds: 4 },
  high: { label: 'High', order: 2, maxPixels: 4.2e6, maxRatio: 2, scale: 0.75, msaa: 0, taa: true, ao: true, bloom: true, shafts: 18, dof: 16, blur: true, shadow: 3072, shells: 30, wool: 22, grass: 60000, trees: 3200, sparks: 40000, ridge: 288, clouds: 5 },
  ultra: { label: 'Ultra', order: 3, maxPixels: 8.3e6, maxRatio: 2, scale: 0.9, msaa: 0, taa: true, ao: true, bloom: true, shafts: 26, dof: 28, blur: true, shadow: 4096, shells: 44, wool: 30, grass: 140000, trees: 5200, sparks: 100000, ridge: 448, clouds: 6 },
};
export const TIER_NAMES = Object.keys(TIERS);
const M4_IPADS = ['2752x2064', '2420x1668']; // panels that only came with an M4 or later, in real pixels

// A first guess from what the browser tells us; the frame-time governor corrects it.
// Safari never reports more than 8 cores on a Mac, so 8 has to be enough for the top tier.
export function guessTier(webgpu) {
  const touch = matchMedia('(pointer: coarse)').matches, cores = navigator.hardwareConcurrency || 4, side = [screen.width, screen.height].map((v) => Math.round(v * devicePixelRatio)).sort((a, b) => b - a);
  if (!webgpu) return touch ? 'low' : cores >= 8 ? 'high' : 'medium';
  if (touch) return M4_IPADS.includes(side.join('x')) ? 'ultra' : side[0] * side[1] > 3.7e6 && Math.min(screen.width, screen.height) >= 768 ? 'high' : 'medium';
  return cores >= 8 ? 'ultra' : 'medium';
}

// Watches frame times and steps quality down, first by resolution and then by tier. It never steps up during
// play: a picture that keeps changing its mind is worse than a slightly softer one. The exception is a display that
// is held to a low rate (30 a second in a phone's power saving): if far fewer pixels change nothing, it undoes the
// step and leaves quality alone.
export class Governor {
  constructor(gfx, dropTier) { this.gfx = gfx; this.dropTier = dropTier; this.times = []; this.hold = 2; this.enabled = true; this.from = 0; }
  frame(dt) {
    if (!this.enabled || dt > 0.25) return; // a pause or a hidden tab says nothing about speed
    if (this.hold > 0) { this.hold -= dt; return; }
    this.times.push(dt); if (this.times.length < 90) return;
    const t = this.times.sort((a, b) => a - b), mid = t[45], g = this.gfx; this.times = [];
    if (mid < 0.0195) { this.from = 0; return; }
    if (g.dynamicScale <= 0.66 && this.from && mid > this.from * 0.9 && mid < 0.045) { g.setDynamicScale(1); this.enabled = false; return; }
    if (g.dynamicScale > 0.66) this.from ||= mid; if (g.dynamicScale > 0.66) g.setDynamicScale(Math.max(0.62, g.dynamicScale * (mid > 0.03 ? 0.75 : 0.87))); else if (g.tier.order > 0) { this.from = 0; this.dropTier(TIER_NAMES[g.tier.order - 1]); }
    this.hold = 1.5;
  }
}
