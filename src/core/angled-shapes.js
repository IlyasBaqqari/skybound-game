// Solid shapes that can be turned, tilted or many-sided. Each is a list of flat faces, and
// everything behind all of them is solid. `faces` holds four numbers a face: which way it
// points, and how far along that way it lies. So where the runner stands, what they slide
// down and what stops them all come from the same faces, however the piece is placed.
//
// A face this close to upright is a wall. It matches the slope that can't be slid down.
export const WALL = 0.342
const { abs, hypot, max, min } = Math

// Where a shape is solid straight above and below a spot: its lowest and highest point
// there, or nothing beside it. `room` is how much wider than drawn its walls count as.
const span = [0, 0]
export function column({ faces }, x, z, room = 0) {
  let low = -Infinity,
    high = Infinity
  for (let i = 0; i < faces.length; i += 4) {
    const a = faces[i],
      up = faces[i + 1],
      b = faces[i + 2]
    let far = faces[i + 3] - a * x - b * z
    if (room && abs(up) < WALL) far += room * hypot(a, b)
    if (abs(up) < 1e-4) {
      if (far < 0) return null
    } else if (up > 0) high = min(high, far / up)
    else low = max(low, far / up)
  }
  if (high <= low) return null
  span[0] = low
  span[1] = high
  return span
}

// Whether a spot is over a level deck, or within `room` of its edge.
export function over({ faces, y }, x, z, room) {
  for (let i = 0; i < faces.length; i += 4) {
    const a = faces[i],
      up = faces[i + 1],
      b = faces[i + 2]
    if (abs(up) > 0.9999) continue
    if (a * x + up * y + b * z - faces[i + 3] >= room * (abs(up) < WALL ? hypot(a, b) : 0))
      return false
  }
  return true
}
// Whether a ball reaches into the shape.
export function touches({ faces }, x, y, z, room) {
  for (let i = 0; i < faces.length; i += 4)
    if (faces[i] * x + faces[i + 1] * y + faces[i + 2] * z - faces[i + 3] > room) return false
  return true
}

// The face a ball inside the shape is nearest to getting out of, and how deep it is.
const way = { x: 0, y: 0, z: 0, depth: 0 }
export function nearestFace({ faces }, x, y, z, room) {
  way.depth = Infinity
  for (let i = 0; i < faces.length; i += 4) {
    const depth = room + faces[i + 3] - faces[i] * x - faces[i + 1] * y - faces[i + 2] * z
    if (depth <= 0) return null
    if (depth >= way.depth) continue
    way.depth = depth
    way.x = faces[i]
    way.y = faces[i + 1]
    way.z = faces[i + 2]
  }
  return way
}

// The slope of a shape's top at a spot, in metres climbed per metre along x and z.
const grade = [0, 0]
export function slopeOf({ faces }, x, z) {
  let high = Infinity
  for (let i = 0; i < faces.length; i += 4) {
    const up = faces[i + 1]
    if (up < 1e-4) continue
    const y = (faces[i + 3] - faces[i] * x - faces[i + 2] * z) / up
    if (y >= high) continue
    high = y
    grade[0] = -faces[i] / up
    grade[1] = -faces[i + 2] / up
  }
  return grade
}

// The wall a body meets as it moves from one spot to another, standing between two heights:
// which way it faces and how far into it they went. Nothing when they don't meet, when they
// started inside, or when they come over a slope instead of a wall.
const met = { x: 0, z: 0, depth: 0 }
export function wallMet(shape, fromX, fromZ, x, z, feet, head, room) {
  if (abs(x - shape.x) > shape.w / 2 + room || abs(z - shape.z) > shape.d / 2 + room) return null
  const { faces } = shape
  let latest = -1,
    wall = false
  for (let i = 0; i < faces.length; i += 4) {
    const a = faces[i],
      up = faces[i + 1],
      b = faces[i + 2],
      flat = hypot(a, b),
      top = up >= WALL,
      far = faces[i + 3] - up * (up > 0 ? feet : head) + (top ? -0.001 : room * flat),
      depth = far - a * x - b * z,
      before = far - a * fromX - b * fromZ
    if (depth <= 1e-6) return null
    if (before > 0.002) continue
    const when = -before / (depth - before || 1)
    if (when < latest) continue
    latest = when
    wall = !top && flat > 0.05
    met.x = a / flat
    met.z = b / flat
    met.depth = depth / flat
  }
  return wall ? met : null
}

