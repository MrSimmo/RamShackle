// The title: the name of the game, built from boards on the meadow. Pressing Play sends Bram through it.
import { boards } from '../ui/planks.js';
import { setMass, wake } from '../sim/physics.js';
export function titleLevel(tall) {
  return { id: 'title', place: 'larkrise', name: 'Ramshackle', rams: ['bram'], par: 1, seed: 9, build(k) {
    k.ground(-34, 66); const S = tall ? 2.75 : 2.9, lines = tall ? [['RAM', 1.02, 0], ['SHACKLE', 0, 3]] : [['RAMSHACKLE', 0, 0]];
    for (const [text, up, from] of lines) { const { list, width } = boards(text), size = tall && text === 'RAM' ? S * 1.25 : S, x0 = tall ? 12 - width * size / 2 : 7.2; for (const b of list) { const o = k.block(x0 + b.x * size, up * S * 1.12 + 0.34 + b.y * size - b.width * size / 2, b.length * size, b.width * size, 'timber', { angle: b.angle }); o.kind = 'static'; setMass(o, 0.5); o.team = 20 + from + b.letter; o.awake = false; o.data.hp = o.data.max = 60; o.data.letter = from + b.letter; } }
    k.bell(63, 0);
  } };
}
// Lets go of the letters from the first one hit outwards.
export function topple(m, x, dt) { m.fall = (m.fall ?? 0) + dt * 26; for (const b of m.world.bodies) if (b.kind === 'static' && b.data.letter !== undefined && Math.abs(b.x - x) < m.fall) { b.kind = 'dynamic'; setMass(b, 0.5); b.awake = true; b.still = 0; wake(m.world, b); const k = 1 / (1 + Math.abs(b.x - x) * 0.12); b.vx += (3 + ((b.id * 7) % 5)) * k; b.vy += (2.5 + ((b.id * 13) % 6)) * k; b.w += (((b.id * 31) % 9) - 4) * 0.9 * k; } }
