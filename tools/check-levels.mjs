// Builds every level and reports how far things move while settling, and whether anything rings or breaks by itself.
//   node tools/check-levels.mjs [id …]        SVG=dir also draws each one
import { writeFileSync } from 'node:fs';
import { LEVELS } from '../src/levels/levels.js';
import { createWorld, active, step } from '../src/sim/physics.js';
import { builder } from '../src/sim/builder.js';
import { createMatch, tick } from '../src/sim/match.js';
const only = process.argv.slice(2);
for (const l of LEVELS) {
  if (only.length && !only.includes(l.id)) continue;
  const raw = { world: createWorld(l.seed), grounds: [], bells: [], movers: [] }; l.build(builder(raw)); const start = new Map(raw.world.bodies.map((b) => [b.id, [b.x, b.y, b.angle, b.data]]));
  const m = createMatch(l), moved = m.world.bodies.filter((b) => b.kind === 'dynamic').map((b) => { const s = start.get(b.id); return [Math.hypot(b.x - s[0], b.y - s[1]), Math.abs(b.angle - s[2]), b.data.mat || b.data.type, b.x, b.data.sail || b.data.hung]; }).filter((d) => !d[4]).sort((a, b) => b[0] - a[0]);
  const asleep = !active(m.world); for (let i = 0; i < 1200; i++) tick(m);
  const bad = m.events.filter((e) => ['ring', 'break', 'gone', 'snap', 'blast', 'crack'].includes(e.type)), top = moved[0];
  console.log(l.id.padEnd(13), String(m.world.bodies.length).padStart(3), 'bodies', asleep ? 'asleep' : 'AWAKE ', 'most moved', top[0].toFixed(2), top[1].toFixed(2), `${top[2]}@${top[3].toFixed(1)}`, bad.length ? 'EVENTS ' + bad.map((e) => e.type + '@' + e.x.toFixed(1)).join(' ') : '');
  if (process.env.SVG) writeFileSync(`${process.env.SVG}/${l.id}.svg`, draw(createMatch(l), l));
}
export function draw(m, l) {
  const col = { timber: '#c58b52', slate: '#76808f', ice: '#a9dcf5', iron: '#3d4350', bale: '#e9cf6a', cheese: '#ffc21f', charge: '#e2342b', bell: '#d9a017', ground: '#6c9a5b', hub: '#222', gondola: '#444' };
  const s = m.world.bodies.map((b) => { const f = col[b.data.mat || b.data.type]; if (!b.poly) return `<circle cx="${b.x}" cy="${-b.y}" r="${b.r}" fill="${f}" stroke="#222" stroke-width=".04"/>`; const p = []; for (let i = 0; i < b.poly.length; i += 2) p.push(`${(b.x + b.c * b.poly[i] - b.s * b.poly[i + 1]).toFixed(2)},${(-(b.y + b.s * b.poly[i] + b.c * b.poly[i + 1])).toFixed(2)}`); return `<polygon points="${p.join(' ')}" fill="${f}" stroke="#222" stroke-width=".04"/>`; });
  const c = m.clover ? `<circle cx="${m.clover.x}" cy="${-m.clover.y}" r=".5" fill="none" stroke="#0a0" stroke-width=".15"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -13 36 16" width="720" height="320"><rect x="-3" y="-13" width="36" height="16" fill="#eef"/>${s.join('')}${c}<circle cx="0" cy="-3.4" r=".55" fill="#fff" stroke="#000" stroke-width=".05"/><text x="-2.5" y="-11.8" font-size="1">${l.id} ${l.name}: ${l.rams.join(' ')}</text></svg>`;
}
