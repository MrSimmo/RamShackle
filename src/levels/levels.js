// All 36 levels, in the words of src/sim/builder.js. Units are metres; the crook stands at x = 3.
// After changing one, run `npm run solve -- <id>`: it proves the level can be won and records how (ADR-0002).
const plain = (k, y = 0) => k.ground(-34, 66, y);

export const PLACES = [
  { id: 'larkrise', name: 'Larkrise', line: 'Spring in the low meadows' },
  { id: 'rustholt', name: 'Rustholt', line: 'Larch woods at the end of autumn' },
  { id: 'hoarfell', name: 'Hoarfell', line: 'The glacier in midwinter' },
  { id: 'emberhorn', name: 'Emberhorn', line: 'Above the clouds, after dark' },
];

const L = [];
const level = (place, name, rams, par, build, more = {}) => { const n = L.filter((l) => l.place === place).length + 1; L.push({ id: `${place}-${n}`, place, number: n, name, rams: rams.split(' '), par, build, seed: L.length * 77 + 5, ...more }); };

// ---- Larkrise: timber, bales and cheese --------------------------------------------------------------------
level('larkrise', 'First ring', 'bram bram bram', 1, (k) => {
  plain(k); const t = k.frame(17, 0, 2.6, 2.4); k.bell(17, t, 'middle'); k.clover(10, 8.6);
}, { hint: 'aim' });
level('larkrise', 'Knock through', 'bram bram bram', 1, (k) => {
  plain(k); let t = k.frame(18, 0, 3.4, 2.6); k.bell(18, 0, 'middle'); t = k.frame(18, t, 2.4, 1.8); k.roof(18, t, 3.2, 1.3); k.clover(20.6, 7.6);
}, { hint: 'charge' });
level('larkrise', 'Hay loft', 'bram bram bram', 1, (k) => {
  plain(k); k.bale(15, 0, 0.9); k.bale(16.8, 0, 0.9);
  let t = k.frame(21, 0, 3.2, 2.7); k.bell(21, 0, 'small'); k.bell(21, t, 'small'); t = k.frame(21, t, 3.2, 1.7); k.bale(21, t, 0.55); k.clover(16, 4.6);
});
level('larkrise', 'Double vision', 'echo echo bram', 1, (k) => {
  plain(k); let a = k.frame(16, 0, 1.9, 2.2); a = k.frame(16, a, 1.9, 1.8); k.bell(16, a);
  let b = k.frame(23, 0, 1.9, 2.2); b = k.frame(23, b, 1.9, 1.8); b = k.frame(23, b, 1.9, 1.8); k.bell(23, b); k.clover(20, 11);
}, { hint: 'double' });
level('larkrise', 'Hanging about', 'bram echo bram', 1, (k) => {
  plain(k); k.post(15.2, 0, 4.6); k.post(20, 0, 4.6); k.post(24.8, 0, 4.6);
  const a = k.block(17.6, 4.6, 4.9, 0.36), b = k.block(22.5, 4.6, 4.8, 0.36); k.hang(a, 17.6, 4.6, 'small', 0.6); k.hang(b, 22.4, 4.6, 'small', 0.6); k.block(20, 4.96, 0.7, 0.7); k.clover(20, 3);
});
level('larkrise', 'The big cheese', 'bram bram echo', 2, (k) => {
  plain(k); k.rock([13, 0, 19.5, 0, 14, 3.4, 13, 3.4]); k.cheese(13.75, 3.4, 0.95);
  let t = k.frame(23.5, 0, 2.6, 2.1); k.bell(23.5, 0); t = k.frame(23.5, t, 2.6, 1.8); k.bell(23.5, t); k.frame(27.2, 0, 2.2, 3); k.bell(27.2, 0, 'middle'); k.clover(24, 9.4);
});
level('larkrise', 'Long table', 'bram echo bram', 2, (k) => {
  plain(k); for (const x of [16, 19, 22, 25]) k.post(x, 0, 2.2); k.beam(15.6, 20.4, 2.2); k.beam(20.5, 25.4, 2.2);
  k.bell(17.5, 0); k.bell(23.5, 0); for (const x of [16.6, 20.5, 24.4]) k.block(x, 2.52, 0.5, 1.5); k.beam(16, 20.4, 4.02); k.beam(20.5, 25, 4.02); k.bell(18.4, 2.52, 'small'); k.bale(22.6, 2.52, 0.6); k.clover(27.5, 5);
});
level('larkrise', 'Stilts', 'bram bram echo', 1, (k) => {
  plain(k); let t = k.frame(16.5, 0, 1.7, 3.2); t = k.frame(16.5, t, 1.7, 2.8); t = k.frame(16.5, t, 1.7, 2.2); k.block(16.5, t, 1.8, 1.1, 'timber', { tough: 2 });
  k.bell(24.5, 0, 'small'); k.block(23.2, 0, 0.4, 1.5); k.block(25.8, 0, 0.4, 1.5); k.bell(20.6, 0, 'small'); k.clover(17, 12);
});
level('larkrise', 'Larkrise Hall', 'bram echo bram echo', 2, (k) => {
  plain(k); let t = k.frame(17, 0, 3, 2.5); k.bell(17, 0); t = k.frame(17, t, 2.4, 1.9); k.roof(17, t, 3.2, 1.2);
  let u = k.frame(27, 0, 3, 2.5); k.bell(27, 0); u = k.frame(27, u, 2.4, 1.9); k.roof(27, u, 3.2, 1.2);
  k.post(20.4, 0, 4.8, 'timber', 0.5); k.post(23.6, 0, 4.8, 'timber', 0.5); const b = k.block(22, 4.8, 4.4, 0.45, 'timber', { tough: 1.6 }); k.hang(b, 22, 4.8, 'middle', 0.5); k.roof(22, 5.25, 4.6, 1.8); k.clover(22, 9.6);
});

