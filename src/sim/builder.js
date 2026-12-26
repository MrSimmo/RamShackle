// The words levels are written in. Every y is the underside of the thing placed, and helpers that stack
// return the height of their top, so a tower reads from the ground up.
import { BELLS, BELL_SHAPE, MATERIALS } from './materials.js';
import { addBody, addBox, addPin, addRope } from './physics.js';

export function builder(m) {
  const w = m.world, k = {
    // Flat ground from x0 to x1 with its surface at y. Gaps between grounds are drops.
    ground(x0, x1, y = 0, depth = 14) { const b = addBox(w, { x: (x0 + x1) / 2, y: y - depth / 2, w2: (x1 - x0) / 2, h2: depth / 2, kind: 'static', friction: 0.8, data: { type: 'ground', x0, x1, y, depth } }); m.grounds.push(b); return y; },
    // A fixed ledge or outcrop: any convex outline, counter-clockwise. Sails share a team with their tower, so they pass it.
    rock(points, look = 'rock') { const b = addBody(w, { x: 0, y: 0, poly: points, kind: 'static', friction: 0.75, team: look === 'tower' ? 9 : 0, data: { type: 'ground', look, points } }); m.grounds.push(b); return b; },
    block(x, y, width, height, mat = 'timber', o = {}) { return k.piece(addBox(w, { x, y: y + height / 2, w2: width / 2, h2: height / 2, ...phys(mat), angle: o.angle || 0 }), mat, o); },
    poly(points, mat, o = {}) { return k.piece(addBody(w, { x: o.x || 0, y: o.y || 0, poly: points, ...phys(mat) }), mat, o); },
    piece(b, mat, o = {}) { const M = MATERIALS[mat], hp = M.hp * Math.sqrt(b.area) * (o.tough || 1); b.data = { type: 'block', mat, hp, max: hp, gen: 0, age: 0, paint: o.paint ?? null }; return b; },
    post(x, y, h, mat = 'timber', width = 0.36) { k.block(x, y, width, h, mat); return y + h; },
    beam(x0, x1, y, mat = 'timber', h = 0.32) { k.block((x0 + x1) / 2, y, x1 - x0, h, mat); return y + h; },
    // Two posts and a beam: one storey.
    frame(x, y, width, h, mat = 'timber', o = {}) { const t = o.post || 0.36, over = o.over ?? 0.25; k.post(x - width / 2 + t / 2, y, h, o.posts || mat, t); k.post(x + width / 2 - t / 2, y, h, o.posts || mat, t); return k.beam(x - width / 2 - over, x + width / 2 + over, y + h, mat, o.beam || 0.32); },
    roof(x, y, width, h, mat = 'timber', o = {}) { k.poly([-width / 2, 0, width / 2, 0, 0, h], mat, { x, y, ...o }); return y + h; },
    wall(x, y, cols, rows, size, mat = 'slate') { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) k.block(x + (c - (cols - 1) / 2) * size[0], y + r * size[1], size[0] - 0.01, size[1], mat); return y + rows * size[1]; },
    bale(x, y, r = 0.7) { k.piece(addBody(w, { x, y: y + r, r, ...phys('bale'), spinDrag: 1.5 }), 'bale'); return y + 2 * r; },
    cheese(x, y, r = 0.8) { k.piece(addBody(w, { x, y: y + r, r, ...phys('cheese') }), 'cheese'); return y + 2 * r; },
    charge(x, y) { k.block(x, y, 0.7, 0.95, 'charge'); return y + 0.95; },
    bell(x, y, size = 'small', note = m.bells.length) {
      const B = BELLS[size], b = addBody(w, { x, y: y + 0.9 * B.size, poly: BELL_SHAPE.map((v) => v * B.size), density: B.density, friction: 0.5, bounce: 0.15 });
      b.data = { type: 'bell', size, rung: false, note, last: -1 }; m.bells.push(b); return b;
    },
    // A bell on a short rope under `from` (a block or a fixed thing), its crown `drop` below x, y.
    hang(from, x, y, size = 'small', drop = 0.35) { const s = BELLS[size].size, b = k.bell(x, y - drop - 1.76 * s, size); addRope(w, from, b, x, y, x, y - drop, { strength: size === 'great' ? 1.6 : 0.9 }); b.data.hung = true; return b; },
    clover(x, y) { m.clover = { x, y, taken: false }; },
    seesaw(x, y, width, mat = 'timber', pivot = 1) { const p = k.rock([x - 0.5, y, x + 0.5, y, x + 0.1, y + pivot, x - 0.1, y + pivot], 'pivot'), b = k.block(x, y + pivot + 0.02, width, 0.3, mat, { tough: 4 }); addPin(w, p, b, x, y + pivot + 0.17, { drag: 0.6 }); return b; },
    // Sails turning about x, y: two crossed blades driven by the wind.
    mill(x, y, length = 2.6, speed = 0.9, mat = 'timber') {
      const hub = addBody(w, { x, y, r: 0.25, kind: 'static', ghost: false, team: 9, data: { type: 'hub' } }), a = k.block(x, y - 0.17, length * 2, 0.34, mat, { tough: 9 });
      a.team = 9; a.data.sail = true; addPin(w, hub, a, x, y, { motor: speed, torque: 260 }); return a;
    },
    // Planks strung end to end between two fixed points; each joint is a pin that a hard enough blow pulls apart.
    bridge(x0, x1, y, planks) {
      const length = (x1 - x0) / planks, end = (x) => addBody(w, { x, y: y - 0.12, r: 0.1, kind: 'static', team: 9, data: { type: 'hub' } }); let last = end(x0);
      for (let i = 0; i < planks; i++) { const b = k.block(x0 + (i + 0.5) * length, y - 0.24, length - 0.06, 0.24, 'timber', { tough: 1.5 }); b.team = 9; addPin(w, last, b, x0 + i * length, y - 0.12, { strength: 3.2, drag: 1 }); last = b; }
      addPin(w, last, end(x1), x1, y - 0.12, { strength: 3.2, drag: 1 });
    },
    // A cable-car platform that travels between two x positions and carries what stands on it.
    gondola(x0, x1, y, width = 2.4, period = 9) { const b = addBox(w, { x: x0, y: y - 0.15, w2: width / 2, h2: 0.15, kind: 'moving', friction: 0.95, data: { type: 'gondola', x0, x1, period, width } }); m.movers.push(b); return b; },
  };
  return k;
}
const phys = (mat) => { const M = MATERIALS[mat]; return { density: M.density, friction: M.friction, bounce: M.bounce }; };
