import { hash, noise } from './noise.js'

// The shapes a brush can have. The game, the land shapes and Studio's cursor
// all measure strokes with this, so what you see is what gets carved.
export const tips = {
  round: 'Round',
  square: 'Square',
  soft: 'Soft square',
  diamond: 'Diamond',
  triangle: 'Triangle',
  hexagon: 'Hexagon',
  star: 'Star',
  cross: 'Cross',
  ring: 'Ring',
  rough: 'Rough',
}
export const tipNames = Object.keys(tips)
export const targets = { both: 'Both', ground: 'Ground', shapes: 'Shapes' }
export const brushLimits = {
  radius: [0.5, 200],
  dig: [0.5, 40],
  strength: [0.05, 60],
  stretch: [0.1, 10],
  tall: [0.1, 10],
}
const { abs, atan2, ceil, cos, hypot, max, min, PI, sin, sqrt } = Math

// How far a point is from the middle, where 1 is the edge. Doubling the point
// doubles the answer for every tip but the ring.
const polygon = (sides) => {
  const inner = cos(PI / sides),
    normals = Array.from({ length: sides }, (_, i) => {
      const a = ((i + 0.5) * 2 * PI) / sides
      return [sin(a), -cos(a)]
    })
  const walls = normals.map(
    ([x, y]) =>
      (u, v) =>
        (u * x + v * y) / inner,
  )
  return Object.assign((u, v) => max(...walls.map((wall) => wall(u, v))), { walls })
}
const measure = {
  round: hypot,
  square: (u, v) => max(abs(u), abs(v)),
  soft: (u, v) => sqrt(sqrt(u ** 4 + v ** 4)),
  diamond: (u, v) => abs(u) + abs(v),
  triangle: polygon(3),
  hexagon: polygon(6),
  star(u, v) {
    const a = abs(((atan2(u, -v) / ((2 * PI) / 5) + 5.5) % 1) - 0.5) * 2
    return hypot(u, v) / (1 - 0.55 * a)
  },
  cross: (u, v) => min(max(abs(u), abs(v) / 0.36), max(abs(v), abs(u) / 0.36)),
  ring: (u, v) => abs(hypot(u, v) - 0.7) / 0.3,
  rough(u, v) {
    const a = atan2(v, u)
    return (
      hypot(u, v) /
      (0.84 + 0.09 * sin(3 * a + 1.1) + 0.06 * sin(5 * a + 2.3) + 0.05 * sin(9 * a + 0.4))
    )
  },
}
const corner = { square: Math.SQRT2, soft: 1.19, cross: 1.07, rough: 1.04 }
// Keeps distances honest for the tips that rise faster than a circle does.
const slope = { diamond: 0.7, star: 0.3, triangle: 0.5, cross: 0.34, hexagon: 0.86, rough: 0.6 }

// The straight sides of the tips that have them, as one or more solids. Holes are cut along
// each side in turn, which keeps their corners sharp.
const bar = (long, wide) => [
  (u) => u / long,
  (u) => -u / long,
  (u, v) => v / wide,
  (u, v) => -v / wide,
]
const straight = {
  square: [bar(1, 1)],
  diamond: [[1, -1].flatMap((a) => [1, -1].map((b) => (u, v) => a * u + b * v))],
  triangle: [measure.triangle.walls],
  hexagon: [measure.hexagon.walls],
  cross: [bar(1, 0.36), bar(0.36, 1)],
}

const known = new WeakMap()
export function tipOf(op) {
  if (known.has(op)) return known.get(op)
  const tip = measure[op.tip] ? op.tip : 'round',
    { radius } = op,
    stretch = op.stretch ?? 1,
    tall = op.tall ?? 1,
    a = ((op.turn ?? 0) * PI) / 180,
    c = cos(a),
    s = sin(a),
    // A ring has nothing in the middle to dig, so holes treat it as round.
    solid = tip === 'ring' ? hypot : measure[tip],
    flat = !['round', 'ring'].includes(tip),
    honest = min(1, stretch, tall) * (slope[tip] ?? 1)
  const at = (fn) => (dx, dz) =>
    fn((dx * c - dz * s) / radius, (dx * s + dz * c) / (radius * stretch))
  const across = at(solid)
  // Everything that bounds the hole, each below zero on the inside.
  const away = (dx, dy, dz) => {
      const k = across(dx, dz),
        h = dy / (radius * tall)
      return ((flat ? max(k, abs(h)) : hypot(k, h)) - 1) * radius * honest
    },
    caps = [(dx, dy) => dy / (radius * tall) - 1, (dx, dy) => -dy / (radius * tall) - 1],
    solids = flat
      ? (straight[tip] ?? [[solid]]).map((walls) => [
          ...walls.map((wall) => {
            const k = at(wall)
            return (dx, dy, dz) => k(dx, dz) - 1
          }),
          ...caps,
        ])
      : [[away]]
  const result = {
    // Half the widest side, for finding what a stroke can reach.
    reach: radius * max(1, stretch) * (corner[tip] ?? 1),
    rise: radius * tall,
    at: at(measure[tip]),
    // How far up and down a hole goes at one spot. Nothing outside it.
    half(dx, dz) {
      const k = across(dx, dz)
      return k >= 1 ? 0 : radius * tall * (flat ? 1 : sqrt(1 - k * k))
    },
    // Below zero inside the hole. At least as close as it says.
    away,
    solids,
    // From a direction to the wall of the hole.
    wall(dx, dy, dz) {
      const k = across(dx, dz),
        h = dy / (radius * tall)
      return 1 / (flat ? max(k, abs(h)) : hypot(k, h))
    },
    flat,
  }
  known.set(op, result)
  return result
}

