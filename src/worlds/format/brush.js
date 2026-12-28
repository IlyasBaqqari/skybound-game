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
const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math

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

// Only what differs from a plain round brush is kept in a file.
export function readTip(item, where, { one, amount }) {
  const op = {}
  if (item.tip !== undefined && item.tip !== 'round')
    op.tip = one(item.tip, tipNames, where + ' "tip"')
  if (item.turn) op.turn = amount(item.turn, where + ' "turn"')
  for (const key of ['stretch', 'tall'])
    if (item[key] !== undefined && item[key] !== 1)
      op[key] = amount(item[key], where + ' "' + key + '"', undefined, ...brushLimits[key])
  if (item.target !== undefined && item.target !== 'both')
    op.target = one(item.target, Object.keys(targets), where + ' "target"')
  return op
}
export const writeTip = (op, num) => ({
  tip: op.tip,
  turn: op.turn ? num(op.turn) : undefined,
  stretch: op.stretch === undefined ? undefined : num(op.stretch),
  tall: op.tall === undefined ? undefined : num(op.tall),
  target: op.target,
})

// The same measures for the cursor drawn on the land.
export const tipShader = `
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
