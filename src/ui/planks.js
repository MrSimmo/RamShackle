// The game's own lettering: every letter is knocked together from boards. The interface draws them flat as SVG;
// the title screen builds the same boards in the simulation, where a ram can knock them down.
const B = 0.18; // board width, for letters one unit high
// Each letter: width, then boards as x0 y0 x1 y1 from end to end.
const LETTERS = {
  A: [0.86, '.12 0 .38 1', '.74 0 .48 1', '.17 .32 .69 .32'], B: [0.72, '.11 0 .11 1', '.04 .91 .56 .82', '.55 .86 .16 .54', '.12 .55 .64 .34', '.63 .36 .05 .09'], C: [0.70, '.12 0 .12 1', '.04 .91 .67 .91', '.04 .09 .67 .09'],
  D: [0.76, '.11 0 .11 1', '.04 .91 .58 .80', '.62 .90 .62 .10', '.04 .09 .58 .20'], E: [0.66, '.11 0 .11 1', '.04 .91 .62 .91', '.06 .51 .52 .51', '.04 .09 .64 .09'], F: [0.64, '.11 0 .11 1', '.04 .91 .62 .91', '.06 .51 .52 .51'],
  G: [0.76, '.12 0 .12 1', '.04 .91 .68 .91', '.04 .09 .70 .09', '.64 .02 .64 .50', '.40 .47 .74 .47'], H: [0.78, '.12 0 .12 1', '.66 0 .66 1', '.06 .50 .72 .50'], I: [0.24, '.12 0 .12 1'], J: [0.62, '.50 .04 .50 1', '.06 .09 .58 .09', '.11 .02 .11 .34'],
  K: [0.74, '.11 0 .11 1', '.12 .42 .60 .97', '.24 .56 .64 .03'], L: [0.62, '.11 0 .11 1', '.04 .09 .60 .09'], M: [0.98, '.12 0 .12 1', '.86 0 .86 1', '.14 .94 .50 .36', '.84 .94 .48 .36'], N: [0.80, '.12 0 .12 1', '.68 0 .68 1', '.12 .95 .68 .05'],
  O: [0.80, '.12 0 .12 1', '.68 0 .68 1', '.04 .91 .76 .91', '.04 .09 .76 .09'], P: [0.72, '.11 0 .11 1', '.04 .91 .66 .91', '.60 .98 .60 .42', '.06 .47 .66 .47'], Q: [0.82, '.12 0 .12 1', '.68 0 .68 1', '.04 .91 .76 .91', '.04 .09 .76 .09', '.44 .34 .80 -.08'],
  R: [0.74, '.11 0 .11 1', '.04 .91 .66 .91', '.60 .98 .60 .44', '.06 .49 .66 .49', '.30 .48 .66 .02'], S: [0.70, '.06 .91 .66 .91', '.12 .98 .12 .44', '.05 .50 .65 .50', '.58 .56 .58 .02', '.04 .09 .64 .09'], T: [0.74, '.37 0 .37 1', '.02 .91 .72 .91'],
  U: [0.78, '.12 .02 .12 1', '.66 .02 .66 1', '.05 .09 .73 .09'], V: [0.82, '.10 1 .40 .02', '.72 1 .42 .02'], W: [1.08, '.09 1 .30 .02', '.99 1 .78 .02', '.32 .05 .54 .72', '.76 .05 .54 .72'], X: [0.78, '.10 0 .68 1', '.68 0 .10 1'], Y: [0.78, '.39 0 .39 .54', '.08 1 .40 .48', '.70 1 .38 .48'], Z: [0.72, '.04 .91 .68 .91', '.64 .92 .08 .08', '.04 .09 .68 .09'],
  0: [0.72, '.12 0 .12 1', '.60 0 .60 1', '.04 .91 .68 .91', '.04 .09 .68 .09'], 1: [0.42, '.28 0 .28 1', '.04 .74 .30 .92'], 2: [0.68, '.04 .91 .64 .91', '.57 .98 .57 .46', '.05 .50 .64 .50', '.11 .56 .11 .02', '.04 .09 .66 .09'], 3: [0.66, '.04 .91 .62 .91', '.16 .50 .62 .50', '.04 .09 .62 .09', '.55 0 .55 1'], 4: [0.70, '.11 .38 .11 1', '.04 .42 .68 .42', '.54 0 .54 1'],
  5: [0.68, '.05 .91 .64 .91', '.11 .98 .11 .44', '.04 .50 .64 .50', '.57 .56 .57 .02', '.03 .09 .63 .09'], 6: [0.70, '.12 0 .12 1', '.05 .91 .62 .91', '.05 .50 .66 .50', '.59 .56 .59 .02', '.04 .09 .66 .09'], 7: [0.66, '.03 .91 .63 .91', '.56 .95 .26 .01'], 8: [0.72, '.12 0 .12 1', '.60 0 .60 1', '.04 .91 .68 .91', '.06 .50 .66 .50', '.04 .09 .68 .09'], 9: [0.70, '.58 0 .58 1', '.04 .91 .66 .91', '.11 .98 .11 .44', '.05 .50 .64 .50', '.05 .09 .64 .09'],
  '’': [0.24, '.14 .98 .10 .72'], '!': [0.26, '.13 .30 .13 1', '.13 .02 .13 .17'], '-': [0.5, '.06 .48 .44 .48'], '?': [0.62, '.04 .91 .58 .91', '.52 .98 .52 .52', '.24 .50 .58 .54', '.29 .30 .29 .56', '.29 .02 .29 .17'], '.': [0.24, '.12 .01 .12 .16'], ',': [0.24, '.15 .16 .08 -.08'],
};
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const dice = (h) => () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Boards for a line of text: middle, length, width and angle, plus which letter each belongs to. The same text is always crooked in the same way.
export function boards(text, { crooked = 1 } = {}) {
  const r = dice(hash(text)), out = []; let x = 0, n = 0;
  for (const ch of text.toUpperCase().replace(/'/g, '’')) {
    if (ch === ' ') { x += 0.42; continue; } const L = LETTERS[ch]; if (!L) continue; const lean = (r() - 0.5) * 0.07 * crooked, drop = (r() - 0.5) * 0.05 * crooked;
    for (const s of L.slice(1)) { const [x0, y0, x1, y1] = s.split(' ').map(Number), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, over = (r() - 0.3) * 0.05 * crooked, a = Math.atan2(dy, dx) + (r() - 0.5) * 0.085 * crooked; out.push({ letter: n, x: x + mx + my * lean, y: my + drop, length: l + over, width: B * (0.94 + r() * 0.16), angle: a, tone: r(), skew: [r(), r(), r(), r()].map((v) => (v - 0.5) * 0.045 * crooked) }); }
    x += L[0] + 0.11; n++;
  }
  return { list: out, width: Math.max(0.1, x - 0.11), letters: n };
}
// The same boards as a flat picture. `label` is what a screen reader says.
export function planks(text, { paint = 'var(--snow)', edge = 'var(--snow-2)', nail = 'var(--brass)', label = text, crooked = 1 } = {}) {
  const { list, width } = boards(text, { crooked }), P = 100, f = (v) => v.toFixed(1), shapes = [], nails = [];
  for (const b of list) { const c = Math.cos(b.angle), s = Math.sin(b.angle), hl = b.length / 2, hw = b.width / 2, pt = (u, v) => `${f((b.x + c * u - s * v) * P)},${f((1 - (b.y + s * u + c * v)) * P)}`, q = [pt(-hl + b.skew[0], -hw), pt(hl + b.skew[1], -hw), pt(hl + b.skew[2], hw), pt(-hl + b.skew[3], hw)].join(' '); shapes.push(`<polygon points="${q}" fill="${edge}" transform="translate(0 5)"/><polygon points="${q}" fill="${paint}" style="filter:brightness(${(0.93 + b.tone * 0.07).toFixed(2)})"/>`); if (b.length > 0.3) for (const e of [-1, 1]) { const [x, y] = pt(e * (hl - 0.075), 0).split(','); nails.push(`<circle cx="${x}" cy="${y}" r="2.7" fill="${nail}"/>`); } }
  const safe = String(label).replace(/[<>&"]/g, ''); return `<svg class="planks" role="img" aria-label="${safe}" viewBox="-6 -8 ${f(width * P + 12)} 121" preserveAspectRatio="xMidYMid meet" style="--w:${(width + 0.12).toFixed(3)}">${shapes.join('')}${nails.join('')}</svg>`;
}
// Four corners each nudged a little, so no board in the interface is square. The same key always gives the same board.
export function crookedClip(key, amount = 5) { const r = dice(hash(key)), a = () => (r() * amount).toFixed(1) + 'px', b = () => `calc(100% - ${(r() * amount).toFixed(1)}px)`; return `polygon(${a()} ${a()}, ${b()} ${a()}, ${b()} ${b()}, ${a()} ${b()})`; }
