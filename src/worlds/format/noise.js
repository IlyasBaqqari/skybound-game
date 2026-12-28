// Noise for landscapes. The same settings have to give the same land on every machine, as
// everything in a world stands on it. So this sticks to sums and whole numbers, which are
// exact everywhere, and stays away from sin, cos and powers, which are not.
export const hash = (x, z, seed) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(seed + 1, 1442695041)
  h = Math.imul(h ^ (h >>> 15), 2246822519)
  h = Math.imul(h ^ (h >>> 13), 3266489917)
  return (h ^ (h >>> 16)) >>> 0
}
export const chance = (x, z, seed) => hash(x, z, seed) / 4294967296

// Sixteen even directions.
const A = 0.923879532511287,
  B = 0.707106781186548,
  C = 0.38268343236509
const ways = new Float64Array(
  [
    [1, 0],
    [A, C],
    [B, B],
    [C, A],
    [0, 1],
    [-C, A],
    [-B, B],
    [-A, C],
    [-1, 0],
    [-A, -C],
    [-B, -B],
    [-C, -A],
    [0, -1],
    [C, -A],
    [B, -B],
    [A, -C],
  ].flat(),
)
// How fast the last noise was changing, which is much cheaper than asking again nearby.
export const slope = { x: 0, z: 0 }

// Smooth noise from about -1 to 1, with features one unit across.
export function noise(x, z, seed) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = x - i,
    v = z - j,
    a = (hash(i, j, seed) & 15) * 2,
    b = (hash(i + 1, j, seed) & 15) * 2,
    c = (hash(i, j + 1, seed) & 15) * 2,
    d = (hash(i + 1, j + 1, seed) & 15) * 2,
    na = ways[a] * u + ways[a + 1] * v,
    nb = ways[b] * (u - 1) + ways[b + 1] * v,
    nc = ways[c] * u + ways[c + 1] * (v - 1),
    nd = ways[d] * (u - 1) + ways[d + 1] * (v - 1),
    fu = u * u * u * (u * (u * 6 - 15) + 10),
    fv = v * v * v * (v * (v * 6 - 15) + 10),
    du = 30 * u * u * (u * (u - 2) + 1),
    dv = 30 * v * v * (v * (v - 2) + 1),
    mixed = na - nb - nc + nd
  slope.x =
    1.5 *
    (ways[a] +
      fu * (ways[b] - ways[a]) +
      fv * (ways[c] - ways[a]) +
      fu * fv * (ways[a] - ways[b] - ways[c] + ways[d]) +
      du * (nb - na + fv * mixed))
  slope.z =
    1.5 *
    (ways[a + 1] +
      fu * (ways[b + 1] - ways[a + 1]) +
      fv * (ways[c + 1] - ways[a + 1]) +
      fu * fv * (ways[a + 1] - ways[b + 1] - ways[c + 1] + ways[d + 1]) +
      dv * (nc - na + fu * mixed))
  return 1.5 * (na + fu * (nb - na) + fv * (nc - na) + fu * fv * mixed)
}

// The nearest scattered points: how far the first and second are, and which is nearest.
export const cell = { first: 0, second: 0, id: 0 }
export function cells(x, z, seed) {
  const i = Math.floor(x),
    j = Math.floor(z)
  let first = 9,
    second = 9,
    id = 0
  for (let b = j - 1; b <= j + 1; b++)
    for (let a = i - 1; a <= i + 1; a++) {
      const h = hash(a, b, seed),
        dx = a + 0.12 + (0.76 * (h & 1023)) / 1023 - x,
        dz = b + 0.12 + (0.76 * ((h >>> 10) & 1023)) / 1023 - z,
        far = dx * dx + dz * dz
      if (far < first) {
        second = first
        first = far
        id = h
      } else if (far < second) second = far
    }
  cell.first = Math.sqrt(first)
  cell.second = Math.sqrt(second)
  cell.id = (id >>> 20) / 4095
  return cell
}