// ---- Uneven edges
// Bumps in three dimensions, from about -1 to 1. `fade` rounds them off, and without it
// they keep straight sides and sharp corners.
export function lumpy(x, y, z, seed, fade) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z),
    ease = (t) => (fade ? t * t * (3 - 2 * t) : t),
    u = ease(x - i),
    v = ease(y - j),
    w = ease(z - k),
    row = (b, c) => {
      const g = c + Math.imul(b, 7919)
      return hash(i, g, seed) * (1 - u) + hash(i + 1, g, seed) * u
    },
    low = row(j, k) * (1 - v) + row(j + 1, k) * v,
    high = row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v
  return (low * (1 - w) + high * w) / 2147483648 - 1
}
const ridge = (n) => 1 - 2.6 * abs(n)
// How big the bumps are, for a brush of some size.
const lumps = (radius) => [max(2, radius * 0.7), max(1.4, radius * 0.3)]
const stray = 0.55
// How a stroke's edge strays from its shape. `uneven` is by how much, and `jagged` goes from
// soft lumps to sharp, broken rock. `rough` is what to add to a distance that is 1 at the
// edge, and `reach` the furthest the edge can get.
const even = { reach: 1, rough: null },
  edges = new WeakMap()
export function edgeOf(op) {
  if (!op.uneven) return even
  if (edges.has(op)) return edges.get(op)
  const { uneven, jagged = 0, seed = 0, radius } = op,
    [size, small] = lumps(radius),
    most = uneven * stray,
    a = (-(op.spin ?? 0) * PI) / 180,
    c = cos(a),
    s = sin(a)
  const edge = {
    reach: 1 + most,
    rough(dx, y, dz) {
      const x = dx * c + dz * s,
        z = dz * c - dx * s
      let n = 0
      if (jagged < 1) n += (1 - jagged) * 1.5 * lumpy(x / size, y / size, z / size, seed, true)
      if (jagged > 0)
        n +=
          jagged *
          (0.7 * lumpy(x / size, y / size, z / size, seed, false) +
            0.4 * ridge(lumpy(x / small, y / small, z / small, seed + 1, false)))
      return max(-1, min(1, n)) * most
    },
  }
  edges.set(op, edge)
  return edge
}

// Only what differs from a plain round brush is kept in a file.
export function readTip(item, where, { one, amount }) {
  const op = {}
  if (item.tip !== undefined && item.tip !== 'round')
    op.tip = one(item.tip, tipNames, where + ' "tip"')
  if (item.turn) op.turn = amount(item.turn, where + ' "turn"')
  for (const key of ['stretch', 'tall'])
    if (item[key] !== undefined && item[key] !== 1)
      op[key] = amount(item[key], where + ' "' + key + '"', undefined, ...brushLimits[key])
  if (item.uneven) {
    op.uneven = amount(item.uneven, where + ' "uneven"', 0, 0, 1)
    if (item.jagged) op.jagged = amount(item.jagged, where + ' "jagged"', 0, 0, 1)
    op.seed = amount(item.seed, where + ' "seed"', 0)
  }
  if (item.target !== undefined && item.target !== 'both')
    op.target = one(item.target, Object.keys(targets), where + ' "target"')
  return op
}
export const writeTip = (op, num) => ({
  tip: op.tip,
  turn: op.turn ? num(op.turn) : undefined,
  stretch: op.stretch === undefined ? undefined : num(op.stretch),
  tall: op.tall === undefined ? undefined : num(op.tall),
  uneven: op.uneven ? num(op.uneven) : undefined,
  jagged: op.uneven && op.jagged ? num(op.jagged) : undefined,
  seed: op.uneven ? op.seed : undefined,
  target: op.target,
})

