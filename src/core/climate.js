import * as T from 'three'

// Air, light and distance for each world. Sky tones are display values and match
// the fog, so far hills melt into the horizon without a seam. A world file starts from
// one of these and changes what it likes. See worlds/format/sky.js.
//
//   dusk    0 for a small high sun, 1 for a large low one in warm air
//   moon    draw a moon. Without a sun it hangs where the sun would
export const climateNames = ['highland', 'rift', 'isles']
export const climates = [
  {
    zenith: 0x2a78c9,
    middle: 0x7fc3e8,
    horizon: 0xd6ecec,
    light: 0xffe6bd,
    power: 3.05,
    above: 0xc4d6ff,
    below: 0xa09a78,
    fill: 1.42,
    // Water over sand, at swimming depth and out of its depth. It takes about
    // `clarity` metres of it to hide most of what lies behind.
    water: [0x7fcfae, 0x1c8a80, 0x125a66],
    clarity: 3.4,
    from: [-46, 60, 36],
    disc: [-0.5, 0.42, -0.76],
    ridge: [0x6f93b4, 0x9dbccf],
    cloud: [0xffffff, 0xa9c0de],
  },
  {
    zenith: 0x39519f,
    middle: 0xe5a18f,
    horizon: 0xffcf9d,
    light: 0xffd9a4,
    power: 3.1,
    above: 0xd9c4f2,
    below: 0xc07a58,
    fill: 1.36,
    water: [0x8ed89a, 0x1f8f6b, 0x14524f],
    clarity: 3.4,
    from: [48, 54, 18],
    disc: [0.39, 0.25, -0.93],
    ridge: [0xb0707a, 0xdc9e8c],
    cloud: [0xfff1dd, 0xd08f96],
    dusk: 1,
    moon: true,
  },
  {
    zenith: 0x1673cb,
    middle: 0x58c1e6,
    horizon: 0xc3efe9,
    light: 0xffedc8,
    power: 3.15,
    above: 0xc2e2ff,
    below: 0xb5a680,
    fill: 1.46,
    water: [0x5fe6d2, 0x12a3bd, 0x0d56a0],
    clarity: 5.5,
    from: [-44, 64, 34],
    disc: [-0.42, 0.55, -0.72],
    ridge: [0x5fa3b4, 0x97cfd4],
    cloud: [0xffffff, 0x9fc6e2],
  },
]

// Raw channel values, for shaders that write straight to the screen.
export const display = (hex, out = new T.Vector3()) =>
  out.set((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255)

// Where the sun is and the colour of the water, for effects that light themselves. Lighting
// sets both with the climate, so every effect matches the world it's in.
export const sunWay = { value: new T.Vector3(0.42, 0.76, 0.5) }
export const waterHue = { value: new T.Color(0x2c93a0) }