// ---- Rustholt: slate, slopes and see-saws --------------------------------------------------------------------
level('rustholt', 'Dry stone', 'kid kid bram', 1, (k) => {
  plain(k); k.wall(16, 0, 1, 5, [1.3, 0.8]); k.bell(19.2, 0, 'middle'); k.block(20.9, 0, 0.4, 2.2); k.clover(14, 8.4);
}, { hint: 'kick' });
level('rustholt', 'Down the chimney', 'ingot ingot kid', 1, (k) => {
  plain(k); for (let i = 0; i < 4; i++) { k.block(17.2, i * 1.2, 0.7, 1.2, 'slate'); k.block(20, i * 1.2, 0.7, 1.2, 'slate'); } k.bell(18.6, 0, 'middle'); k.beam(17, 20.2, 4.8, 'timber', 0.26); k.clover(18.6, 8);
}, { hint: 'iron' });
level('rustholt', 'Up and down', 'ingot bram ingot', 1, (k) => {
  plain(k); k.seesaw(18, 0, 7, 'timber', 1.1); k.block(20.7, 1.42, 0.9, 0.9, 'slate');
  let t = k.frame(24.5, 0, 2.2, 2.6, 'slate', { post: 0.5 }); t = k.frame(24.5, t, 2.2, 1.8); k.bell(24.5, t); k.bell(24.5, 0); k.clover(15.2, 6.2);
});
level('rustholt', 'Lean on me', 'kid ingot kid', 2, (k) => {
  plain(k); let t = k.frame(17, 0, 2.8, 2.2, 'timber', { posts: 'slate', post: 0.5 }); k.bell(17, 0); t = k.frame(17, t, 2.8, 2); k.roof(17, t, 3.6, 1.4, 'slate');
  k.wall(22.4, 0, 1, 3, [1.2, 0.8]); k.bell(24.4, 0); k.beam(21.8, 25.8, 2.4); k.post(25.6, 0, 2.4, 'slate', 0.4); k.bell(23.6, 2.72); k.clover(20, 5.4);
});
level('rustholt', 'Cheese cellar', 'bram ingot kid', 2, (k) => {
  plain(k); k.rock([15, 0, 24, 0, 24, 0.6, 15, 4.2]); k.rock([12.9, 0, 15, 0, 15, 4.2, 12.9, 4.2]); k.cheese(13.9, 4.2, 1);
  for (const x of [25.6, 27, 28.4]) { k.block(x, 0, 0.45, 2.3, 'timber'); } k.bell(26.3, 0); k.bell(27.7, 0); k.beam(25.2, 28.8, 2.3); k.bell(27, 2.62, 'middle'); k.clover(19, 8);
});
level('rustholt', 'Under the ledge', 'kid kid ingot', 2, (k) => {
  plain(k); k.rock([19, 3.6, 25, 3.2, 25, 5.4, 19.8, 5]); k.rock([23.4, 0, 25, 0, 25, 3.3, 23.8, 3.3]); k.bell(21.6, 0, 'middle'); k.block(19.4, 0, 0.5, 3, 'timber', { tough: 2 }); k.bell(22, 5.2, 'small'); k.clover(18, 2);
});
level('rustholt', 'Twin chimneys', 'ingot kid ingot', 2, (k) => {
  plain(k); for (const x of [16.5, 24]) { for (let i = 0; i < 3; i++) { k.block(x - 1.15, i * 1.3, 0.6, 1.3, 'slate'); k.block(x + 1.15, i * 1.3, 0.6, 1.3, 'slate'); } k.bell(x, 0); k.beam(x - 1.5, x + 1.5, 3.9); }
  k.beam(17.6, 22.9, 4.22, 'timber', 0.34); k.bell(20.25, 4.56, 'middle'); k.clover(20.25, 1.6);
});
level('rustholt', 'Dominoes', 'bram kid ingot', 1, (k) => {
  plain(k); for (let i = 0; i < 6; i++) k.block(14.5 + i * 2.15, 0, 0.42, 3 + i * 0.12, 'slate', { tough: 2.5 }); k.bell(28, 0, 'middle'); k.beam(26.8, 29.2, 2.2); k.post(26.9, 0, 2.2); k.post(29.1, 0, 2.2); k.clover(23, 8);
});
level('rustholt', 'Rustholt Fold', 'ingot kid bram ingot', 2, (k) => {
  plain(k); k.wall(15.2, 0, 1, 4, [0.9, 0.9]); k.wall(24.8, 0, 1, 4, [0.9, 0.9]); k.wall(20, 0, 1, 4, [0.8, 0.9]);
  k.bell(17.6, 0); k.bell(22.4, 0); k.beam(14.6, 19.95, 3.6, 'timber', 0.4); k.beam(20.05, 25.4, 3.6, 'timber', 0.4); k.block(17.2, 4, 0.5, 2.2, 'slate'); k.block(22.8, 4, 0.5, 2.2, 'slate'); k.beam(16.4, 23.6, 6.2, 'timber', 0.4); k.bell(20, 4, 'great'); k.roof(20, 6.6, 7, 2, 'timber'); k.clover(27.5, 3);
});

