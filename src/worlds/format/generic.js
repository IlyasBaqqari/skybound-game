import * as T from 'three'
import { bends, deform, maker, noise, random } from './deform.js'
import { hex } from './hex.js'
import { crease } from './shading.js'
import { matter } from '../../core/art.js'

// Blank assets. Each type is one builder with a list of settings, so any piece
// can be reshaped without touching code. A file keeps only the settings that
// differ from the usual ones, under "form".
const { abs, ceil, cos, floor, max, min, PI, round, sin, sqrt } = Math
const num = (name, min, max, usual, step = 0.01, unit) => ({ name, min, max, usual, step, unit })
const count = (name, min, max, usual) => num(name, min, max, usual, 1)
const share = (name, usual, min = 0, max = 1) => num(name, min, max, usual, 0.01, '%')
const pick = (name, options, usual) => ({ name, options, usual })
// A colour, and what the game's shading takes it for. Each one is a part of the piece that
// can have a material of its own, unless it only blends into another colour.
const tone = (name, usual, kind = 'paint', blend) => ({ name, usual, color: true, kind, blend })
const flag = (name, usual) => ({ name, usual, flag: true })
const seed = { name: 'Seed', min: 0, max: 9999, step: 1, usual: 1, seed: true }
const white = new T.Color('#ffffff')
const lerp = (a, b, t) => a + (b - a) * t

// The outline of a solid, seen from above, in shares of its size. Everything
// that is a plain shape with sides uses it, and so does its collision.
export function outline(f) {
  const sides = round(f.sides),
    points = []
  if (sides > 16) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * PI * 2
      points.push([sin(a), -cos(a)])
    }
  } else {
    const many = f.notch ? sides * 2 : sides,
      // Four sides sit square to the piece. Others start with a point forwards.
      from = sides === 4 && !f.notch ? PI / 4 : 0
    for (let i = 0; i < many; i++) {
      const a = from + (i / many) * PI * 2,
        r = f.notch && i % 2 ? 1 - f.notch : 1
      points.push([sin(a) * r, -cos(a) * r])
    }
  }
  // Fill the box the piece is given.
  const xs = points.map((p) => p[0]),
    zs = points.map((p) => p[1]),
    [x0, x1, z0, z1] = [min(...xs), max(...xs), min(...zs), max(...zs)]
  let list = points.map(([x, z]) => [(x - x0) / (x1 - x0) - 0.5, (z - z0) / (z1 - z0) - 0.5])
  if (f.corner && sides <= 16) {
    const soft = []
    list.forEach((p, i) => {
      const a = list[(i + list.length - 1) % list.length],
        b = list[(i + 1) % list.length],
        t = f.corner / 2,
        p0 = [lerp(p[0], a[0], t), lerp(p[1], a[1], t)],
        p1 = [lerp(p[0], b[0], t), lerp(p[1], b[1], t)]
      for (let k = 0; k <= 5; k++) {
        const u = k / 5
        soft.push([0, 1].map((n) => lerp(lerp(p0[n], p[n], u), lerp(p[n], p1[n], u), u)))
      }
    })
    list = soft
  }
  return list
}
const angleOf = ([x, z]) => ((Math.atan2(x, -z) * 180) / PI + 360) % 360
// A slice needs points close together, so its cut lands where it was asked for.
function slice(points, arc) {
  const fine = []
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length],
      n = max(1, ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05))
    for (let k = 0; k < n; k++) fine.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)])
  })
  return fine.filter((p) => angleOf(p) <= arc).sort((a, b) => angleOf(a) - angleOf(b))
}
// The same outline as closed loops, for collision. A point is inside when a
// line from it crosses them an odd number of times.
export function footprint(f) {
  const points = outline(f),
    inner = (list) => list.map(([x, z]) => [x * f.hollow, z * f.hollow])
  if (f.arc < 360) {
    const part = slice(points, f.arc)
    return [[...part, ...(f.hollow ? inner(part).reverse() : [[0, 0]])]]
  }
  return f.hollow ? [points, inner(points)] : [points]
}

// Build a solid from its outline and a profile up its side.
function solid(m, f, { w, h, d }, { top, side, bottom = side, hung = false }) {
  let points = outline(f)
  const whole = !(f.arc < 360),
    hole = f.hollow ?? 0
  if (!whole) points = slice(points, f.arc)
  // Each ring is a height and a size, both as shares.
  const rings = [],
    tiers = round(f.tiers ?? 1),
    bevel = min(f.bevel ?? 0, h * 0.45, w * 0.45, d * 0.45),
    dome = f.dome ?? 0,
    put = (y, inset, s = 1) => rings.push({ y, inset, s })
  if (tiers > 1)
    for (let i = 0; i < tiers; i++) {
      const s = 1 - (f.step ?? 0.4) * (hung ? 1 - i / (tiers - 1) : i / (tiers - 1))
      put((h * i) / tiers, 0, s)
      if (bevel) put((h * (i + 1)) / tiers - bevel / tiers, 0, s)
      put((h * (i + 1)) / tiers, bevel / tiers, s)
    }
  else {
    if (bevel && !hung) put(0, bevel * 0.6)
    put(bevel && !hung ? bevel * 0.6 : 0, 0)
    if (dome) {
      for (let i = 0; i <= 10; i++) {
        const t = i / 10
        put(h * (1 - dome) + h * dome * sin((t * PI) / 2), 0, max(0.001, cos((t * PI) / 2)))
      }
    } else {
      if (bevel) put(h - bevel, 0)
      put(h, bevel)
    }
  }
  const at = ([x, z], { y, inset, s }, k = 1) => [
    x * k * max(0.01, w * s - inset * 2),
    y,
    z * k * max(0.01, d * s - inset * 2),
  ]
  const tri = { top: [], side: [], bottom: [] },
    faces = { top: [], side: [], bottom: [] },
    none = [0, 0, 0, 0],
    // Flat sides and square tops get the same worn edges as any other box.
    straight = whole && !f.corner && points.length <= 16,
    square = straight && points.length === 4 && !hole && !f.notch,
    lid = (v, { inset, s }) => [
      v[0],
      v[2],
      max(0.005, (w * s) / 2 - inset),
      max(0.005, (d * s) / 2 - inset),
    ],
    quad = (kind, a, b, c, e, facing) => {
      const f = facing ?? [none, none, none, none]
      tri[kind].push(...a, ...b, ...c, ...a, ...c, ...e)
      for (const k of [0, 1, 2, 0, 2, 3]) faces[kind].push(...f[k])
    },
    n = points.length,
    turns = whole ? n : n - 1
  for (let i = 0; i < turns; i++) {
    const p = points[i],
      q = points[(i + 1) % n]
    for (let r = 0; r + 1 < rings.length; r++) {
      const [a, b] = [rings[r], rings[r + 1]],
        flat = abs(b.y - a.y) < 1e-6,
        [u, v, x, y] = [at(q, a), at(p, a), at(p, b), at(q, b)]
      let facing
      if (straight && !flat && !dome && b.y - a.y > 0.15) {
        const [low, top] = [a.y, b.y],
          half = Math.hypot(u[0] - v[0], u[2] - v[2]) / 2
        facing = [
          [half, u[1] - (low + top) / 2],
          [-half, v[1] - (low + top) / 2],
          [-half, x[1] - (low + top) / 2],
          [half, y[1] - (low + top) / 2],
        ].map((e) => [...e, half, (top - low) / 2])
      }
      quad(flat ? 'top' : 'side', u, v, x, y, facing)
      if (hole) quad('side', at(p, a, hole), at(q, a, hole), at(q, b, hole), at(p, b, hole))
    }
    const [low, high] = [rings[0], rings.at(-1)],
      cover = [at(q, high), at(p, high), at(p, high, hole), at(q, high, hole)]
    quad('top', ...cover, square && !dome ? cover.map((v) => lid(v, high)) : undefined)
    quad('bottom', at(p, low), at(q, low), at(q, low, hole), at(p, low, hole))
  }
  if (!whole && n > 1)
    for (const [p, back] of [
      [points[0], false],
      [points.at(-1), true],
    ])
      for (let r = 0; r + 1 < rings.length; r++) {
        const [a, b] = [rings[r], rings[r + 1]],
          face = [at(p, a, hole), at(p, a), at(p, b), at(p, b, hole)]
        quad('side', ...(back ? face.reverse() : face))
      }
  for (const [part, color] of [
    ['top', top],
    ['side', side],
    ['bottom', bottom],
  ])
    if (tri[part].length) m.add(tidy(tri[part], faces[part]), color)
}
// A model from loose triangles, without the slivers left where a ring closes to a point.
function tidy(list, faces) {
  const kept = [],
    facing = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  for (let i = 0; i < list.length; i += 9) {
    a.fromArray(list, i)
    b.fromArray(list, i + 3)
    c.fromArray(list, i + 6)
    if (b.sub(a).cross(c.sub(a)).lengthSq() <= 1e-10) continue
    for (let k = i; k < i + 9; k++) kept.push(list[k])
    if (faces) for (let k = (i / 9) * 12; k < (i / 9) * 12 + 12; k++) facing.push(faces[k])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(kept, 3))
  if (faces) g.setAttribute('facing', new T.Float32BufferAttribute(facing, 4))
  return g
}
const solidFields = {
  sides: count('Sides', 3, 17, 4),
  corner: share('Round corners', 0),
  notch: share('Star points', 0, 0, 0.9),
  hollow: share('Hollow', 0, 0, 0.95),
  arc: num('Slice', 20, 360, 360, 1, '°'),
  bevel: num('Bevel', 0, 5, 0, 0.05, ' m'),
  tiers: count('Tiers', 1, 12, 1),
  step: share('Tier step', 0.4, 0, 0.95),
}
const lumpy = (g, amount, size, s) => {
  const { position } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)],
      k = 1 + (noise(x / size + 7, y / size + 3, z / size + 5, s) - 0.5) * amount * 1.6
    position.setXYZ(i, x * k, y * k, z * k)
  }
  return g
}

