export const navy = 0x27475a,
  teal = 0x2f9c9b,
  wood = 0x8d5b3f,
  sand = 0xf0d6a0,
  foam = 0xfaf0dc,
  hot = 0xea6440,
  basalt = 0x5d4c5a
const paint = [0xdc6b57, 0x3f9fb4, 0xf0b54c, 0xd9728c, 0x4fa88c, 0x6d86c2, 0xdc8850, 0x9b7bb8]
export const hue = (i) => paint[Math.abs(i) % paint.length]
// Limewashed walls keep the island colours, softened by the sun.
const walls = [0xf0a390, 0x9ccdd3, 0xf7d791, 0xf0b3bd, 0xa9d3bb, 0xb3c0e0, 0xf3bd92, 0xf6ead2]
export const wash = (i) => walls[Math.abs(i) % walls.length]
