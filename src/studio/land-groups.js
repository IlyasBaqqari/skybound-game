import { variant } from '../worlds/format/assets.js'

// Bigger landforms, ready to place. Each is a group of the basic shapes, so any part of it can
// be moved, changed or taken away afterwards.
const rugged = { bumps: 0.6, cliffs: 0.35, sharp: 0.6, soft: 18, spread: 16 }
const unit = (shape, [x, z], [w, h, d], more = {}) => ({
  ...variant('Land', shape),
  x,
  y: 0,
  z,
  w,
  h,
  d,
  yaw: 0,
  pitch: 0,
  roll: 0,
  ...rugged,
  ...more,
})
const groups = {
  mountain: {
    name: 'Mountain',
    pieces: () => [
      unit('cone', [0, 0], [84, 50, 78], { seed: 3 }),
      unit('cone', [32, 20], [54, 28, 50], { seed: 12 }),
      unit('ridge', [-30, 22], [30, 20, 66], { yaw: -48, seed: 5 }),
      unit('ridge', [6, -36], [28, 18, 56], { yaw: 12, seed: 8 }),
    ],
  },
  range: {
    name: 'Range',
    pieces: () => [
      unit('ridge', [0, 0], [44, 24, 150], { yaw: 82, seed: 4 }),
      unit('cone', [-46, 4], [62, 38, 58], { seed: 7 }),
      unit('cone', [4, -6], [74, 50, 70], { seed: 21 }),
      unit('cone', [50, 5], [58, 33, 54], { seed: 9 }),
    ],
  },
  foothills: {
    name: 'Foothills',
    pieces: () => {
      const soft = { bumps: 0.25, cliffs: 0, sharp: 0.3 }
      return [
        unit('mound', [0, 0], [58, 14, 52], { ...soft, seed: 2 }),
        unit('mound', [34, 18], [44, 9, 46], { ...soft, seed: 6 }),
        unit('mound', [-32, 16], [40, 8, 38], { ...soft, seed: 11 }),
      ]
    },
  },
}
export const landGroups = Object.entries(groups).map(([id, { name, pieces }]) => ({
  id,
  name,
  load: () => ({
    kind: 'Group',
    name,
    called: name,
    x: 0,
    y: 0,
    z: 0,
    w: 1,
    h: 1,
    d: 1,
    pieces: pieces(),
  }),
}))
