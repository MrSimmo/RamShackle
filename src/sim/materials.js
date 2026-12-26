// What things are made of. `hp` is per square root of area; a hit must exceed `min` before it hurts at all.
// Impulses are mass × speed: an ordinary ram at full pull carries about 25.
export const MATERIALS = {
  timber: { density: 0.55, friction: 0.62, bounce: 0.05, hp: 5.5, min: 1.1, style: 'splinter', points: 90 },
  slate: { density: 1.7, friction: 0.7, bounce: 0.02, hp: 20, min: 4, style: 'chunks', points: 160 },
  ice: { density: 0.8, friction: 0.05, bounce: 0.04, hp: 2.6, min: 0.9, style: 'shards', points: 70 },
  iron: { density: 3.2, friction: 0.45, bounce: 0.12, hp: Infinity, min: 0, metal: true, points: 0 },
  bale: { density: 0.22, friction: 0.9, bounce: 0.92, hp: 40, min: 6, style: 'chunks', points: 60 },
  cheese: { density: 1.25, friction: 0.75, bounce: 0.15, hp: 45, min: 6, style: 'chunks', points: 250 },
  charge: { density: 0.9, friction: 0.6, bounce: 0.05, hp: 2.2, min: 1.2, style: 'chunks', points: 300, blast: 4.6 },
};

// `ring` is the impulse that sounds it; `size` its radius at the rim.
export const BELLS = {
  small: { size: 0.44, density: 1.7, ring: 1.5, points: 1000 },
  middle: { size: 0.62, density: 1.7, ring: 2.6, points: 1500 },
  great: { size: 0.95, density: 1.9, ring: 7.5, points: 3000 },
};
// Outline of a bell of rim radius 1, crown up.
export const BELL_SHAPE = [-1, -0.9, 1, -0.9, 0.98, -0.62, 0.66, 0.5, 0.36, 0.86, -0.36, 0.86, -0.66, 0.5, -0.98, -0.62];

export const RAMS = {
  bram: { name: 'Bram', r: 0.55, density: 1.35, taps: 1 },
  echo: { name: 'Echo', r: 0.4, density: 1.5, taps: 2 },
  kid: { name: 'Kid', r: 0.5, density: 1.3, taps: 2 },
  nimbus: { name: 'Nimbus', r: 0.56, density: 1.1, taps: 1 },
  ingot: { name: 'Ingot', r: 0.58, density: 1.4, taps: 1 },
  umbra: { name: 'Umbra', r: 0.52, density: 1.3, taps: 1 },
};