export const types = {
  platform: {
    name: 'Platform',
    kind: 'Platform',
    size: [6, 1, 6],
    solid: true,
    fields: {
      ...solidFields,
      bevel: { ...solidFields.bevel, usual: 0.1 },
    },
  },
  solid: {
    name: 'Shape',
    group: 'Blank',
    size: [4, 4, 4],
    solid: true,
    metric: true,
    fields: {
      ...solidFields,
      dome: share('Domed top', 0),
      topColor: tone('Top', '#d9dee6'),
      sideColor: tone('Sides', '#aab4c2'),
    },
    build(m, f, size) {
      solid(m, f, size, { top: f.topColor, side: f.sideColor })
    },
  },
  tree: {
    name: 'Tree',
    group: 'Blank',
    groups: ['Trees'],
    size: [5, 9, 5],
    plant: true,
    fields: {
      canopy: pick(
        'Canopy',
        {
          cones: 'Pine tiers',
          round: 'Round',
          cloud: 'Clustered',
          palm: 'Palm fronds',
          flat: 'Umbrella',
          column: 'Column',
          bare: 'Bare',
        },
        'cones',
      ),
      layers: count('Tiers or clusters', 1, 14, 4),
      canopyFrom: share('Canopy starts at', 0.28, 0, 0.95),
      canopyWidth: share('Canopy width', 1, 0.1, 1.5),
      tip: share('Width at the top', 0.25, 0, 1),
      detail: count('Smoothness', 0, 3, 1),
      lumps: share('Unevenness', 0.25),
      droop: share('Droop', 0.35, -0.5, 1),
      trunkWidth: share('Trunk width', 0.13, 0.02, 0.6),
      trunkTaper: share('Trunk taper', 0.35, 0, 0.95),
      roots: share('Root flare', 0, 0, 1),
      branches: count('Branches', 0, 14, 0),
      fruit: count('Fruit', 0, 24, 0),
      trunkColor: tone('Trunk', '#8a5233', 'wood'),
      leafColor: tone('Leaves', '#3f9a5a', 'leaf'),
      tipColor: tone('Upper leaves', '#6cbd5f', 'leaf', 'leafColor'),
      fruitColor: tone('Fruit', '#ff6b45'),
      seed,
    },
    build(m, f, { w, h, d }, rand) {
      const wide = min(w, d),
        r = (wide * f.trunkWidth) / 2,
        base = h * f.canopyFrom,
        tall = h - base,
        cw = w * f.canopyWidth,
        cd = d * f.canopyWidth,
        reach = f.canopy === 'bare' ? h : base + tall * (f.canopy === 'flat' ? 0.78 : 0.52),
        shade = (from, span) => (color, y) =>
          color.set(f.leafColor).lerp(new T.Color(f.tipColor), min(1, max(0, (y - from) / span)))
      m.tube(f.trunkColor, 0, reach / 2, 0, r, r * (1 - f.trunkTaper), reach, 8)
      if (f.roots) m.tube(f.trunkColor, 0, h * 0.04, 0, r * (1 + f.roots * 2.4), r, h * 0.08, 8)
      for (let i = 0; i < f.branches; i++) {
        const a = i * 2.4 + rand(),
          y = lerp(base * 0.6 + h * 0.08, reach, (i + 0.5) / f.branches),
          len = wide * (0.22 + rand() * 0.2)
        m.limb(
          f.trunkColor,
          [0, y, 0],
          [cos(a) * len, min(h, y + len * 0.7), sin(a) * len],
          r * 0.42,
          r * 0.12,
          5,
        )
      }
      const n = round(f.layers),
        spots = []
      if (f.canopy === 'cones')
        for (let i = 0; i < n; i++) {
          const t = n === 1 ? 0 : i / (n - 1),
            s = lerp(1, f.tip, t),
            high = (tall / n) * lerp(1.7, 1.15, t),
            y = base + ((tall - high * (n === 1 ? 1 : 0.98)) * i) / max(1, n - 1),
            g = new T.ConeGeometry(0.5, 1, 8 + f.detail * 4, 1).translate(0, 0.5, 0)
          lumpy(g, f.lumps * 0.5, 0.5, f.seed + i)
          m.add(g, f.leafColor, {
            at: [0, n === 1 ? base : y, 0],
            turn: [0, i * 0.7, 0],
            scale: [cw * s, n === 1 ? tall : min(high, h - y), cd * s],
            shade: shade(base, tall),
          })
          spots.push([cw * s * 0.36, y + high * 0.22, cd * s * 0.36])
        }
      if (f.canopy === 'round' || f.canopy === 'column' || f.canopy === 'flat') {
        const squash = f.canopy === 'flat' ? 0.42 : 1,
          g = lumpy(new T.IcosahedronGeometry(0.5, f.detail + 1), f.lumps, 0.32, f.seed)
        if (f.canopy === 'flat') {
          const { position } = g.attributes
          for (let i = 0; i < position.count; i++)
            if (position.getY(i) < 0) position.setY(i, position.getY(i) * 0.35)
        }
        const k = f.canopy === 'column' ? 0.62 : 1,
          high = tall * squash
        m.add(g, f.leafColor, {
          at: [0, h - high / 2, 0],
          scale: [cw * k, high, cd * k],
          shade: shade(base, tall),
        })
        for (let i = 0; i < 24; i++) spots.push([cw * k * 0.42, h - high * 0.6, cd * k * 0.42])
      }
      if (f.canopy === 'cloud')
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n,
            a = i * 2.4 + rand() * 0.8,
            s = lerp(0.62, 0.36, n > 1 ? min(1, n / 14) : 0) * (0.8 + rand() * 0.4),
            out = n === 1 ? 0 : (1 - s) * 0.5 * lerp(1, f.tip + 0.2, t),
            high = tall * min(1, s * 1.15),
            y = base + (tall - high) * t + high / 2
          m.add(
            lumpy(new T.IcosahedronGeometry(0.5, f.detail), f.lumps, 0.4, f.seed + i),
            f.leafColor,
            {
              at: [cos(a) * out * cw, y, sin(a) * out * cd],
              turn: [0, a, 0],
              scale: [cw * s, high, cd * s],
              shade: shade(base, tall),
            },
          )
          spots.push([(cos(a) * out + 0.2) * cw, y - high * 0.3, (sin(a) * out + 0.2) * cd])
        }
      if (f.canopy === 'palm') {
        const crown = h * 0.93
        m.tube(
          f.trunkColor,
          0,
          (reach + crown) / 2,
          0,
          r * (1 - f.trunkTaper),
          r * 0.6,
          crown - reach,
          7,
        )
        fronds(m, f, { crown, cw, cd, n: max(3, n), rand, h })
        for (let i = 0; i < 24; i++) spots.push([r * 1.8, crown - h * 0.035, r * 1.8])
      }
      for (let i = 0; i < f.fruit; i++) {
        const a = i * 2.4 + 0.5,
          [x, y, z] = spots.length ? spots[i % spots.length] : [wide * 0.2, h * 0.7, wide * 0.2],
          s = wide * 0.06
        m.ball(
          f.fruitColor,
          cos(a) * abs(x),
          y + (rand() - 0.5) * h * 0.03,
          sin(a) * abs(z),
          s,
          s,
          s,
          1,
        )
      }
    },
  },
  plant: {
    name: 'Plant',
    group: 'Blank',
    groups: ['Shrubs and flowers'],
    size: [1.4, 1.2, 1.4],
    plant: true,
    fields: {
      kind: pick(
        'Kind',
        {
          blades: 'Leaves',
          bush: 'Bush',
          flower: 'Flowers',
          fern: 'Fronds',
          mushroom: 'Mushrooms',
        },
        'bush',
      ),
      leaves: count('How many', 1, 40, 9),
      length: share('Height variety', 0.35),
      width: share('Leaf width', 0.12, 0.02, 0.6),
      spread: share('Spread', 0.55, 0, 1.5),
      curl: share('Curl', 0.35, -1, 1.5),
      lumps: share('Unevenness', 0.3),
      petals: count('Petals', 3, 16, 6),
      bloom: share('Flower size', 0.3, 0.05, 1),
      stemColor: tone('Stems', '#4f8f45', 'blade'),
      leafColor: tone('Leaves', '#5aa84f', 'leaf'),
      tipColor: tone('Tips', '#8fce62', 'leaf', 'leafColor'),
      bloomColor: tone('Flowers', '#ff8fb4', 'blade'),
      heartColor: tone('Middle', '#ffd35c', 'blade'),
      seed,
    },
    build(m, f, { w, h, d }, rand) {
      const n = round(f.leaves),
        wide = min(w, d)
      const mixed =
        (from = 0, span = h) =>
        (color, y) =>
          color.set(f.leafColor).lerp(new T.Color(f.tipColor), min(1, max(0, (y - from) / span)))
      if (f.kind === 'bush')
        for (let i = 0; i < n; i++) {
          const a = i * 2.4,
            t = sqrt((i + 0.3) / n),
            s = lerp(0.75, 0.42, min(1, n / 14)) * (1 - f.length * rand() * 0.6),
            out = n === 1 ? 0 : t * (1 - s) * 0.5 * min(1.3, f.spread * 1.8),
            high = h * lerp(1, 0.55, t) * (1 - f.length * rand() * 0.4)
          m.add(lumpy(new T.IcosahedronGeometry(0.5, 1), f.lumps, 0.4, f.seed + i), f.leafColor, {
            at: [cos(a) * out * w, high / 2, sin(a) * out * d],
            turn: [0, a, 0],
            scale: [w * s, high, d * s],
            shade: mixed(),
          })
        }
      else if (f.kind === 'fern')
        fronds(m, { ...f, droop: f.curl }, { crown: h * 0.12, cw: w, cd: d, n, rand, h, up: 0.88 })
      else
        for (let i = 0; i < n; i++) {
          const a = i * 2.4 + rand() * 0.5,
            t = n === 1 ? 0 : sqrt((i + 0.5) / n),
            high = h * (1 - f.length * rand()),
            out = t * 0.5 * f.spread,
            foot = [cos(a) * out * w * 0.35, 0, sin(a) * out * d * 0.35],
            head = [cos(a) * out * w, high, sin(a) * out * d]
          if (f.kind === 'blades') {
            blade(m, f, foot, head, wide * f.width, f.curl * high * 0.5, a, mixed())
            continue
          }
          const size = wide * f.bloom * (0.8 + rand() * 0.4)
          m.limb(
            f.kind === 'mushroom'
              ? painted(new T.Color(f.heartColor).lerp(white, 0.6), 'paint', f.heartColor.part)
              : f.stemColor,
            foot,
            [head[0], high - size * 0.2, head[2]],
            f.kind === 'mushroom' ? size * 0.16 : wide * 0.025,
            f.kind === 'mushroom' ? size * 0.12 : wide * 0.018,
            6,
          )
          if (f.kind === 'mushroom') {
            const cap = new T.SphereGeometry(0.5, 9, 5, 0, PI * 2, 0, PI / 2)
            m.add(cap, f.bloomColor, {
              at: [head[0], high - size * 0.36, head[2]],
              scale: [size, size * 0.72, size],
            })
            m.add(new T.CircleGeometry(0.5, 9).rotateX(PI / 2), f.heartColor, {
              at: [head[0], high - size * 0.36, head[2]],
              scale: [size, 1, size],
            })
            continue
          }
          for (let k = 0; k < f.petals; k++) {
            const b = (k / f.petals) * PI * 2
            m.add(new T.IcosahedronGeometry(0.5, 0), f.bloomColor, {
              at: [
                head[0] + cos(b) * size * 0.3,
                high - size * 0.12,
                head[2] + sin(b) * size * 0.3,
              ],
              turn: [0, -b, 0.3],
              scale: [size * 0.46, size * 0.12, (size * 1.7) / f.petals],
            })
          }
          m.ball(
            f.heartColor,
            head[0],
            high - size * 0.08,
            head[2],
            size * 0.3,
            size * 0.2,
            size * 0.3,
          )
          if (i % 2 === 0)
            blade(
              m,
              f,
              foot,
              [head[0] * 1.6, high * 0.45, head[2] * 1.6],
              wide * f.width,
              high * 0.1,
              a,
              mixed(),
            )
        }
    },
  },
  cactus: {
    name: 'Cactus',
    group: 'Blank',
    groups: ['Cacti'],
    size: [2.4, 4, 2.4],
    plant: true,
    fields: {
      arms: count('Arms', 0, 8, 2),
      armFrom: share('Arms start at', 0.35, 0.05, 0.9),
      armRise: share('Arm height', 0.4, 0.05, 1),
      thick: share('Thickness', 0.28, 0.05, 1),
      ribs: count('Ribs', 4, 14, 9),
      blooms: count('Flowers', 0, 12, 1),
      bodyColor: tone('Body', '#4f9a5b'),
      ridgeColor: tone('Top', '#79bd66', 'paint', 'bodyColor'),
      bloomColor: tone('Flowers', '#ff7fa8'),
      seed,
    },
    build(m, f, { w, h, d }, rand) {
      const wide = min(w, d),
        r = (wide * f.thick) / 2,
        n = round(f.ribs),
        shade = (color, y) => color.lerp(new T.Color(f.ridgeColor), min(1, max(0, y / h)) * 0.8),
        column = (x, y, z, r, high) => {
          m.add(new T.CapsuleGeometry(r, max(0.01, high - r * 2), 3, n), f.bodyColor, {
            at: [x, y + high / 2, z],
            shade,
          })
        },
        tops = [[0, h, 0]]
      column(0, 0, 0, r, h)
      for (let i = 0; i < f.arms; i++) {
        const a = i * (f.arms > 2 ? 2.4 : PI) + rand() * 0.3,
          y = h * min(0.92, f.armFrom + 0.12 * (i % 3) * rand()),
          out = wide / 2 - r * 0.7,
          x = cos(a) * out,
          z = sin(a) * out,
          high = max(r * 1.6, min(h - y, h * f.armRise))
        m.limb(f.bodyColor, [0, y, 0], [x, y + r * 0.3, z], r * 0.62, r * 0.6, n)
        column(x, y - r * 0.3, z, r * 0.66, high)
        tops.push([x, y + high - r * 0.3, z])
      }
      for (let i = 0; i < f.blooms; i++) {
        const [x, y, z] = tops[i % tops.length],
          a = i * 2.4,
          k = i < tops.length ? 0 : r * 0.5
        m.add(new T.ConeGeometry(r * 0.42, r * 0.5, 6).rotateX(PI), f.bloomColor, {
          at: [x + cos(a) * k, y + r * 0.12, z + sin(a) * k],
        })
      }
    },
  },
  rock: {
    name: 'Rock',
    group: 'Blank',
    groups: ['Boulders and crystals'],
    size: [3, 2, 3],
    solid: true,
    fields: {
      pieces: count('Pieces', 1, 14, 1),
      spread: share('Spread', 0.5),
      detail: count('Smoothness', 0, 4, 1),
      jagged: share('Jaggedness', 0.4, 0, 1.5),
      size: share('Lump size', 0.45, 0.1, 1.5),
      flat: share('Flat top', 0, 0, 0.9),
      moss: share('Cover on top', 0),
      rockColor: tone('Rock', '#8d929c', 'stone'),
      darkColor: tone('Lower rock', '#6d727d', 'stone', 'rockColor'),
      mossColor: tone('Cover', '#7fae5a', 'turf'),
      seed,
    },
    build(m, f, { w, h, d }, rand) {
      const n = round(f.pieces)
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + rand(),
          s = n === 1 ? 1 : i ? lerp(0.62, 0.3, rand()) * (1.1 - n * 0.02) : 0.72,
          out = i ? (1 - s) * 0.5 * lerp(0.4, 1.2, f.spread) * 1.6 : 0,
          g = lumpy(new T.IcosahedronGeometry(0.5, f.detail), f.jagged, f.size, f.seed + i * 7)
        const { position } = g.attributes
        for (let k = 0; k < position.count; k++) {
          // Sit it on the ground, and level off the top.
          let y = max(-0.3, position.getY(k))
          if (f.flat) y = min(y, 0.5 - f.flat * 0.7)
          position.setY(k, y)
        }
        g.computeBoundingBox()
        const { min: low, max: high } = g.boundingBox
        g.translate(0, -low.y, 0)
        const tall = high.y - low.y
        m.add(g, f.rockColor, {
          at: [cos(a) * out * w * 0.5, 0, sin(a) * out * d * 0.5],
          turn: [0, n === 1 ? 0 : a, 0],
          scale: [w * s, (h * (n === 1 ? 1 : s * 1.1)) / tall / (n > 1 ? 1.1 : 1), d * s],
          shade: (color, y) =>
            color.set(f.darkColor).lerp(new T.Color(f.rockColor), min(1, (y / h) * 1.8)),
        })
        if (f.moss) mossy(g, f)
      }
    },
  },
  crystal: {
    name: 'Crystal',
    group: 'Blank',
    size: [2.6, 4, 2.6],
    solid: true,
    fields: {
      count: count('Crystals', 1, 24, 5),
      sides: count('Sides', 3, 10, 6),
      thick: share('Thickness', 0.3, 0.05, 1),
      point: share('Pointed part', 0.35, 0.02, 1),
      variety: share('Height variety', 0.5),
      fan: share('Fan out', 0.4, 0, 1.2),
      baseColor: tone('Crystal', '#3a9fd0', 'crystal'),
      tipColor: tone('Tips', '#a8f0ff', 'crystal', 'baseColor'),
      rock: flag('Rock underneath', false),
      rockColor: tone('Rock', '#7b7f8c', 'stone'),
      seed,
    },
    build(m, f, { w, h, d }, rand) {
      const n = round(f.count),
        wide = min(w, d)
      for (let i = 0; i < n; i++) {
        const a = i * 2.4,
          t = n === 1 ? 0 : sqrt(i / n),
          high = h * (1 - f.variety * t * lerp(0.7, 1.1, rand())),
          r = ((wide * f.thick) / 2) * lerp(1, 0.6, t),
          lean = t * f.fan * 0.8,
          body = high * (1 - f.point),
          g = new T.CylinderGeometry(r, r * 0.84, body, round(f.sides)).translate(0, body / 2, 0),
          tip = new T.ConeGeometry(r, high - body, round(f.sides)).translate(
            0,
            body + (high - body) / 2,
            0,
          ),
          at = [cos(a) * t * wide * 0.24, 0, sin(a) * t * wide * 0.24],
          turn = new T.Euler().setFromQuaternion(
            new T.Quaternion().setFromAxisAngle(new T.Vector3(sin(a), 0, -cos(a)), lean),
            'YXZ',
          ),
          shade = (color, y) =>
            color.set(f.baseColor).lerp(new T.Color(f.tipColor), min(1, max(0, y / h)))
        for (const part of [g, tip])
          m.add(part, f.baseColor, { at, turn: [turn.x, turn.y, turn.z], shade })
      }
      if (f.rock)
        m.add(lumpy(new T.IcosahedronGeometry(0.5, 1), 0.4, 0.4, f.seed), f.rockColor, {
          at: [0, h * 0.02, 0],
          scale: [w * 0.9, h * 0.2, d * 0.9],
        })
    },
  },
  building: {
    name: 'Building',
    group: 'Blank',
    groups: ['Landmarks'],
    size: [8, 8, 7],
    solid: true,
    metric: true,
    fields: {
      sides: count('Sides', 3, 17, 4),
      floors: count('Floors', 1, 20, 2),
      roof: pick(
        'Roof',
        {
          gable: 'Gable',
          hip: 'Pyramid',
          flat: 'Flat',
          dome: 'Dome',
          cone: 'Cone',
          shed: 'Sloped',
        },
        'gable',
      ),
      roofRise: share('Roof height', 0.3, 0.02, 0.9),
      eaves: num('Overhang', 0, 3, 0.4, 0.05, ' m'),
      windows: count('Windows each side', 0, 12, 2),
      windowWidth: num('Window width', 0.2, 4, 1, 0.05, ' m'),
      windowHeight: share('Window height', 0.42, 0.1, 0.9),
      door: flag('Door', true),
      doorWidth: num('Door width', 0.5, 5, 1.2, 0.05, ' m'),
      chimney: flag('Chimney', false),
      base: num('Foundation', 0, 3, 0.3, 0.05, ' m'),
      wallColor: tone('Walls', '#f0d9b5', 'plaster'),
      roofColor: tone('Roof', '#d1573c', 'tiles'),
      trimColor: tone('Trim', '#7b4a34', 'wood'),
      glassColor: tone('Windows', '#4d7f9c', 'metal'),
    },
    build(m, f, { w, h, d }) {
      const top = f.roof === 'flat' ? h - 0.3 : h * (1 - f.roofRise),
        eave = min(f.eaves, w * 0.2, d * 0.2),
        // The roof decides how far out the piece goes, so the walls sit inside.
        [bw, bd] = [w - eave * 2, d - eave * 2],
        points = outline({ sides: f.sides }),
        ring = (s, x = bw, z = bd) => ({ w: x * s, d: z * s })
      const block = (color, y, high, size) => {
        const g = maker()
        solid(g, { sides: f.sides, arc: 360 }, { ...size, h: high }, { top: color, side: color })
        m.add(g.finish(), color, { at: [0, y, 0] })
      }
      if (f.base) block(painted(f.trimColor, 'stone', f.trimColor.part), 0, f.base, ring(1.03))
      block(f.wallColor, 0, top, ring(1))
      const floors = round(f.floors),
        storey = (top - f.base) / floors
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length],
          a = [p[0] * bw, p[1] * bd],
          b = [q[0] * bw, q[1] * bd],
          long = Math.hypot(b[0] - a[0], b[1] - a[1]),
          turn = Math.atan2(b[0] - a[0], b[1] - a[1]) + PI / 2,
          out = [cos(PI / 2 - turn), sin(PI / 2 - turn)],
          front = i === 0
        if (f.sides > 16 && i % 6) return
        const spots = f.sides > 16 ? 1 : round(f.windows)
        for (let s = 0; s < floors; s++)
          for (let k = 0; k < spots; k++) {
            const t = (k + 0.5) / spots,
              door = front && f.door && s === 0
            if (door && abs(t - 0.5) * long < (f.doorWidth + f.windowWidth) / 2 + 0.15) continue
            const width = min(f.windowWidth, (long / spots) * 0.82),
              x = lerp(a[0], b[0], t),
              z = lerp(a[1], b[1], t),
              y = f.base + storey * (s + 0.52),
              high = storey * f.windowHeight,
              side = f.sides > 16 ? [x / (bw / 2), z / (bd / 2)] : out
            m.box(f.trimColor, x, y, z, width + 0.18, high + 0.18, 0.12, [0, turn, 0])
            m.box(f.glassColor, x + side[0] * 0.05, y, z + side[1] * 0.05, width, high, 0.12, [
              0,
              turn,
              0,
            ])
          }
        if (front && f.door) {
          const x = (a[0] + b[0]) / 2,
            z = (a[1] + b[1]) / 2,
            high = min(storey * 0.8, 2.6)
          m.box(f.trimColor, x, f.base + high / 2, z, f.doorWidth, high, 0.22, [0, turn, 0])
        }
      })
      const rise = h - top
      if (f.roof === 'flat') block(f.roofColor, top, 0.3, { w, d })
      else if (f.roof === 'gable' || f.roof === 'shed') {
        const along = f.roof === 'gable' ? 0 : w / 2,
          shape = new T.Shape([
            new T.Vector2(-w / 2, 0),
            new T.Vector2(w / 2, 0),
            new T.Vector2(along, rise),
          ])
        m.add(
          new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2),
          f.roofColor,
          {
            at: [0, top, 0],
          },
        )
      } else {
        const g = maker()
        const round17 =
          f.roof === 'dome' || f.roof === 'cone'
            ? { sides: f.roof === 'cone' ? f.sides : 17 }
            : { sides: f.sides }
        solid(
          g,
          { ...round17, arc: 360, dome: f.roof === 'dome' ? 1 : 0 },
          { w, h: rise, d },
          { top: f.roofColor, side: f.roofColor },
        )
        const roof = g.finish()
        if (f.roof !== 'dome') {
          const { position } = roof.attributes
          for (let i = 0; i < position.count; i++) {
            const t = 1 - position.getY(i) / rise
            position.setX(i, position.getX(i) * max(0.004, t))
            position.setZ(i, position.getZ(i) * max(0.004, t))
          }
        }
        m.add(roof, f.roofColor, { at: [0, top, 0] })
      }
      if (f.chimney)
        m.box(
          f.trimColor,
          w * 0.24,
          top + rise * 0.5,
          d * 0.16,
          min(1, w * 0.12),
          rise,
          min(1, w * 0.12),
        )
    },
    // Walls first, then the roof as a few steps, so it can be climbed.
    boxes(f, { w, h, d }) {
      const top = f.roof === 'flat' ? h - 0.3 : h * (1 - f.roofRise),
        eave = min(f.eaves, w * 0.2, d * 0.2),
        list = [[-w / 2 + eave, 0, -d / 2 + eave, w / 2 - eave, top, d / 2 - eave]]
      if (f.roof === 'flat') return [...list, [-w / 2, top, -d / 2, w / 2, h, d / 2]]
      const n = 6
      for (let i = 0; i < n; i++) {
        const y0 = top + ((h - top) * i) / n,
          y1 = top + ((h - top) * (i + 1)) / n,
          t = (i + 0.5) / n,
          s = f.roof === 'dome' ? sqrt(1 - t * t) : 1 - t,
          x = (w / 2) * s,
          z = f.roof === 'gable' || f.roof === 'shed' ? d / 2 : (d / 2) * s
        list.push([
          f.roof === 'shed' ? w / 2 - x * 2 : -x,
          y0,
          -z,
          f.roof === 'shed' ? w / 2 : x,
          y1,
          z,
        ])
      }
      return list
    },
  },
  post: {
    name: 'Post',
    group: 'Blank',
    groups: ['Signs and shade'],
    size: [1.6, 5, 1.6],
    fields: {
      head: pick(
        'On top',
        {
          ball: 'Globe',
          lantern: 'Lantern',
          shade: 'Cone shade',
          sign: 'Sign',
          arrow: 'Arrow sign',
          flag: 'Flag',
          parasol: 'Parasol',
          none: 'Nothing',
        },
        'lantern',
      ),
      headSize: share('Top size', 0.5, 0.05, 1),
      arms: count('Arms', 0, 6, 0),
      armLength: share('Arm length', 0.8, 0.1, 1),
      thick: share('Thickness', 0.1, 0.01, 0.6),
      poleTaper: share('Pole taper', 0.2, 0, 0.9),
      sides: count('Sides', 3, 16, 8),
      base: share('Base size', 0.3, 0, 1),
      poleColor: tone('Pole', '#3d4a61', 'metal'),
      headColor: tone('Top', '#ffd98a'),
      trimColor: tone('Trim', '#2a3547', 'metal'),
    },
    build(m, f, { w, h, d }) {
      const wide = min(w, d),
        r = (wide * f.thick) / 2,
        s = wide * f.headSize,
        pole = f.arms && f.head !== 'none' ? h * 0.94 : f.head === 'none' ? h : h - s * 0.8,
        n = round(f.sides)
      m.tube(f.poleColor, 0, pole / 2, 0, r, r * (1 - f.poleTaper), pole, n)
      if (f.base)
        m.tube(
          f.trimColor,
          0,
          h * 0.02,
          0,
          (wide * f.base) / 2,
          max(r, wide * f.base * 0.34),
          h * 0.04,
          n,
        )
      const head = (x, y, z, s) => {
        // Carry the pole on up to whatever hangs from it.
        if (['shade', 'sign', 'arrow', 'parasol'].includes(f.head))
          m.tube(f.poleColor, x, y + s * 0.25, z, r * (1 - f.poleTaper), r * 0.6, s * 0.5, n)
        if (f.head === 'ball') m.ball(f.headColor, x, y + s / 2, z, s, s, s, 2)
        else if (f.head === 'lantern') {
          m.box(f.headColor, x, y + s * 0.42, z, s * 0.56, s * 0.62, s * 0.56)
          m.box(f.trimColor, x, y + s * 0.06, z, s * 0.7, s * 0.1, s * 0.7)
          m.add(new T.ConeGeometry(s * 0.52, s * 0.3, 4).rotateY(PI / 4), f.trimColor, {
            at: [x, y + s * 0.88, z],
          })
        } else if (f.head === 'shade') {
          m.add(new T.ConeGeometry(s * 0.5, s * 0.6, n), f.trimColor, { at: [x, y + s * 0.6, z] })
          m.ball(f.headColor, x, y + s * 0.3, z, s * 0.4, s * 0.4, s * 0.4)
        } else if (f.head === 'sign' || f.head === 'arrow') {
          m.box(
            f.headColor,
            x,
            y + s * 0.4,
            z,
            s * (f.head === 'arrow' ? 0.8 : 1),
            s * 0.56,
            s * 0.08,
          )
          if (f.head === 'arrow')
            m.add(
              new T.CylinderGeometry(s * 0.4, s * 0.4, s * 0.08, 3)
                .rotateX(PI / 2)
                .rotateZ(-PI / 2),
              f.headColor,
              {
                at: [x + s * 0.5, y + s * 0.4, z],
                scale: [0.8, 0.9, 1],
              },
            )
        } else if (f.head === 'flag') {
          m.tube(f.poleColor, x, y + s * 0.4, z, r * 0.7, r * 0.7, s * 0.8, 6)
          m.box(f.headColor, x + s * 0.5, y + s * 0.45, z, s, s * 0.6, s * 0.05)
        } else if (f.head === 'parasol')
          m.add(new T.ConeGeometry(s * 0.5, s * 0.4, max(6, n)), f.headColor, {
            at: [x, y + s * 0.6, z],
          })
      }
      if (!f.arms) head(0, pole, 0, s)
      for (let i = 0; i < f.arms; i++) {
        const a = (i / f.arms) * PI * 2,
          out = (wide / 2) * f.armLength,
          x = cos(a) * out,
          z = sin(a) * out,
          small = s * 0.6
        m.limb(f.poleColor, [0, pole * 0.94, 0], [x, pole, z], r * 0.6, r * 0.6, n)
        head(x, f.head === 'none' ? pole : pole - small, z, small)
      }
    },
  },
  fence: {
    name: 'Fence',
    group: 'Blank',
    size: [6, 1.4, 0.3],
    solid: true,
    metric: true,
    fields: {
      gap: num('Post spacing', 0.4, 12, 2, 0.1, ' m'),
      post: num('Post width', 0.05, 1.5, 0.2, 0.01, ' m'),
      rails: count('Rails', 0, 8, 2),
      rail: num('Rail height', 0.03, 1, 0.14, 0.01, ' m'),
      infill: pick(
        'Between posts',
        { none: 'Open', pickets: 'Pickets', panel: 'Solid panel', cross: 'Crossed' },
        'none',
      ),
      point: pick('Post tops', { flat: 'Flat', point: 'Pointed', ball: 'Ball' }, 'flat'),
      postColor: tone('Posts', '#8f5a36', 'wood'),
      railColor: tone('Rails', '#b97a48', 'wood'),
    },
    build(m, f, { w, h, d }) {
      const n = max(1, round(w / f.gap)),
        p = min(f.post, w / 2),
        cap = f.point === 'flat' ? 0 : min(p * 0.9, h * 0.25),
        deep = min(d, max(0.04, d)),
        run = (w - p) / n
      for (let i = 0; i <= n; i++) {
        const x = -w / 2 + p / 2 + i * run
        m.box(f.postColor, x, (h - cap) / 2, 0, p, h - cap, deep)
        if (f.point === 'point')
          m.add(new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(PI / 4), f.postColor, {
            at: [x, h - cap / 2, 0],
            scale: [p, cap, deep],
          })
        if (f.point === 'ball')
          m.ball(f.postColor, x, h - cap / 2, 0, p * 1.1, cap * 1.1, deep * 1.1)
      }
      const top = h - cap - f.rail * 0.8
      for (let i = 0; i < f.rails; i++) {
        const y = f.rails === 1 ? top * 0.8 : lerp(h * 0.24, top, i / (f.rails - 1))
        m.box(f.railColor, 0, y, 0, w - p, f.rail, deep * 0.5)
      }
      if (f.infill === 'panel')
        m.box(f.railColor, 0, (top + h * 0.06) / 2, 0, w - p, top - h * 0.06, deep * 0.34)
      if (f.infill === 'pickets')
        for (let i = 0; i < n; i++) {
          const each = max(1, floor((run - p) / 0.34))
          for (let k = 0; k < min(each, 14); k++)
            m.box(
              f.railColor,
              -w / 2 + p + i * run + ((run - p) * (k + 0.5)) / min(each, 14),
              h * 0.46,
              deep * 0.3,
              0.16,
              h * 0.84,
              deep * 0.24,
            )
        }
      if (f.infill === 'cross')
        for (let i = 0; i < n; i++) {
          const a = -w / 2 + p + i * run,
            b = a + run - p
          for (const [y0, y1] of [
            [h * 0.1, top],
            [top, h * 0.1],
          ])
            m.limb(f.railColor, [a, y0, 0], [b, y1, 0], f.rail / 2, f.rail / 2, 4)
        }
    },
    boxes: (f, { w, h, d }) => [[-w / 2, 0, -d / 2, w / 2, h, d / 2]],
  },
  arch: {
    name: 'Arch',
    group: 'Blank',
    size: [8, 7, 2],
    solid: true,
    metric: true,
    fields: {
      legs: share('Leg width', 0.2, 0.03, 0.48),
      curve: share('Curve', 1),
      crown: share('Top thickness', 0.2, 0.03, 0.8),
      stones: flag('Show the blocks', true),
      cap: num('Cap', 0, 2, 0.3, 0.05, ' m'),
      stoneColor: tone('Stone', '#d8c3a0', 'stone'),
      jointColor: tone('Second stone', '#c7ae87', 'stone'),
      capColor: tone('Cap', '#a9906b', 'stone'),
    },
    build(m, f, { w, h, d }) {
      const leg = w * f.legs,
        high = h - f.cap,
        open = w - leg * 2,
        crown = high * f.crown,
        spring = max(0, high - crown - (open / 2) * f.curve),
        rise = high - crown - spring,
        n = 14,
        // The underside, from one leg to the other.
        curve = Array.from({ length: n + 1 }, (_, i) => {
          const a = PI - (i / n) * PI,
            x = -open / 2 + (i / n) * open
          return f.curve ? [cos(a) * (open / 2), spring + sin(a) * rise] : [x, spring + rise]
        }),
        bricks = max(1, round(spring / 0.9))
      for (const k of [-1, 1])
        for (let i = 0; i < (f.stones ? bricks : 1); i++) {
          const each = spring / (f.stones ? bricks : 1)
          m.box(
            f.stones && i % 2 ? f.jointColor : f.stoneColor,
            k * (w / 2 - leg / 2),
            each * (i + 0.5),
            0,
            leg,
            each,
            d,
          )
        }
      for (let i = 0; i < n; i++) {
        const [a, b] = [curve[i], curve[i + 1]],
          x0 = i ? a[0] : -w / 2,
          x1 = i === n - 1 ? w / 2 : b[0],
          shape = new T.Shape([
            new T.Vector2(x0, i ? a[1] : spring),
            ...(i ? [] : [new T.Vector2(a[0], a[1])]),
            new T.Vector2(b[0], b[1]),
            ...(i === n - 1 ? [new T.Vector2(x1, spring)] : []),
            new T.Vector2(x1, high),
            new T.Vector2(x0, high),
          ])
        m.add(
          new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2),
          f.stones && i % 2 ? f.jointColor : f.stoneColor,
        )
      }
      if (f.cap) m.box(f.capColor, 0, h - f.cap / 2, 0, w, f.cap, d)
    },
    boxes(f, { w, h, d }) {
      const leg = w * f.legs,
        high = h - f.cap,
        open = w - leg * 2,
        spring = max(0, high * (1 - f.crown) - (open / 2) * f.curve),
        rise = high * (1 - f.crown) - spring,
        list = [
          [-w / 2, 0, -d / 2, -w / 2 + leg, h, d / 2],
          [w / 2 - leg, 0, -d / 2, w / 2, h, d / 2],
        ],
        n = f.curve ? 8 : 1
      for (let i = 0; i < n; i++) {
        const a = -open / 2 + (i / n) * open,
          b = a + open / n,
          x = min(abs(a), abs(b)) * (a * b < 0 ? 0 : 1),
          y = spring + (f.curve ? rise * sqrt(max(0, 1 - (x / (open / 2)) ** 2)) : rise)
        list.push([a, y, -d / 2, b, h, d / 2])
      }
      return list
    },
  },
  stairs: {
    name: 'Stairs',
    group: 'Blank',
    size: [4, 4, 8],
    solid: true,
    metric: true,
    fields: {
      steps: count('Steps', 1, 40, 8),
      open: flag('Open underneath', false),
      tread: num('Step thickness', 0.05, 2, 0.3, 0.05, ' m'),
      stepColor: tone('Steps', '#d9b98a', 'wood'),
      sideColor: tone('Sides', '#a9794c', 'wood'),
    },
    build(m, f, { w, h, d }) {
      const n = round(f.steps)
      for (let i = 0; i < n; i++) {
        const y = (h * (i + 1)) / n,
          thick = min(f.tread, y),
          z = d / 2 - (d * (i + 0.5)) / n,
          deep = d / n
        m.box(f.stepColor, 0, y - thick / 2, z, w, thick, deep)
        if (!f.open && y > thick)
          m.box(f.sideColor, 0, (y - thick) / 2, z, w * 0.96, y - thick, deep)
      }
    },
    boxes(f, { w, h, d }) {
      const n = round(f.steps)
      return Array.from({ length: n }, (_, i) => {
        const y = (h * (i + 1)) / n
        return [
          -w / 2,
          f.open ? max(0, y - f.tread) : 0,
          d / 2 - (d * (i + 1)) / n,
          w / 2,
          y,
          d / 2 - (d * i) / n,
        ]
      })
    },
  },
  boat: {
    name: 'Boat',
    group: 'Blank',
    groups: ['Boats and sails'],
    size: [3.4, 6, 8],
    fields: {
      hull: share('Hull height', 0.2, 0.05, 0.8),
      point: share('Pointed bow', 0.8),
      masts: count('Masts', 0, 4, 1),
      sail: share('Sail size', 0.8, 0, 1),
      cabin: flag('Cabin', false),
      hullColor: tone('Hull', '#ff570d', 'wood'),
      deckColor: tone('Deck', '#e0ae76', 'wood'),
      sailColor: tone('Sails', '#f6f7fc'),
      mastColor: tone('Masts', '#8f5a36', 'wood'),
    },
    build(m, f, { w, h, d }) {
      const high = h * f.hull,
        shape = (s) => {
          const x = (w / 2) * s,
            z = (d / 2) * s,
            bow = z - f.point * z * 0.9
          return new T.Shape([
            new T.Vector2(-x * 0.8, -z),
            new T.Vector2(x * 0.8, -z),
            new T.Vector2(x, -z * 0.4),
            new T.Vector2(x, bow * 0.6),
            new T.Vector2(x * (1 - f.point), z),
            new T.Vector2(-x * (1 - f.point), z),
            new T.Vector2(-x, bow * 0.6),
            new T.Vector2(-x, -z * 0.4),
          ])
        },
        g = new T.ExtrudeGeometry(shape(1), { depth: high, bevelEnabled: false }).rotateX(-PI / 2),
        { position } = g.attributes
      for (let i = 0; i < position.count; i++) {
        const s = lerp(0.62, 1, position.getY(i) / high)
        position.setX(i, position.getX(i) * s)
        position.setZ(i, position.getZ(i) * lerp(0.8, 1, position.getY(i) / high))
      }
      m.add(g, f.hullColor)
      m.add(
        new T.ExtrudeGeometry(shape(0.86), { depth: 0.02 * h, bevelEnabled: false }).rotateX(
          -PI / 2,
        ),
        f.deckColor,
        {
          at: [0, high, 0],
        },
      )
      if (f.cabin) {
        m.box(f.deckColor, 0, high + h * 0.09, d * 0.2, w * 0.56, h * 0.18, d * 0.26)
        m.box(f.hullColor, 0, high + h * 0.19, d * 0.2, w * 0.62, h * 0.03, d * 0.3)
      }
      for (let i = 0; i < f.masts; i++) {
        const z = f.masts === 1 ? -d * 0.08 : lerp(-d * 0.3, d * 0.24, i / (f.masts - 1))
        m.tube(f.mastColor, 0, (h + high) / 2, z, w * 0.03, w * 0.018, h - high, 7)
        if (!f.sail) continue
        const tall = (h - high) * 0.86,
          deep = min(d * 0.5, (d * 0.7) / f.masts) * f.sail,
          sail = new T.Shape([new T.Vector2(0, 0), new T.Vector2(deep, 0), new T.Vector2(0, tall)])
        m.add(
          new T.ExtrudeGeometry(sail, { depth: w * 0.02, bevelEnabled: false }).rotateY(-PI / 2),
          f.sailColor,
          { at: [w * 0.02, high + (h - high) * 0.1, z + w * 0.05] },
        )
      }
    },
  },
  balloon: {
    name: 'Balloon',
    group: 'Blank',
    groups: ['Balloons'],
    size: [9, 13, 9],
    fields: {
      stripes: count('Stripes', 1, 24, 10),
      narrow: share('Narrow neck', 0.55, 0, 0.95),
      basket: share('Basket size', 0.16, 0.02, 0.6),
      ropes: share('Rope length', 0.14, 0, 0.5),
      firstColor: tone('First stripe', '#ff570d'),
      secondColor: tone('Second stripe', '#fff3df'),
      basketColor: tone('Basket', '#a06a3c', 'wood'),
    },
    build(m, f, { w, h, d }) {
      const box = w * f.basket,
        low = box * 0.8 + h * f.ropes,
        tall = h - low,
        n = round(f.stripes),
        profile = Array.from({ length: 13 }, (_, i) => {
          const t = i / 12,
            r = sin(PI * (0.12 + 0.88 * t) ** 0.8) ** 0.75
          return [max(0.0001, lerp(r, 1 - f.narrow, max(0, 1 - t * 5)) * 0.5), t]
        })
      profile[12][0] = 0.0001
      const wedge = max(1, ceil(24 / n)),
        parts = [[], []]
      for (let i = 0; i < n * wedge; i++) {
        const [a, b] = [i, i + 1].map((k) => (k / (n * wedge)) * PI * 2),
          into = parts[floor(i / wedge) % 2]
        for (let k = 0; k < 12; k++) {
          const [[r0, y0], [r1, y1]] = [profile[k], profile[k + 1]],
            at = (a, r, y) => [cos(a) * r * w, low + y * tall, sin(a) * r * d],
            [p, q, u, v] = [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)]
          into.push(...p, ...u, ...q, ...p, ...v, ...u)
        }
      }
      parts.forEach((list, i) => {
        if (!list.length) return
        m.add(tidy(list), i ? f.secondColor : f.firstColor)
      })
      m.box(f.basketColor, 0, box * 0.4, 0, box, box * 0.8, box)
      const neck = (1 - f.narrow) * 0.5 * w * 0.92
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          m.limb(
            f.basketColor,
            [x * box * 0.45, box * 0.8, z * box * 0.45],
            [x * neck * 0.7, low + tall * 0.02, z * neck * 0.7],
            w * 0.004,
            w * 0.004,
            4,
          )
    },
  },
}