// The same measures for the cursor drawn on the land. `edgeNumbers` is what the uneven edge
// needs to know.
export const edgeNumbers = ({ uneven = 0, jagged = 0, radius }) => [
  uneven * stray,
  jagged,
  ...lumps(radius),
]
export const tipShader = `
 float brushHash(ivec3 p,int seed){
  uint h=uint(p.x)*374761393u^uint(p.z+p.y*7919)*668265263u^uint(seed+1)*1442695041u;
  h=(h^(h>>15))*2246822519u; h=(h^(h>>13))*3266489917u;
  return float(h^(h>>16))/2147483648.-1.;
 }
 float brushBumps(vec3 p,int seed,bool fade){
  ivec3 i=ivec3(floor(p)); vec3 f=fract(p); if(fade) f=f*f*(3.-2.*f);
  ivec2 e=ivec2(1,0);
  return mix(
   mix(mix(brushHash(i,seed),brushHash(i+e.xyy,seed),f.x),mix(brushHash(i+e.yxy,seed),brushHash(i+e.xxy,seed),f.x),f.y),
   mix(mix(brushHash(i+e.yyx,seed),brushHash(i+e.xyx,seed),f.x),mix(brushHash(i+e.yxx,seed),brushHash(i+e.xxx,seed),f.x),f.y),f.z);
 }
 float edgeStray(vec3 p,vec4 edge,int seed){
  float n=0.;
  if(edge.y<1.) n+=(1.-edge.y)*1.5*brushBumps(p/edge.z,seed,true);
  if(edge.y>0.) n+=edge.y*(.7*brushBumps(p/edge.z,seed,false)+.4*(1.-2.6*abs(brushBumps(p/edge.w,seed+1,false))));
  return clamp(n,-1.,1.)*edge.x;
 }
 float tipRadius(vec2 p){
  float q=length(p); vec2 a=abs(p); float t=atan(p.y,p.x);
  if(brushTip==1) return max(a.x,a.y);
  if(brushTip==2) return sqrt(sqrt(dot(p*p,p*p)));
  if(brushTip==3) return a.x+a.y;
  if(brushTip==4||brushTip==5){
   int n=brushTip==4?3:6; float m=-10.;
   for(int i=0;i<6;i++){ if(i>=n) break; float w=(float(i)+.5)*6.2831853/float(n); m=max(m,dot(p,vec2(sin(w),-cos(w)))); }
   return m/cos(3.1415927/float(n));
  }
  if(brushTip==6){ float w=abs(fract(atan(p.x,-p.y)/1.2566371+5.5)-.5)*2.; return q/(1.-.55*w); }
  if(brushTip==7) return min(max(a.x,a.y/.36),max(a.y,a.x/.36));
  if(brushTip==8) return abs(q-.7)/.3;
  if(brushTip==9) return q/(.84+.09*sin(3.*t+1.1)+.06*sin(5.*t+2.3)+.05*sin(9.*t+.4));
  return q;
 }`