// ---- Hoarfell: ice, avalanche charges, a cable car ------------------------------------------------------------
level('hoarfell', 'Thin ice', 'bram bram kid', 1, (k) => {
  plain(k); let t = k.frame(17, 0, 2.4, 2.2, 'ice'); t = k.frame(17, t, 2.4, 1.9, 'ice'); k.bell(17, t); k.bell(17, 0); let u = k.frame(21.6, 0, 2.4, 2.2, 'ice'); u = k.frame(21.6, u, 2.4, 1.9, 'ice'); k.bell(21.6, u); k.clover(19.3, 9);
});
level('hoarfell', 'Handle with care', 'bram kid bram', 1, (k) => {
  plain(k); k.wall(16, 0, 1, 3, [1, 0.9], 'slate'); k.charge(18.2, 0); k.wall(20.2, 0, 1, 3, [1, 0.9], 'slate'); k.beam(15.4, 20.8, 2.7, 'ice', 0.35); k.bell(18, 3.05); k.bell(22.2, 0); k.bell(14.4, 0); k.clover(18.2, 8);
}, { hint: 'charges' });
level('hoarfell', 'Weather warning', 'nimbus nimbus bram', 1, (k) => {
  plain(k); for (const x of [16, 18.6, 21.2]) k.block(x, 0, 0.5, 2.4, 'iron'); k.beam(15.6, 21.6, 2.4, 'iron', 0.4); k.bell(17.3, 0, 'middle'); k.bell(19.9, 0, 'middle'); k.block(17.3, 1.09, 0.5, 1.31, 'iron'); k.block(19.9, 1.09, 0.5, 1.31, 'iron'); k.clover(24, 6);
}, { hint: 'bolt' });
level('hoarfell', 'Cable car', 'echo nimbus bram', 2, (k) => {
  plain(k); k.gondola(15, 25, 5.4, 2.6, 8); k.bell(15, 5.4, 'middle'); let t = k.frame(20, 0, 2.6, 2.2, 'ice'); k.bell(20, 0); k.bell(20, t); k.clover(27.5, 8);
});
level('hoarfell', 'Icehouse', 'nimbus kid bram', 2, (k) => {
  plain(k); for (let r = 0; r < 4; r++) for (const x of [16, 22]) k.block(x, r * 0.95, 1, 0.95, 'ice'); k.beam(15.4, 22.6, 3.8, 'ice', 0.4); k.bell(18, 0); k.bell(20, 0); k.block(19, 0, 0.5, 3.8, 'iron');
  k.roof(19, 4.2, 6.4, 1.9, 'ice'); k.bell(24.6, 0, 'middle'); k.clover(13.4, 2.2);
});
level('hoarfell', 'Powder run', 'bram echo bram', 1, (k) => {
  plain(k); k.wall(12.6, 0, 1, 5, [0.9, 0.9], 'slate'); for (let i = 0; i < 4; i++) { const x = 15.5 + i * 3.4; k.charge(x, 0); k.beam(x - 1, x + 1, 0.95, 'ice', 0.3); k.bell(x, 1.25, i % 2 ? 'middle' : 'small'); } k.clover(20.6, 7.6);
});
level('hoarfell', 'Lightning rod', 'nimbus kid nimbus', 1, (k) => {
  plain(k); k.wall(15.4, 0, 1, 5, [1, 0.9], 'slate'); k.block(20, 0, 0.5, 5.6, 'iron'); const b = k.block(20, 5.6, 6, 0.4, 'iron'); k.hang(b, 17.8, 5.6, 'small', 0.5); k.hang(b, 22.2, 5.6, 'small', 0.5); k.block(20, 6, 0.4, 1.6, 'iron'); k.wall(24.6, 0, 1, 5, [1, 0.9], 'slate'); k.clover(17.6, 1.6);
});
level('hoarfell', 'The cornice', 'kid nimbus bram', 2, (k) => {
  plain(k); k.rock([20.2, 0, 31, 0, 31, 5, 21.4, 5]); k.wall(22.6, 5, 1, 3, [1, 0.9], 'ice'); k.bell(25.4, 5, 'small');
  k.wall(16.6, 0, 1, 3, [0.9, 0.9], 'ice'); k.bell(18.4, 0, 'middle'); k.block(19.7, 0, 0.5, 2.7, 'ice'); k.beam(16, 20.3, 2.7, 'ice', 0.35); k.bell(17.4, 3.05); k.clover(21, 8);
});
level('hoarfell', 'Hoarfell Station', 'nimbus echo kid bram', 2, (k) => {
  plain(k); k.gondola(13, 19.5, 6.8, 2.4, 9); k.bell(13, 6.8, 'small'); k.wall(22, 0, 1, 4, [0.9, 0.95], 'slate'); k.wall(27.6, 0, 1, 4, [0.9, 0.95], 'slate'); k.beam(21.4, 28.2, 3.8, 'ice', 0.45); k.charge(23.4, 0); k.bell(25.2, 0, 'middle');
  const t = k.frame(24.8, 4.25, 3.6, 2.3, 'ice', { posts: 'iron', post: 0.4 }); k.bell(24.8, 4.25, 'great'); k.roof(24.8, t, 4.6, 1.5, 'ice'); k.clover(16, 3);
});