// Long leaves around a middle point, each a bent strip.
function fronds(m, f, { crown, cw, cd, n, rand, h, up = 0.07 }) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + rand() * 0.25,
      len = 0.5 * (0.85 + rand() * 0.15),
      points = Array.from({ length: 6 }, (_, k) => {
        const t = k / 5
        return [
          cos(a) * len * t * cw,
          min(
            h,
            max(0, crown + h * up * sin(PI * min(1, t * 1.1) * 0.62) - f.droop * h * 0.3 * t * t),
          ),
          sin(a) * len * t * cd,
        ]
      }),
      list = [],
      side = [-sin(a), cos(a)]
    for (let k = 0; k < 5; k++) {
      const wide = (t) => sin(PI * min(1, 0.12 + t * 0.88)) * min(cw, cd) * 0.075,
        [p, q] = [points[k], points[k + 1]],
        [r0, r1] = [wide(k / 5), wide((k + 1) / 5)],
        out = (v, r, s) => [v[0] + side[0] * r * s, v[1] - r * 0.35, v[2] + side[1] * r * s]
      for (const s of [-1, 1]) {
        const e = out(p, r0, s),
          g = out(q, r1, s)
        // Both faces, as a leaf is seen from underneath too.
        list.push(...p, ...q, ...g, ...p, ...g, ...e, ...p, ...g, ...q, ...p, ...e, ...g)
      }
    }
    m.add(tidy(list), f.leafColor, {
      kind: 'blade',
      shade: (color, y, i) =>
        color.set(f.leafColor).lerp(new T.Color(f.tipColor), floor(i / 12) / 10),
    })
  }
}
function blade(m, f, foot, head, wide, curl, a, shade) {
  const list = [],
    side = [-sin(a) * wide * 0.5, cos(a) * wide * 0.5],
    at = (t) => [
      lerp(foot[0], head[0], t) + cos(a) * curl * t * t * 0.4,
      head[1] * (t - max(0, curl) * 0.0001),
      lerp(foot[2], head[2], t) + sin(a) * curl * t * t * 0.4,
    ],
    n = 4
  for (let i = 0; i < n; i++) {
    const [p, q] = [at(i / n), at((i + 1) / n)],
      [r0, r1] = [i / n, (i + 1) / n].map((t) => sin(PI * min(1, 0.25 + t * 0.75))),
      [a0, b0, a1, b1] = [
        [p[0] - side[0] * r0, p[1], p[2] - side[1] * r0],
        [p[0] + side[0] * r0, p[1], p[2] + side[1] * r0],
        [q[0] - side[0] * r1, q[1], q[2] - side[1] * r1],
        [q[0] + side[0] * r1, q[1], q[2] + side[1] * r1],
      ]
    list.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1, ...a0, ...b1, ...b0, ...a0, ...a1, ...b1)
  }
  m.add(tidy(list), f.leafColor, { shade, kind: 'blade' })
}
// Colour the faces that look up.
function mossy(g, f) {
  const { position, color, matter: kinds, part } = g.attributes,
    [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
    moss = new T.Color(f.mossColor)
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i)
    b.fromBufferAttribute(position, i + 1)
    c.fromBufferAttribute(position, i + 2)
    const up = b.sub(a).cross(c.sub(a)).normalize().y
    if (up < 1 - f.moss * 0.95) continue
    for (let k = i; k < i + 3; k++) {
      color.setXYZ(k, moss.r, moss.g, moss.b)
      kinds.setX(k, matter.turf)
      part.setX(k, f.mossColor.part)
    }
  }
}

