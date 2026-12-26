// Light, sky, land and colour grading for each place. Colours are linear-light multipliers or sRGB hex as noted.
export const LOOKS = {
  larkrise: {
    sun: [-0.52, 0.62, 0.52], sunColor: 0xfff0d2, sunPower: 4.1, fill: 0xbfdcff, fillPower: 0.35, env: 0.85, sunSeen: 0,
    zenith: 0x2f7fd0, horizon: 0xcfe8f5, glow: 0xfff3d6, cloud: 0xffffff, cloudShade: 0x9db8d2, cover: 0.50, stars: 0, aurora: 0,
    haze: 0xa9cdea, hazeNear: 90, hazeFar: 1500, hazeMax: 0.72,
    ground: 'meadow', grass: [0x3f7d25, 0xa9cf4a], soil: 0x5e4630, rock: 0x8d8f92, rockDark: 0x575c66, forest: 0x2b5a35, snowLine: 0.62, slopeGrass: 0x5e9440, floor: 0x7fae58, water: 0x3d86b0,
    tree: 'spruce', treeColor: [0x1f4a2c, 0x5f8f3c], treeDensity: 1, flowers: [0xffffff, 0xffc93c, 0xe85a8c, 0x7d6bf2], sprites: 'pollen',
    exposure: 1.02, saturation: 1.10, contrast: 0.30, warm: [1.03, 1.0, 0.95], cool: [0.94, 1.0, 1.08], bloom: 0.22, vignette: 0.24,
  },
  rustholt: {
    sun: [0.78, 0.30, -0.16], sunColor: 0xffbd78, sunPower: 5.6, fill: 0xb8c4ee, fillPower: 1.5, env: 1.15, sunSeen: 0.9,
    zenith: 0x3a6cb0, horizon: 0xffd3a3, glow: 0xffa04a, cloud: 0xffe2c4, cloudShade: 0x8d86b0, cover: 0.58, stars: 0, aurora: 0,
    haze: 0xd99a86, hazeNear: 70, hazeFar: 1300, hazeMax: 0.80,
    ground: 'autumn', grass: [0x7a5a1e, 0xdba23c], soil: 0x55402c, rock: 0x8a8078, rockDark: 0x4f4a50, forest: 0xa5591c, snowLine: 0.80, slopeGrass: 0xa07a34, floor: 0xb08a40, water: 0x6f86a0,
    tree: 'larch', treeColor: [0xa04c10, 0xffb62e], treeDensity: 1.25, flowers: [0xd8432c, 0xffa62b], sprites: 'leaves',
    exposure: 1.0, saturation: 1.08, contrast: 0.36, warm: [1.06, 0.99, 0.90], cool: [0.93, 0.97, 1.12], bloom: 0.32, vignette: 0.34,
  },
  hoarfell: {
    sun: [-0.70, 0.34, -0.30], sunColor: 0xffe3c4, sunPower: 4.3, fill: 0xa9ccff, fillPower: 0.9, env: 1.0, sunSeen: 0.55,
    zenith: 0x2f78c4, horizon: 0xcfe3f2, glow: 0xffe9cf, cloud: 0xffffff, cloudShade: 0xa7bdd6, cover: 0.46, stars: 0, aurora: 0,
    haze: 0xa8c8e6, hazeNear: 70, hazeFar: 1400, hazeMax: 0.76,
    ground: 'snow', grass: [0xffffff, 0xffffff], soil: 0xe9f1f8, rock: 0x77818f, rockDark: 0x424c5c, forest: 0x37546a, snowLine: 0.02, slopeGrass: 0xe6eef6, floor: 0xdfeaf4, water: 0x79b7d6,
    tree: 'snowy', treeColor: [0x23434a, 0xeef6fc], treeDensity: 0.8, flowers: [], sprites: 'snow',
    exposure: 0.88, saturation: 1.10, contrast: 0.46, warm: [1.04, 1.0, 0.95], cool: [0.90, 0.99, 1.13], bloom: 0.26, vignette: 0.24,
  },
  emberhorn: {
    sun: [-0.38, 0.60, 0.42], sunColor: 0xa9c0ff, sunPower: 2.5, fill: 0xffa860, fillPower: 0.6, env: 1.35, sunSeen: 0,
    zenith: 0x070b22, horizon: 0x2b2f66, glow: 0x5a4aa0, cloud: 0x4a4f8c, cloudShade: 0x12142f, cover: 0.38, stars: 1, aurora: 1,
    haze: 0x2c3272, hazeNear: 50, hazeFar: 1200, hazeMax: 0.80,
    ground: 'heath', grass: [0x2c2140, 0x7a4c8c], soil: 0x2f2838, rock: 0x4d4a63, rockDark: 0x252337, forest: 0x141a30, snowLine: 0.40, slopeGrass: 0x25253f, floor: 0x1a1c38, water: 0x20306a,
    tree: 'spruce', treeColor: [0x0f1c28, 0x2c4a55], treeDensity: 0.5, flowers: [0xff7ac0, 0x9a7bff], sprites: 'embers',
    exposure: 1.12, saturation: 1.12, contrast: 0.28, warm: [1.06, 1.0, 0.94], cool: [0.92, 0.95, 1.16], bloom: 0.5, vignette: 0.36,
  },
};