// The edges of a shape, for drawing it: pairs of points where two faces meet.
export function edgesOf({ faces }) {
  const count = faces.length / 4,
    at = (i, k) => faces[i * 4 + k],
    corners = new Map(),
    edges = []
  for (let i = 0; i < count; i++)
    for (let j = i + 1; j < count; j++) {
      // The line both faces share, cut short by every other face.
      const x = at(i, 1) * at(j, 2) - at(i, 2) * at(j, 1),
        y = at(i, 2) * at(j, 0) - at(i, 0) * at(j, 2),
        z = at(i, 0) * at(j, 1) - at(i, 1) * at(j, 0),
        size = x * x + y * y + z * z
      if (size < 1e-6) continue
      const p = at(i, 3),
        q = at(j, 3),
        from = [
          (p * (at(j, 1) * z - at(j, 2) * y) + q * (y * at(i, 2) - z * at(i, 1))) / size,
          (p * (at(j, 2) * x - at(j, 0) * z) + q * (z * at(i, 0) - x * at(i, 2))) / size,
          (p * (at(j, 0) * y - at(j, 1) * x) + q * (x * at(i, 1) - y * at(i, 0))) / size,
        ]
      let start = -Infinity,
        end = Infinity
      for (let k = 0; k < count && start < end; k++) {
        if (k === i || k === j) continue
        const along = at(k, 0) * x + at(k, 1) * y + at(k, 2) * z,
          left = at(k, 3) - at(k, 0) * from[0] - at(k, 1) * from[1] - at(k, 2) * from[2]
        if (abs(along) < 1e-9) {
          if (left < -1e-6) end = -Infinity
        } else if (along > 0) end = min(end, left / along)
        else start = max(start, left / along)
      }
      if (!((end - start) * Math.sqrt(size) > 1e-3)) continue
      const ends = [start, end].map((t) => [from[0] + x * t, from[1] + y * t, from[2] + z * t]),
        key = ends.map((e) => e.map((v) => Math.round(v * 100)).join()).join()
      if (corners.has(key)) continue
      corners.set(key, true)
      edges.push(ends)
    }
  return edges
}

// The wall of a shape beside a body: which way it faces, how far off it is, how high it goes
// there, and how much there is to stand on behind its edge.
const beside = { x: 0, z: 0, gap: 0, low: 0, top: 0, deep: 0 }
export function wallBeside(shape, x, feet, head, z, reach, slack) {
  const { faces } = shape
  let found = false
  beside.gap = -Infinity
  for (let i = 0; i < faces.length; i += 4) {
    const a = faces[i],
      up = faces[i + 1],
      b = faces[i + 2],
      flat = hypot(a, b)
    if (abs(up) >= WALL) continue
    const gap = (a * x + b * z + up * (up > 0 ? feet : head) - faces[i + 3]) / flat
    if (gap > reach) return null
    if (gap <= beside.gap) continue
    // Past the end of a wall is no longer beside it.
    if (beside.gap > slack && gap > slack) return null
    found = true
    beside.gap = gap
    beside.x = a / flat
    beside.z = b / flat
  }
  if (!found || beside.gap < 0) return null
  const { x: nx, z: nz, gap } = beside,
    edge = column(shape, x - nx * (gap + 0.02), z - nz * (gap + 0.02), slack)
  if (!edge) return null
  beside.low = edge[0]
  beside.top = edge[1]
  beside.deep = 0
  while (
    beside.deep < 3 &&
    column(shape, x - nx * (gap + beside.deep), z - nz * (gap + beside.deep))
  )
    beside.deep += 0.25
  return beside
}