// Every setting a piece of this type has, its own first and then the bends.
export const fieldsOf = (type) => ({ ...types[type]?.fields, ...bends, seed })
// Settings that do nothing with the others as they are, so Studio can hide them.
const idle = {
  platform: (f) => [f.tiers < 2 && 'step'],
  solid: (f) => [f.tiers < 2 ? 'step' : 'dome'],
  tree: (f) => {
    const { canopy } = f,
      whole = ['round', 'column', 'flat'].includes(canopy)
    return [
      ...(canopy === 'bare'
        ? ['canopyFrom', 'canopyWidth', 'detail', 'lumps', 'leafColor', 'tipColor']
        : []),
      ...(whole || canopy === 'bare' ? ['layers', 'tip'] : []),
      ...(canopy === 'palm' ? ['canopyFrom', 'detail', 'lumps', 'tip'] : ['droop']),
      !f.fruit && 'fruitColor',
    ]
  },
  plant: ({ kind }) => [
    kind !== 'flower' && 'petals',
    kind !== 'flower' && 'stemColor',
    !['flower', 'mushroom'].includes(kind) && 'bloom',
    !['flower', 'mushroom'].includes(kind) && 'bloomColor',
    !['flower', 'mushroom'].includes(kind) && 'heartColor',
    kind === 'mushroom' && 'leafColor',
    kind === 'mushroom' && 'tipColor',
    kind !== 'bush' && 'lumps',
    !['blades', 'fern'].includes(kind) && 'curl',
    !['blades', 'flower'].includes(kind) && 'width',
    kind === 'fern' && 'spread',
    kind === 'fern' && 'length',
  ],
  cactus: (f) => [!f.arms && 'armFrom', !f.arms && 'armRise', !f.blooms && 'bloomColor'],
  rock: (f) => [f.pieces < 2 && 'spread', !f.moss && 'mossColor'],
  crystal: (f) => [!f.rock && 'rockColor', f.count < 2 && 'variety', f.count < 2 && 'fan'],
  building: (f) => [
    ...(f.windows ? [] : ['windowWidth', 'windowHeight', 'glassColor']),
    !f.door && 'doorWidth',
    f.roof === 'flat' && 'roofRise',
  ],
  post: (f) => [!f.arms && 'armLength', ...(f.head === 'none' ? ['headSize', 'headColor'] : [])],
  fence: (f) => [!f.rails && f.infill !== 'cross' && 'rail'],
  arch: (f) => [!f.stones && 'jointColor', !f.cap && 'capColor'],
  stairs: (f) => [f.open && 'sideColor'],
  boat: (f) => [...(f.masts ? [] : ['sail', 'sailColor', 'mastColor']), !f.sail && 'sailColor'],
}
export function idleOf(type, form) {
  const f = formOf(type, form)
  return new Set([
    ...(idle[type]?.(f) ?? []),
    !f.rough && 'roughSize',
    !f.rough && !types[type]?.fields.seed && 'seed',
  ])
}
export const usualForm = (type) =>
  Object.fromEntries(Object.entries(fieldsOf(type)).map(([key, f]) => [key, f.usual]))