// ---- Strokes
// A stroke drawn in one go has a `path` of [x, z] points. However it was drawn, the land
// under it moves once and evenly, by as much as the nearest part of the path says.
export const strokeModes = [
  'Raise',
  'Lower',
  'Flatten',
  'Smooth',
  'Restore',
  'Plateau',
  'Slope',
  'Roughen',
  'Terrace',
]
export function readPath(item, where, { point, amount, bad }) {
  if (item.path === undefined) {
    if (['Slope', 'Roughen', 'Terrace'].includes(item.mode)) bad(where, 'needs a "path"')
    return {}
  }
  if (!Array.isArray(item.path) || !item.path.length) {
    bad(where, '"path" must be a list of points')
    return {}
  }
  const op = { path: item.path.map((p, i) => [...point(p, where + ' path[' + i + ']', 2)]) }
  // The height it levels to, or where a slope starts.
  if (['Flatten', 'Plateau', 'Slope'].includes(item.mode))
    op.y = amount(item.level, where + ' "level"', 0)
  // Where a slope ends.
  if (item.end !== undefined) op.end = amount(item.end, where + ' "end"')
  return op
}
export const writePath = (op, num) => ({
  path: op.path?.map((p) => p.map(num)),
  level: op.path && op.y !== undefined ? num(op.y) : undefined,
  end: op.end === undefined ? undefined : num(op.end),
})
const closest = (find, at, value) => {
  const n = find(value)
  return at(n + 1) - value < value - at(n) ? n + 1 : n
}
const falloff = (r, hard) => {
  const edge = max(0, (r - hard) / (1 - hard))
  return 1 - edge * edge * (3 - 2 * edge)
}
// Works a stroke into a grid of heights, all at once or as it is being drawn. `grid` finds
// columns and rows, and reads and writes the height of a point.
export function strokeOn(grid, op) {
  const { at, reach: plain } = tipOf(op),
    { reach: loose, rough } = edgeOf(op),
    reach = plain * loose,
    { wide, deep, X, Z, column, row, read, write, start } = grid,
    hard = op.hardness || 0,
    round = (!op.tip || op.tip === 'round') && (op.stretch ?? 1) === 1,
    // The height each point had, and how much of the stroke it has had so far.
    before = new Map(),
    share = new Map(),
    was = (k) => before.get(k) ?? read(k)
  let last = null
  const aims = {
    Raise: (h) => h + op.strength,
    Lower: (h) => h - op.strength,
    Flatten: () => op.y,
    Plateau: () => op.y + op.strength,
    Restore: (h, k) => h + (start(k) - h) * min(1, op.strength),
    Roughen: (h, k, x, z) => {
      const size = max(2.5, op.radius * 0.3)
      return (
        h +
        op.strength *
          (noise(x / size, z / size, 41) + 0.4 * noise(x / size / 0.45, z / size / 0.45, 42))
      )
    },
    Terrace(h) {
      const n = Math.floor(h / op.strength),
        t = min(1, max(0, (h / op.strength - n - 0.62) / 0.38))
      return (n + t * t * (3 - 2 * t)) * op.strength
    },
    Slope(h, k, x, z) {
      const [[ax, az], [bx, bz]] = [op.path[0], op.path.at(-1)],
        dx = bx - ax,
        dz = bz - az,
        t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)
      return op.y + ((op.end ?? op.y) - op.y) * min(1, max(0, t))
    },
    Smooth(h, k, x, z) {
      const i = k % wide,
        j = (k - i) / wide,
        gap = max(1, op.radius * 0.16)
      let sum = 0,
        count = 0
      for (let b = -2; b <= 2; b++)
        for (let a = -2; a <= 2; a++) {
          if (a * a + b * b > 5) continue
          const u = a ? closest(column, X, x + a * gap) : i,
            v = b ? closest(row, Z, z + b * gap) : j
          sum += was(min(wide - 1, max(0, u)) + min(deep - 1, max(0, v)) * wide)
          count++
        }
      return h + (sum / count - h) * min(1, op.strength)
    },
  }
  const aim = aims[op.mode]
  const set = (k, w) => {
    const h = before.get(k)
    write(k, h + (aim(h, k, X(k % wide), Z((k / wide) | 0)) - h) * w)
  }
  // Take the stroke on to a new point.
  function to([x, z]) {
    const [px, pz] = last ?? [x, z],
      dx = x - px,
      dz = z - pz,
      long = dx * dx + dz * dz,
      steps = round ? 1 : max(1, ceil(sqrt(long) / (op.radius * min(1, op.stretch ?? 1) * 0.12)))
    last = [x, z]
    const i0 = max(1, column(min(x, px) - reach)),
      i1 = min(wide - 2, column(max(x, px) + reach) + 1),
      j0 = max(1, row(min(z, pz) - reach)),
      j1 = min(deep - 2, row(max(z, pz) + reach) + 1),
      fresh = []
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const u = X(i) - px,
          v = Z(j) - pz
        let r = Infinity
        if (round) {
          const t = long ? min(1, max(0, (u * dx + v * dz) / long)) : 0
          r = at(u - t * dx, v - t * dz)
        } else
          for (let n = 0; n <= steps; n++)
            r = min(r, at(u - (dx * n) / steps, v - (dz * n) / steps))
        if (r >= loose) continue
        if (rough) r += rough(X(i) - op.path[0][0], 0, Z(j) - op.path[0][1])
        if (r >= 1) continue
        const k = j * wide + i,
          w = falloff(r, hard)
        if (w <= (share.get(k) ?? 0)) continue
        if (!before.has(k)) before.set(k, read(k))
        share.set(k, w)
        fresh.push(k)
      }
    for (const k of fresh) set(k, share.get(k))
    return [i0, j0, i1, j1]
  }
  return {
    to,
    // The same path with a new strength or end.
    again() {
      for (const [k, w] of share) set(k, w)
    },
    // Put everything back.
    undo() {
      for (const [k, h] of before) write(k, h)
      before.clear()
      share.clear()
      last = null
    },
  }
}
