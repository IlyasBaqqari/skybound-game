// How a surface can cross one small block. A corner is a number: 1 for further along x, 2 for
// further along z and 4 for higher up. A bit is set in `solid` for each corner inside the land.
//
// Each case is a list of loops, and each loop a list of the block's edges, [from, to], in order
// round a flat-ish face. Blocks that share a side always agree about it, so there are no gaps.
const place = (c) => [c & 1, c >> 2, (c >> 1) & 1]
const faces = [
  [0, 2, 6, 4],
  [1, 3, 7, 5],
  [0, 1, 5, 4],
  [2, 3, 7, 6],
  [0, 1, 3, 2],
  [4, 5, 7, 6],
]
function loops(solid) {
  const inside = (c) => (solid >> c) & 1,
    // Which other edges each crossed edge is joined to, over the two sides it belongs to.
    links = new Map(),
    name = (a, b) => Math.min(a, b) * 8 + Math.max(a, b),
    join = (a, b) => {
      for (const [from, to] of [
        [a, b],
        [b, a],
      ])
        links.set(from, [...(links.get(from) ?? []), to])
    }
  for (const face of faces) {
    const crossed = face.flatMap((c, i) => {
      const next = face[(i + 1) % 4]
      return inside(c) === inside(next) ? [] : [{ i, edge: name(c, next) }]
    })
    if (crossed.length === 2) join(crossed[0].edge, crossed[1].edge)
    // Two solid corners across from each other are kept apart.
    if (crossed.length === 4)
      face.forEach((c, i) => {
        if (inside(c)) join(name(c, face[(i + 3) % 4]), name(c, face[(i + 1) % 4]))
      })
  }
  const found = []
  while (links.size) {
    const [first] = links.keys(),
      loop = []
    let last = -1,
      at = first
    do {
      loop.push(at)
      const [a, b] = links.get(at)
      links.delete(at)
      ;[last, at] = [at, a !== last && (links.has(a) || a === first) ? a : b]
    } while (at !== first && links.has(at))
    const edges = loop.map((key) => {
        const [a, b] = [key >> 3, key & 7]
        return inside(a) ? [a, b] : [b, a]
      }),
      points = edges.map(([a, b]) => place(a).map((n, i) => (n + place(b)[i]) / 2))
    // Turn it so that its front faces the open side.
    const open = [0, 1, 2].map((k) =>
      edges.reduce((sum, [a, b]) => sum + place(b)[k] - place(a)[k], 0),
    )
    let facing = 0
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]
      facing +=
        (p[1] * q[2] - p[2] * q[1]) * open[0] +
        (p[2] * q[0] - p[0] * q[2]) * open[1] +
        (p[0] * q[1] - p[1] * q[0]) * open[2]
    })
    found.push(facing < 0 ? edges.reverse() : edges)
  }
  return found
}
export const cubes = Array.from({ length: 256 }, (_, solid) => loops(solid))