export const formOf = (type, form) => ({ ...usualForm(type), ...form })
// Only what was changed.
export function trimForm(type, form) {
  if (!form) return undefined
  const fields = fieldsOf(type),
    kept = Object.entries(form).filter(([key, v]) => fields[key] && v !== fields[key].usual)
  return kept.length ? Object.fromEntries(kept) : undefined
}
// Check settings written by hand, and say exactly what is wrong.
export function readForm(type, form, where, bad) {
  if (form === undefined || form === null) return undefined
  if (typeof form !== 'object' || Array.isArray(form)) {
    bad(where, '"form" must be a set of settings')
    return undefined
  }
  const fields = fieldsOf(type),
    kept = {}
  for (const [key, value] of Object.entries(form)) {
    const field = fields[key],
      at = where + ' form.' + key
    if (!field) bad(at, 'is not a setting of this piece. It has ' + Object.keys(fields).join(', '))
    else if (field.color) {
      if (!hex.test(value)) bad(at, 'must be a colour such as #ffaa00')
      else kept[key] = value
    } else if (field.options) {
      if (!field.options[value]) bad(at, 'must be one of ' + Object.keys(field.options).join(', '))
      else kept[key] = value
    } else if (field.flag) kept[key] = value === true
    else if (!Number.isFinite(value) || value < field.min || value > field.max)
      bad(at, 'must be a number from ' + field.min + ' to ' + field.max)
    else kept[key] = value
  }
  return Object.keys(kept).length ? kept : undefined
}