// ---- Emberhorn: rock stacks over nothing, iron, sails ---------------------------------------------------------
const stacks = (k, ...list) => { k.ground(-34, 7, 0); for (const [x, w, y = 0] of list) k.ground(x - w / 2, x + w / 2, y); };
level('emberhorn', 'Mind the gap', 'bram kid bram', 1, (k) => {
  stacks(k, [16, 4], [23, 4, 1.2]); let t = k.frame(16, 0, 2.6, 2.4); k.bell(16, t); t = k.frame(23, 1.2, 2.6, 2.4); k.bell(23, 1.2); k.bell(23, t); k.clover(19.5, 1.4);
});
level('emberhorn', 'The black sheep', 'umbra umbra bram', 2, (k) => {
  stacks(k, [20, 11]); for (const x of [16.4, 19, 21.6, 24]) k.block(x, 0, 0.42, 2.4, 'timber'); k.beam(16, 21.58, 2.4); k.beam(21.62, 24.6, 2.4); k.bell(17.7, 0); k.bell(20.3, 0, 'middle'); k.bell(22.8, 0); k.bell(20.3, 2.72, 'middle'); k.clover(20, 8.4);
}, { hint: 'pull' });
level('emberhorn', 'Miller’s luck', 'bram ingot kid', 2, (k) => {
  stacks(k, [16.5, 5, 0], [25, 6, 0]); k.rock([16.1, 0, 16.9, 0, 16.7, 4.6, 16.3, 4.6], 'tower'); k.mill(16.5, 4.8, 2.5, 1); let t = k.frame(25, 0, 3, 2.4); k.bell(25, 0, 'middle'); t = k.frame(25, t, 2.4, 1.8); k.bell(25, t); k.clover(20.8, 5);
});
level('emberhorn', 'Ironmongery', 'umbra nimbus ingot', 1, (k) => {
  stacks(k, [20, 12]); k.block(16.4, 0, 0.6, 3, 'iron'); k.block(23.6, 0, 0.6, 3, 'iron'); k.beam(16, 24, 3, 'iron', 0.4); k.bell(18.2, 0); k.bell(20, 0, 'middle'); k.bell(21.8, 0); k.block(18.2, 0.775, 0.4, 2.2, 'timber'); k.block(21.8, 0.775, 0.4, 2.2, 'timber'); k.charge(20, 3.4); k.clover(27.6, 2.4);
});
level('emberhorn', 'Footbridge', 'ingot bram echo', 2, (k) => {
  stacks(k, [13.5, 3, 2], [27.5, 4, 2]); k.rock([12.2, 2, 12.6, 2, 12.6, 5, 12.2, 5], 'mast'); k.rock([28.4, 2, 28.8, 2, 28.8, 5, 28.4, 5], 'mast');
  k.bridge(15, 25.5, 2, 5); k.bell(18.2, 2.24); k.bell(20.3, 2.24, 'middle'); k.bell(22.4, 2.24); k.clover(20.3, -1.2);
});
level('emberhorn', 'Two mills', 'kid umbra bram', 2, (k) => {
  stacks(k, [15, 3.4], [21, 4.4, 1], [27.5, 3.6]); k.rock([14.7, 0, 15.3, 0, 15.15, 3.4, 14.85, 3.4], 'tower'); k.mill(15, 3.6, 2.2, -1.1); k.rock([27.2, 0, 27.8, 0, 27.65, 5, 27.35, 5], 'tower'); k.mill(27.5, 5.2, 2.4, 1.1);
  let t = k.frame(21, 1, 2.6, 2.1); k.bell(21, 1, 'middle'); t = k.frame(21, t, 2.6, 1.8); k.bell(21, t); k.clover(24.4, 2);
});
level('emberhorn', 'Roll call', 'ingot umbra kid', 2, (k) => {
  stacks(k, [21, 15]); k.rock([13.6, 0, 19, 0, 15, 2.6, 13.6, 2.6]); k.cheese(14.4, 2.6, 0.8); for (const x of [21, 23, 25, 27]) k.block(x, 0, 0.5, 2.6, 'slate'); k.beam(20.6, 23.9, 2.6, 'timber', 0.4); k.beam(24, 27.4, 2.6, 'timber', 0.4); k.bell(22, 0); k.bell(24, 0); k.bell(26, 0); k.cheese(22, 3, 0.8); k.clover(18, 6);
});
level('emberhorn', 'Night shift', 'nimbus umbra echo bram', 2, (k) => {
  stacks(k, [15.4, 3.4], [21, 4, 1.6], [27, 4, -0.6]); let t = k.frame(15.4, 0, 2.4, 2.6, 'slate', { post: 0.45 }); k.bell(15.4, t, 'middle'); k.gondola(18.6, 24, 7, 2.2, 8); k.bell(18.6, 7); t = k.frame(21, 1.6, 2.8, 2.2, 'iron', { post: 0.4 }); k.bell(21, 1.6); k.charge(27, -0.6); k.beam(25.6, 28.4, 0.35, 'timber'); k.bell(27, 0.67, 'middle'); k.clover(24, 2);
});
level('emberhorn', 'The Emberhorn Bell', 'umbra nimbus ingot kid bram', 3, (k) => {
  stacks(k, [15, 3], [22.5, 9.4], [30.4, 3, 1]); k.rock([14.7, 0, 15.3, 0, 15.15, 3.2, 14.85, 3.2], 'tower'); k.mill(15, 3.4, 2.1, 1);
  for (const x of [19, 26]) for (let i = 0; i < 4; i++) k.block(x, i * 1.25, 0.9, 1.25, 'slate'); const beam = k.block(22.5, 5, 8.6, 0.5, 'iron'); k.hang(beam, 22.5, 5, 'great', 0.4); k.bell(20.6, 0); k.bell(24.4, 0); let t = k.frame(22.5, 5.5, 3, 1.8, 'timber'); k.bell(22.5, 5.5, 'middle'); k.roof(22.5, t, 4, 1.6, 'timber'); k.bell(30.4, 1, 'middle'); k.clover(28.2, 7);
});

export const LEVELS = L;
export const byId = (id) => L.find((l) => l.id === id);