// A colour that knows what it is painted on, and which part of the piece it is.
const painted = (color, kind, part = 0) => Object.assign(new T.Color(color), { kind, part })

// The parts of a piece that can each have a material, in the order models number them.
export const partKeys = (type) =>
  Object.keys(types[type]?.fields ?? {})
    .filter((key) => types[type].fields[key].color)
    .map((key) => key.slice(0, -5))
export function partsOfType(type, form) {
  const { fields } = types[type],
    unused = idleOf(type, form)
  return partKeys(type)
    .filter((key) => !fields[key + 'Color'].blend)
    .map((key) => ({ key, name: fields[key + 'Color'].name, unused: unused.has(key + 'Color') }))
}
// Parts with a colour someone chose, which a material keeps.
export function dyedParts(type, form = {}) {
  const { fields } = types[type]
  return new Set(
    Object.keys(form)
      .filter((key) => fields[key]?.color && form[key] !== fields[key].usual)
      .map((key) => (fields[key].blend ?? key).slice(0, -5)),
  )
}

// A finished prop, one unit in each direction, with its base at the origin.
export function buildGeneric(type, form, size) {
  const def = types[type],
    f = formOf(type, form),
    [w, h, d] = def.metric ? size : def.size,
    m = maker()
  partKeys(type).forEach((key, i) => {
    const field = key + 'Color'
    f[field] = painted(f[field], def.fields[field].kind, i)
  })
  def.build(m, f, { w, h, d }, random(f.seed ?? 1))
  const g = crease(m.finish()),
    { position, facing, matter: kinds } = g.attributes
  // Leaves are drawn from their place in the plant, which is measured by its height.
  for (let i = 0; i < position.count; i++)
    if (kinds.getX(i) === matter.leaf)
      facing.setXYZ(i, position.getX(i) / h, position.getY(i) / h, position.getZ(i) / h)
  g.scale(1 / w, 1 / h, 1 / d)
  return deform(g, f)
}
// A platform's body, in metres.
export function buildSolidPlatform(form, { w, h, d }, color) {
  const m = maker(),
    f = formOf('platform', form)
  solid(m, f, { w, h, d }, { top: color, side: color, hung: true })
  return crease(m.finish())
}

// How a solid narrows on its way up, as [from, to, size], for collision.
export function slices(f, hung) {
  const tiers = round(f.tiers ?? 1)
  if (tiers > 1)
    return Array.from({ length: tiers }, (_, i) => [
      i / tiers,
      (i + 1) / tiers,
      1 - f.step * (hung ? 1 - i / (tiers - 1) : i / (tiers - 1)),
    ])
  if (hung || !f.dome) return [[0, 1, 1]]
  const n = 6
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n,
      high = (t - (1 - f.dome)) / f.dome,
      s = high > 0 ? sqrt(max(0.02, 1 - high * high)) : 1
    return [i / n, (i + 1) / n, s]
  })
}
