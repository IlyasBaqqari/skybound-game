import * as T from 'three'
import { angles } from '../shared/pieces.js'
import {
  clamp,
  createHeight,
  createPull,
  hypot,
  isHeight,
  lerp,
  lumps,
  over,
  rolling,
  share,
  under,
  weather,
  worn,
  ease,
} from './landform.js'
import { chance } from './noise.js'
import { surfaces } from './surfaces.js'

// Land pieces: shapes that join up into mountains, foothills, caves and sky islands.
//
// Peaks, ridges, hills, plateaus and islands are heights, worked out once for each spot (see
// landform.js). Rocks and hollows can be any way up, so those are how far a point is from
// their surface, below zero inside. Pieces in the same group join, and so does the ground
// where they stand on it. Pieces in different groups only touch.
//
// Nothing here is worked out while the game runs. The mould samples it once, around the pieces,
// and everything reads that.
const { abs, floor, max, min, sqrt } = Math

// Sizes are width, height and depth, from the middle of the base. `size` and `options` are what
// a file means when it leaves them out, so they never change. `start` is what a new one gets:
// small and plain, to build bigger things from.
export const pieceShapes = {
  cone: {
    name: 'Peak',
    size: [30, 15, 28],
    options: { sharp: 0.5, spread: 6, bumps: 0.2, cliffs: 0, soft: 7 },
  },
  // A whole mountain in one, with arms of its own.
  peak: {
    name: 'Peak',
    size: [130, 50, 116],
    options: { sharp: 0.6, spread: 22, bumps: 0.65, cliffs: 0.35, soft: 24 },
  },
  ridge: {
    name: 'Ridge',
    size: [56, 30, 130],
    options: { sharp: 0.55, spread: 18, bumps: 0.65, cliffs: 0.3, soft: 20 },
    start: { size: [18, 9, 44], sharp: 0.45, spread: 6, bumps: 0.2, cliffs: 0, soft: 7 },
  },
  mound: {
    name: 'Hill',
    size: [60, 12, 54],
    options: { sharp: 0.3, spread: 14, bumps: 0.25, cliffs: 0, soft: 18 },
    start: { size: [30, 7, 28], spread: 8, bumps: 0.1, soft: 8 },
  },
  mesa: {
    name: 'Plateau',
    size: [80, 26, 70],
    options: { sharp: 0.6, spread: 14, bumps: 0.5, cliffs: 0.4, soft: 18 },
    start: { size: [32, 10, 30], spread: 5, bumps: 0.2, cliffs: 0.1, soft: 6 },
  },
  island: {
    name: 'Sky island',
    size: [64, 34, 54],
    options: { sharp: 0.45, spread: 0, bumps: 0.6, cliffs: 0.3, joined: false },
    start: { size: [30, 16, 26], bumps: 0.25, cliffs: 0.1 },
  },
  // Bare rocks.
  ball: {
    name: 'Rock',
    size: [14, 11, 12],
    options: { sharp: 0.6, spread: 2, bumps: 0.5, soft: 3 },
    start: { size: [8, 6.5, 7], bumps: 0.3, soft: 2 },
  },
  cave: {
    name: 'Cave',
    size: [36, 14, 30],
    options: { spread: 0, bumps: 0.5, soft: 4, hollow: true },
    start: { size: [18, 8, 16], bumps: 0.3, soft: 3 },
  },
  passage: {
    name: 'Passage',
    size: [9, 8, 40],
    options: { spread: 0, bumps: 0.5, soft: 3, hollow: true },
    start: { size: [7, 6, 22], bumps: 0.3, soft: 2 },
  },
  // Open to the sky, with its rim at the top of its size. Usually full of something.
  pool: {
    name: 'Basin',
    size: [32, 6, 28],
    options: { spread: 0, bumps: 0.35, soft: 3, hollow: true, level: 0.85 },
    start: { size: [18, 4, 16], bumps: 0.2, soft: 2 },
  },
  // Only in worlds made before there were caves and plateaus.
  block: { name: 'Block', size: [20, 14, 20], options: { sharp: 0.75, spread: 1.5, bumps: 0.3 } },
  slab: { name: 'Slab', size: [34, 6, 34], options: { sharp: 0.5, spread: 1.5, bumps: 0.3 } },
}
// What a new one of a shape is like.
export function startOf(shape) {
  const { size, options, start } = pieceShapes[shape],
    { size: small = size, ...more } = start ?? {}
  return { size: small, options: { ...options, ...more } }
}
export { isHeight }
export const oldShapes = ['peak', 'block', 'slab']
// Whether a shape only ever takes land away.
export const isHollow = (shape) => !!pieceShapes[shape].options.hollow
export const pieceLimits = {
  sharp: [0, 1],
  bumps: [0, 1],
  cliffs: [0, 1],
  soft: [0, 40],
  spread: [0, 40],
  flare: [0, 1],
  level: [0, 3],
}
export const pieceDefaults = {
  soft: 12,
  leanX: 0,
  leanZ: 0,
  joined: true,
  hollow: false,
  raised: false,
  flare: 0.5,
  liquid: null,
  level: 0.5,
  // Its bottom. Nothing means as the shape comes.
  deep: null,
  flat: null,
  tipX: 0,
  tipZ: 0,
  lowBumps: null,
  lowSurface: 'auto',
}
export const bottomLimits = { deep: [1, 400], flat: [0, 1], lowBumps: [0, 1] }
// The bottom of a piece, from the middle of its base: where it starts, how far down it goes
// from there, how flat it is and how far its lowest part sits to one side. Hollows have one
// too, which is their floor. An island and a basin are measured from the rim down, so theirs
// is as deep as they are tall.
export function bottomOf(o) {
  const { shape, w, h, d } = o,
    rim = shape === 'island' || shape === 'pool',
    dug = shape === 'cave' || (shape === 'ball' && o.hollow),
    // How much of the lower half is left once there is a floor to walk on.
    kept = shape === 'pool' ? 0.9 : shape === 'passage' ? 0.72 : dug ? 0.6 : 1
  const [from, deep, flat] = isHeight(shape)
    ? [rim ? h : 0, rim ? h : 0.42 * min(w, d), rim ? 0 : 0.25]
    : [rim ? h : h / 2, (rim ? h : h / 2) * kept, 0.5]
  return {
    from,
    kept,
    deep: rim ? deep : (o.deep ?? deep),
    flat: o.flat ?? flat,
    x: o.tipX ?? 0,
    z: o.tipZ ?? 0,
    own: (!rim && o.deep != null) || o.flat != null || !!o.tipX || !!o.tipZ,
  }
}
// Tells which points are on the bottom of a piece, for its surface.
export function belowOf(o) {
  const { elements: m } = pieceTurn(o),
    from = o.shape === 'island' ? o.h - 3 : isHeight(o.shape) ? -0.4 : o.h / 2
  return (x, y, z) => (x - o.x) * m[4] + (y - o.y) * m[5] + (z - o.z) * m[6] < from
}
// Whether a height on a piece is on its underside.
const isUnder = ({ shape, h }, y) => (shape === 'island' ? y < h * 0.7 : y < 0)
// What it is called until it is given a name. A basin is called after what is in it.
export const pieceName = ({ shape, liquid }) =>
  (shape === 'pool' && liquid) || pieceShapes[shape].name
// What the bed of a pool is made of, unless it was given a surface.
export const beds = { Water: 'sand', Lava: 'basalt' }
export const mostPoints = 24
const pieceSeed = (o) => o.seed ?? 1
const setting = (o, key) => o[key] ?? pieceShapes[o.shape].options[key] ?? pieceDefaults[key] ?? 0

// A stretched shape can only say about how far its side is. Near it that is close enough, but
// further off it must not claim more than `sure`, or thin land could be passed by unseen.
const NEAR = 3
const careful = (far, sure) =>
  far < 0 ? max(far, min(sure, -NEAR)) : min(far, max(sure, NEAR + (far - NEAR) * 0.5))

// ---- Points dragged on a piece
// They are kept as parts of its size, so they stay in place when it is made bigger:
// where on the piece, how far it was dragged, and how much of the piece follows.
const pullOf = ({ w, h, d }, [u, v, t, du, dv, dt, reach]) => ({
  at: [u * w, v * h, t * d],
  by: [du * w, dv * h, dt * d],
  reach: (reach * (w + d)) / 2,
})
function pullsOf(o) {
  const list = (o.points ?? []).map((p) => pullOf(o, p))
  if (o.leanX || o.leanZ)
    list.push({ at: [0, o.h, 0], by: [o.leanX, 0, o.leanZ], reach: max(o.w, o.d) * 0.6 })
  if (isHeight(o.shape) && (o.tipX || o.tipZ))
    list.push({
      at: [0, o.shape === 'island' ? 0 : -o.h, 0],
      by: [o.tipX, 0, o.tipZ],
      reach: max(o.w, o.d) * 0.6,
    })
  return list
}
// Whether a height hangs from its base instead of standing on it.
const hangs = ({ shape, pitch = 0, roll = 0 }) =>
  isHeight(shape) && Math.cos(pitch * (Math.PI / 180)) * Math.cos(roll * (Math.PI / 180)) < 0
// How a piece is turned. Heights only turn round, or hang upside down.
const turnOf = (o) =>
  new T.Matrix4().makeRotationFromEuler(
    angles(isHeight(o.shape) ? { yaw: o.yaw, pitch: hangs(o) ? 180 : 0, roll: 0 } : o),
  )

// ---- For moving its points about
export const pieceTurn = turnOf
// A new point at a spot on the piece as it is now, given from the middle of its base. Nothing
// moves until it is dragged.
export function pointAt(o, [x, y, z], reach = isHeight(o.shape) ? 0.34 : 0.45) {
  const high = isHeight(o.shape),
    // Heights only have a top and an underside.
    low = high && isUnder(o, y),
    side = high ? (low ? (o.shape === 'island' ? 0 : -o.h) : o.h) : y,
    all = pullsOf(o).filter((p) => !high || isUnder(o, p.at[1]) === low),
    { x: px, y: py, z: pz } = createPull(all, high)?.at(x, y, z) ?? { x: 0, y: 0, z: 0 }
  return [
    (x - px) / o.w,
    (high ? side : y - py) / o.h,
    (z - pz) / o.d,
    px / o.w,
    py / o.h,
    pz / o.d,
    reach,
  ]
}
// Good places for one, on its surface.
export function pieceSpots(o) {
  const { shape, w, h, d } = o,
    island = shape === 'island',
    // Four round its underside, and one at the lowest part.
    beneath = (ring) => {
      if (!island && o.joined !== false) return []
      const y = island ? 0 : -h
      return [[o.tipX ?? 0, y, o.tipZ ?? 0], ...ring(0.5, 4, y, 0.5)]
    }
  if (isHeight(shape)) {
    const long = shape === 'ridge',
      ring = (r, size, y, turn = 0) =>
        Array.from({ length: size }, (_, i) => {
          const a = ((i + turn) / size) * Math.PI * 2
          return [(Math.cos(a) * r * w) / 2, y, (Math.sin(a) * r * d) / 2]
        }),
      crest = (t) => (d >= w ? [0, h, (t * d) / 2] : [(t * w) / 2, h, 0])
    return long
      ? [...[-0.62, -0.3, 0, 0.3, 0.62].map(crest), ...beneath(ring)]
      : [[0, h, 0], ...ring(shape === 'mesa' ? 0.72 : 0.5, 6, h, 0.3), ...beneath(ring)]
  }
  const piece = compile({ ...o, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 })
  return [
    // The top of a basin is open.
    ...(shape === 'pool' ? [] : [[0, 1, 0]]),
    ...[0, 1, 2, 3, 4, 5].map((i) => [
      Math.cos((i * Math.PI) / 3),
      0.25,
      Math.sin((i * Math.PI) / 3),
    ]),
    ...(piece.hollow ? [] : [0.5, 2, 3.5].map((i) => [Math.cos(i * 1.4), 0.9, Math.sin(i * 1.4)])),
    // And its bottom.
    [0, -1, 0],
    ...[0.5, 1.5, 2.5, 3.5].map((i) => [
      Math.cos((i * Math.PI) / 2) * 0.6,
      -0.6,
      Math.sin((i * Math.PI) / 2) * 0.6,
    ]),
  ].map((way) => outTo(piece, o, way))
}
// How far out from its middle its side is, one way.
function outTo(piece, o, [x, y, z]) {
  const { w, h, d } = o,
    { deep, x: tipX, z: tipZ } = bottomOf(o)
  let from = 0,
    to = hypot(w, h, d) + deep + hypot(tipX, tipZ)
  const [a, b, c] = [x * w, y * h, z * d]
  for (let k = 0; k < 16; k++) {
    const t = (from + to) / 2
    if (piece.distance(a * t, h / 2 + b * t, c * t) < 0) from = t
    else to = t
  }
  return [a * from, h / 2 + b * from, c * from]
}

// ---- What a hollow is filled with
// How low and high a hollow goes, the way it is turned now. Its level is a share of that, so
// it stays the same when the hollow is moved, turned or made bigger.
function deepOf(o) {
  const at = new T.Vector3(),
    turn = turnOf(o),
    { from, deep, kept } = bottomOf(o),
    all = [-0.5, 0.5].flatMap((x) =>
      [(from - deep / kept) / o.h, 1].flatMap((y) =>
        [-0.5, 0.5].map((z) => at.set(x * o.w, y * o.h, z * o.d).applyMatrix4(turn).y + o.y),
      ),
    )
  return [min(...all), max(...all)]
}
export function levelFor(o, y) {
  const [low, high] = deepOf(o),
    [least, most] = pieceLimits.level
  return min(most, max(least, (y - low) / (high - low)))
}
export function heightOf(o, level) {
  const [low, high] = deepOf(o)
  return low + level * (high - low)
}
// The pool this makes, for the same solver as every other pool.
export function poolOf(o) {
  const middle = new T.Vector3(0, o.h / 2, 0).applyMatrix4(turnOf(o)).add(o)
  return {
    piece: o,
    kind: o.liquid,
    x: middle.x,
    y: heightOf(o, setting(o, 'level')),
    z: middle.z,
    bed: middle.y,
  }
}
// How far out from the middle of a hollow a spot is, where 1 is its rim.
export function outOf({ x, z, w, d, yaw = 0 }, px, pz) {
  const [cos, sin] = [Math.cos, Math.sin].map((f) => f((yaw * Math.PI) / 180))
  px -= x
  pz -= z
  return hypot((px * cos - pz * sin) / (w / 2), (px * sin + pz * cos) / (d / 2))
}

// ---- The ground that comes up with a raised piece
// Whether the ground rises to meet a piece that is lifted off it.
export const isRaised = (o) => !!o.raised && o.joined !== false && !o.hollow && o.shape !== 'island'
// How far its sides run out for every metre they go down, from nearly a wall to a long slope.
const runOf = (flare) => 0.25 * 12.8 ** flare
const flareOf = (run) => clamp(Math.log(max(run, 0.25) / 0.25) / Math.log(12.8))
// Its top is as wide as the piece, and tucked up inside a rock so that no gap shows.
export function risenGround(o, ground) {
  const high = isHeight(o.shape),
    [a, b] = [o.w * (high ? 0.46 : 0.42), o.d * (high ? 0.46 : 0.42)],
    small = min(a, b),
    [cos, sin] = [Math.cos, Math.sin].map((f) => f(((o.yaw ?? 0) * Math.PI) / 180)),
    at = (x, z) => {
      const y = ground(x, z)
      return Number.isFinite(y) ? y : o.y
    },
    top = o.y + (high ? -1 : min(o.h * 0.3, max(0, o.y - at(o.x, o.z)))),
    run = runOf(setting(o, 'flare')),
    round = small * 0.3,
    seed = pieceSeed(o),
    // How far down it is, some way out from the edge of the piece.
    down = (out, wide = run) => (sqrt(out * out + round * round) - round) / wide,
    // One way round from the middle, where 0 is along its width.
    way = (turn) => {
      const [x, z] = [Math.cos(turn), Math.sin(turn)],
        edge = 1 / hypot(x / a, z / b)
      return (out) => [
        o.x + (edge + out) * (x * cos + z * sin),
        o.z + (edge + out) * (z * cos - x * sin),
      ]
    },
    // Where it meets the ground that way.
    toe = (turn) => {
      const spot = way(turn)
      let out = 0
      while (out < 300 && top - down(out) > at(...spot(out))) out += 1 + out * 0.04
      return { out, at: spot(out) }
    }
  return {
    top,
    toe,
    // The slope that would bring the toe out to here.
    flareFor(turn, out) {
      const drop = top - at(...way(turn)(out))
      return drop < 0.5 ? null : flareOf((sqrt(out * out + round * round) - round) / drop)
    },
    y(x, z) {
      x -= o.x
      z -= o.z
      const lx = x * cos - z * sin,
        lz = x * sin + z * cos,
        r = hypot(lx / a, lz / b)
      if (r <= 1) return top
      const out = (1 - 1 / r) * hypot(lx, lz)
      // Spurs run out further than the hollows between them.
      return top - down(out, run * (1 + 0.3 * rolling(lx / small + seed, lz / small + seed * 3)))
    },
  }
}
function compileRise(o, ground) {
  const risen = risenGround(o, ground),
    toes = Array.from({ length: 16 }, (_, i) => risen.toe((i / 16) * Math.PI * 2)),
    out = max(...toes.map((t) => t.out)) * 1.45,
    least = min(...toes.map((t) => ground(...t.at)).filter(Number.isFinite), o.y),
    spread = max(setting(o, 'spread'), 5),
    far = hypot(o.w, o.d) / 2 + out + spread + 6
  return {
    o,
    box: new T.Box3(
      new T.Vector3(o.x - far, least - spread - 6, o.z - far),
      new T.Vector3(o.x + far, risen.top + 12, o.z + far),
    ),
    soft: min(setting(o, 'soft'), 8),
    spread,
    // Long slopes are smoother than steep ones.
    rugged: setting(o, 'bumps') * (1 - 0.55 * setting(o, 'flare')),
    cliffs: isHeight(o.shape) ? setting(o, 'cliffs') : 0.25,
    joined: true,
    hollow: false,
    group: o.group ?? '',
    height: true,
    island: false,
    hanging: false,
    // It goes down this far, much further than the piece itself.
    least,
    up: risen.y,
  }
}

// ---- One piece, ready to measure from
function compile(o) {
  const { shape, w, h, d } = o,
    [a, b] = [w / 2, d / 2],
    small = min(w, h, d),
    sharp = setting(o, 'sharp'),
    soft = setting(o, 'soft'),
    rugged = setting(o, 'bumps'),
    cliffs = setting(o, 'cliffs'),
    seed = pieceSeed(o),
    hollow = isHollow(shape) || (!!o.hollow && !isHeight(shape)),
    joined = o.joined !== false,
    spread = joined && !hollow ? setting(o, 'spread') : 0,
    turn = turnOf(o),
    m = turn.clone().transpose().elements,
    pulls = pullsOf(o),
    foot = bottomOf(o),
    box = new T.Box3(),
    at = new T.Vector3(),
    piece = { o, box, soft, spread, rugged, cliffs, joined, hollow, group: o.group ?? '' }
  const room = (x0, y0, z0, x1, y1, z1) => {
    for (const x of [x0, x1])
      for (const y of [y0, y1])
        for (const z of [z0, z1]) box.expandByPoint(at.set(x, y, z).applyMatrix4(turn).add(o))
  }
  const roomFor = (pull) => {
    for (const [[x, y, z], r] of pull?.box ?? []) room(x - r, y, z - r, x + r, y, z + r)
  }
  // The room each of its points changes, so that dragging one only draws the land near it.
  piece.plain = JSON.stringify({ ...o, points: 0, name: 0, grain: 0 })
  const reach = (...all) => {
    piece.reaches = all.flatMap((pull, side) =>
      (pull?.box ?? []).map(([p, r, push]) => {
        const way = new T.Vector3(...p).applyMatrix4(turn).add(o),
          room = new T.Box3().setFromCenterAndSize(way, new T.Vector3().setScalar(r * 2))
        return { text: JSON.stringify([side, p, r, push]), box: room.expandByScalar(10) }
      }),
    )
  }
  if (isHeight(shape)) {
    const island = shape === 'island',
      hanging = hangs(o),
      margin = joined ? 12 + 1.4 * spread : 8,
      form = createHeight({ shape, w, h: island ? h - 3 : h, d, seed, sharp, rugged, margin }),
      // An island has a top and an underside, and each can be pulled about.
      // So has anything else that is kept off the ground.
      apart = !island && !hanging && !joined,
      top = createPull(
        pulls.filter((p) => !isUnder(o, p.at[1])),
        true,
      ),
      low =
        (island || apart) &&
        createPull(
          pulls.filter((p) => isUnder(o, p.at[1])),
          true,
        ),
      bottom =
        island && o.flat == null
          ? form
          : (island || apart) &&
            createHeight({
              shape,
              w,
              h: island ? h - 3 : foot.deep,
              d,
              seed,
              sharp,
              rugged,
              margin,
              flat: foot.flat,
            })
    const read = (x, z, pull, form) => {
      x -= o.x
      z -= o.z
      const lx = m[0] * x + m[8] * z,
        lz = m[2] * x + m[10] * z
      if (!pull) return form(lx, lz)
      const { x: px, y, z: pz } = pull.at(lx, 0, lz)
      return form(lx - px, lz - pz) + y
    }
    piece.height = true
    piece.island = island
    piece.hanging = hanging
    if (island) {
      const bank = min(1, h * 0.1)
      piece.up = (x, z) => {
        const t = read(x, z, top, form) / h
        // Nearly flat, and rounded off at the rim.
        if (t <= 0) return o.y + h - 2.2 * bank + max(-1e4, t * h * 1.5)
        const rim = max(0, 1 - t / 0.05)
        return (
          o.y +
          h -
          2.2 * bank * rim * rim +
          bank * 1.3 * lumps(x / 19 + seed, 0.5, z / 19) * (1 - rim) +
          (top ? top.y : 0)
        )
      }
      piece.down = (x, z) => {
        const t = read(x, z, low, bottom)
        return t <= 0 ? o.y + h - 2.2 * bank - t : o.y + h - 2.2 * bank - 2.5 * min(1, t / 1.5) - t
      }
    } else if (hanging) {
      piece.up = () => o.y
      piece.down = (x, z) => o.y - read(x, z, top, form)
    } else piece.up = (x, z) => o.y + read(x, z, top, form)
    piece.apart = apart
    piece.lowRugged = o.lowBumps ?? rugged
    piece.lowCliffs = o.lowBumps == null ? cliffs : o.lowBumps * 0.5
    if (apart) {
      // A blunt rim with some rock in it. A knife edge would be drawn as teeth.
      const lip = min(2.5, foot.deep * 0.3),
        edge = lip * 0.4
      piece.hang = (x, z) => {
        const t = read(x, z, low, bottom)
        if (t <= 0) return o.y - edge - t
        return o.y - edge - (lip - edge) * min(1, t / 0.6) - t * (1 - lip / foot.deep)
      }
    }
    // Its outline bends in and out by about this much.
    room(-a * 1.32, apart ? -foot.deep : 0, -b * 1.32, a * 1.32, h * 1.12 + 3, b * 1.32)
    roomFor(top)
    roomFor(low)
    box.expandByScalar(margin + 0.5)
    reach(top, low)
    // These change the land at every level.
    for (const { box: near } of piece.reaches) {
      near.min.y = box.min.y
      near.max.y = box.max.y
    }
    return piece
  }

  // ---- Rocks and hollows
  const pull = createPull(pulls),
    sure = pull ? 0.6 : 1,
    most = clamp(small * 0.1, 0.25, hollow ? 1.8 : 3),
    amp = rugged * most,
    lowAmp = (o.lowBumps ?? rugged) * most,
    size = clamp(small * 0.45, 3, 15),
    corner = (shape === 'passage' ? 0.46 : (1 - sharp) * 0.48) * small,
    basin = shape === 'pool',
    // A basin is widest at its rim, and as open above that as it is deep.
    c = basin ? h : h / 2,
    round = shape === 'ball' || shape === 'cave' || basin,
    // A cave has a floor to walk on. Pointed ones come to an end just as deep.
    { deep, flat, x: tipX, z: tipZ } = foot,
    level = c - deep,
    own = foot.own,
    down = deep / (hollow ? lerp(1, foot.kept, min(1, flat * 2)) : 1),
    // Pointed, round or square, going down.
    power = flat < 0.5 ? lerp(1.15, 2, flat * 2) : 2 * 4 ** (flat * 2 - 1),
    // Slanting sides are nearer than they look from the side.
    slant = 1 / hypot(1, hypot(tipX, tipZ) / down, round ? 0 : (abs(flat - 0.5) * 1.4 * a) / down),
    // Flat faces, as if bits had broken off.
    faces =
      round && !hollow
        ? Array.from({ length: 9 }, (_, i) => {
            const y = 1 - ((i + 0.5) / 9) * 1.7,
              r = sqrt(max(0, 1 - y * y)),
              t = (i * 0.381966 + chance(seed, i, 3) * 0.3) * Math.PI * 2
            return [
              Math.cos(t) * r,
              y,
              Math.sin(t) * r,
              0.98 - sharp * (0.16 + 0.3 * chance(seed, i, 4)),
            ]
          })
        : []
  // Its lower half, once that has been changed.
  function lower(x, y, z) {
    const s = (c - y) / down,
      t = min(s, 1.2)
    x -= tipX * t
    z -= tipZ * t
    if (round) {
      const r = hypot(x / a, z / b),
        near = (r ** power + s ** power) ** (1 / power),
        steep =
          near < 1e-6
            ? 0
            : hypot(
                r < 1e-6 ? 0 : ((r / near) ** (power - 1) * hypot(x / (a * a), z / (b * b))) / r,
                (s / near) ** (power - 1) / down,
              )
      let far =
        steep < 1e-6 ? -min(a, b, down) : careful((near - 1) / steep, (near - 1) * min(a, b, down))
      // Its top can be nearer than its sides.
      far = max(far, y - c - c * max(0, 1 - r))
      if (hollow) return over(far, level - y, 1.5) * slant
      // Its broken faces go on, but leave a flat bottom flat.
      for (const [fx, fy, fz, off] of faces)
        far = over(
          far,
          ((fx * x) / a + (fy * (y - c)) / down + (fz * z) / b - off - max(0, flat - 0.5) * 0.8) *
            min(a, b, down),
          small * 0.05,
        )
      return far * slant
    }
    if (shape === 'passage') x += w * 0.3 * lumps(z / (w * 2.2) + seed, 0.5, 0.5)
    const wide = 1 + (flat - 0.5) * 1.4 * min(s, 1),
      qx = abs(x) - a * wide + corner,
      qz = abs(z) - b * (shape === 'passage' ? 1 : wide) + corner,
      qy = c - y - down + corner,
      side = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(0, max(qx, qy, qz)) - corner,
      far = max(side, y - 2 * c)
    return (hollow ? over(far, level - y, 1) : far) * slant
  }
  function plain(x, y, z) {
    if (own && y < c) return lower(x, y, z)
    if (round) {
      const v = y - c,
        near = hypot(x / a, v / c, z / b),
        steep = hypot(x / (a * a), v / (c * c), z / (b * b))
      let far =
        steep < 1e-6
          ? -min(a, b, c)
          : careful((near * (near - 1)) / steep, (near - 1) * min(a, b, c))
      if (hollow) return over(far, level - y, 1.5)
      for (const [fx, fy, fz, off] of faces)
        far = over(
          far,
          ((fx * x) / a + (fy * v) / c + (fz * z) / b - off) * min(a, b, c),
          small * 0.05,
        )
      return far
    }
    if (shape === 'passage') {
      // Bends a little on its way.
      x += w * 0.3 * lumps(z / (w * 2.2) + seed, 0.5, 0.5)
    }
    const qx = abs(x) - a + corner,
      qz = abs(z) - b + corner,
      qy = abs(y - c) - c + corner,
      far = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(0, max(qx, qy, qz)) - corner
    return shape === 'passage' ? over(far, level - y, 1) : far
  }
  piece.amp = amp
  piece.size = size
  piece.floor = level
  // How rough its floor may be.
  piece.tread = max(0.12, o.lowBumps ?? 0)
  // How far a point is from it, and whether its floor is near.
  piece.distance = (x, y, z) => {
    x -= o.x
    y -= o.y
    z -= o.z
    let lx = m[0] * x + m[4] * y + m[8] * z,
      ly = m[1] * x + m[5] * y + m[9] * z,
      lz = m[2] * x + m[6] * y + m[10] * z
    if (pull) {
      const { x: px, y: py, z: pz } = pull.at(lx, ly, lz)
      lx -= px
      ly -= py
      lz -= pz
    }
    piece.low = ly - piece.floor
    if (lowAmp !== amp) piece.amp = lerp(amp, lowAmp, ease(clamp((c - ly) / (deep * 0.3))))
    return plain(lx, ly, lz) * sure
  }
  if (own) {
    const wide = max(1, 1 + (flat - 0.5) * 1.4)
    room(
      -a * wide - abs(tipX) * 1.2,
      min(0, c - down),
      -b * wide - abs(tipZ) * 1.2,
      a * wide + abs(tipX) * 1.2,
      c * 2,
      b * wide + abs(tipZ) * 1.2,
    )
  } else room(-a, 0, -b, a, c * 2, b)
  if (pull) for (const [[x, y, z], r] of pull.box) room(x - r, y - r, z - r, x + r, y + r, z + r)
  box.expandByScalar(
    // A round one measures itself a little near, so its blending reaches further than it says.
    max(spread, soft) * (round ? 1.4 : 1) +
      max(amp, lowAmp) * 1.7 +
      (shape === 'passage' ? w * 0.3 : 0) +
      0.5,
  )
  reach(pull)
  return piece
}

// ---- All of them together
// `coarse` works the slopes out further apart, for a quick look. `ground` is how high the land
// is without them.
export function createLandPieces(coarse = false, ground = () => 0) {
  let list = [],
    known = new Map(),
    cells = new Map(),
    groups = new Map()
  const CELL = 32
  // Take the pieces as they are now. Gives the box round every change since the last time.
  function set(objects, before = known) {
    known = before
    const froms = settle(objects)
    const now = new Map(),
      changed = new T.Box3()
    const take = (id, o, text, make) => {
      const old = known.get(id)
      if (old?.text === text) {
        old.piece.o = o
        now.set(id, old)
        return
      }
      const piece = make({ ...o })
      piece.o = o
      now.set(id, { text, piece })
      changed.union((old && pulledOnly(old.piece, piece)) || joinBox(piece.box, old?.piece.box))
    }
    for (const o of objects) {
      const text = JSON.stringify(o, (key, value) =>
        // How full it is changes nothing about the land.
        ['name', 'grain', 'level'].includes(key) ? undefined : value,
      )
      take(o.id, o, text, compile)
      if (!isRaised(o)) continue
      // Its ground is a piece as well, which also changes with what it stands on.
      const rise = compileRise({ ...o }, ground),
        { min: from, max: to } = rise.box
      take(o.id + '/rise', o, text + [...from, ...to].map(Math.round), () => rise)
    }
    for (const [id, { piece }] of known) if (!now.has(id)) changed.union(piece.box)
    known = now
    list = [...now.values()].map(({ piece }) => piece)
    for (const piece of afloat(list)) changed.union(piece.box)
    groups = new Map()
    for (const piece of list) {
      const { group } = piece
      if (!groups.has(group))
        groups.set(group, { name: group, from: froms.get(group), stands: new Map() })
      const { stands } = groups.get(group)
      if (!stands.has(piece.floats)) stands.set(piece.floats, [])
      if (piece.height) stands.get(piece.floats).push(piece)
    }
    cells = new Map()
    for (const piece of list) {
      const { min: from, max: to } = piece.box
      for (let j = floor(from.z / CELL); j <= floor(to.z / CELL); j++)
        for (let i = floor(from.x / CELL); i <= floor(to.x / CELL); i++) {
          const key = j * 4096 + i
          if (!cells.has(key)) cells.set(key, { all: [], sets: new Map() })
          cells.get(key).all.push(piece)
        }
    }
    if (changed.isEmpty()) return null
    resurvey(changed)
    return changed
  }
  // An island takes with it whatever stands on it in its group, however high that is stacked.
  // The rest of the group stays on the ground, even right under it, and an island higher up
  // that doesn't touch is apart too. Each lot gets a number, and the ground's is nothing.
  // Gives what changed sides.
  function afloat(list) {
    const lot = new Map(),
      touch = (p, q) =>
        p.group === q.group &&
        hypot(p.o.x - q.o.x, p.o.z - q.o.z) < (max(p.o.w, p.o.d) + max(q.o.w, q.o.d)) / 2 + 2 &&
        p.o.y < q.o.y + q.o.h + 2 &&
        q.o.y < p.o.y + p.o.h + 2
    // Something kept apart from the ground also hangs free, unless it leans on land that isn't.
    const free = new Set(
      list.filter(
        (p) =>
          p.island ||
          p.hanging ||
          (p.apart && !list.some((q) => q.height && q.joined && !q.hanging && touch(p, q))),
      ),
    )
    for (const first of list) {
      if (lot.has(first) || !free.has(first)) continue
      const all = [first]
      lot.set(first, all)
      for (const seed of all)
        for (const p of list)
          if (
            !lot.has(p) &&
            !p.hollow &&
            (free.has(p) || (!seed.apart && p.o.y >= seed.o.y)) &&
            touch(p, seed)
          ) {
            lot.set(p, all)
            all.push(p)
          }
    }
    const all = [...new Set(lot.values())],
      // The same islands keep the same number while something else is moved.
      names = all.map((some) => some.map((p) => p.o.id).sort()[0])
    return list.filter((p) => {
      const was = p.floats ?? '',
        now = lot.has(p) ? names[all.indexOf(lot.get(p))] : ''
      // One that stands on an island has the island for a bottom.
      if (p.apart)
        p.down =
          now && !lot.get(p).some((q) => q.island && p.o.y >= q.o.y && touch(p, q))
            ? p.hang
            : undefined
      p.floats = now
      return now !== was
    })
  }
  const joinBox = (a, b) => (b ? a.clone().union(b) : a)
  // When only points moved, the land away from them is as it was.
  function pulledOnly(old, piece) {
    if (!piece.reaches || !old.reaches || old.plain !== piece.plain) return null
    const box = new T.Box3(),
      others = new Map(old.reaches.map((r) => [r.text, r.box]))
    for (const { text, box: room } of piece.reaches) if (!others.delete(text)) box.union(room)
    for (const room of others.values()) box.union(room)
    return box
  }
  // Where each group's weathering is measured from. It goes with a group that is moved as a
  // whole, and stays where it was when one of its pieces moves, so that changing one part of
  // a mountain leaves the ridges on the rest alone. The first piece remembers it.
  let settled = new Map()
  function settle(objects) {
    const sets = new Map(),
      froms = new Map()
    for (const o of objects) {
      const name = o.group ?? ''
      if (!sets.has(name)) sets.set(name, [])
      sets.get(name).push(o)
    }
    for (const [name, all] of sets) {
      const [first] = all,
        old = settled.get(name),
        moves = all.flatMap((o) => {
          const was = old?.at.get(o.id)
          return was ? [[o.x - was[0], o.z - was[1], o.y - was[2]]] : []
        }),
        [move] = moves,
        same = !!move && moves.every((m) => m.every((n, i) => abs(n - move[i]) < 1e-6)),
        own = [first.x, first.z, first.y],
        from =
          old && move
            ? old.from.map((n, i) => n + (same ? move[i] : 0))
            : own.map((n, i) => n + (first.grain?.[i] ?? 0)),
        grain = from.map((n, i) => Math.round((n - own[i]) * 1000) / 1000)
      if (grain.some((n) => abs(n) > 1e-3)) first.grain = grain
      else delete first.grain
      froms.set(name, from)
      settled.set(name, { from, at: new Map(all.map((o) => [o.id, [o.x, o.z, o.y]])) })
    }
    for (const name of settled.keys()) if (!sets.has(name)) settled.delete(name)
    return froms
  }
  // The pieces that can change the land at one spot, sorted for measuring.
  function near(x, z) {
    const cell = cells.get(floor(z / CELL) * 4096 + floor(x / CELL))
    if (!cell) return null
    // Numbers are quicker to compare than text, and hold up to 30 pieces.
    let bits = 0,
      key = ''
    const few = cell.all.length <= 30
    for (let i = 0; i < cell.all.length; i++) {
      const { min: from, max: to } = cell.all[i].box
      if (x > from.x && x < to.x && z > from.z && z < to.z) {
        if (few) bits |= 1 << i
        else key += i + ','
      }
    }
    if (!bits && !key) return null
    let found = cell.sets.get(bits || key)
    if (found) return found
    if (few) key = cell.all.map((_, i) => (bits & (1 << i) ? i + ',' : '')).join('')
    const here = key
        .split(',')
        .slice(0, -1)
        .map((i) => cell.all[i]),
      kinds = new Map(here.map((p) => [p.group + '/' + p.floats, p])),
      sets = [...kinds.values()].map(({ group, floats }) => {
        const all = here.filter((p) => p.group === group),
          mine = all.filter((p) => p.floats === floats)
        return {
          ...groups.get(group),
          floats,
          heights: mine.filter((p) => p.height),
          rocks: mine.filter((p) => !p.height && !p.hollow),
          // Hollows cut through everything, or only their own group.
          open: mine.filter((p) => p.hollow && p.joined),
          own: all.filter((p) => p.hollow && !p.joined),
        }
      })
    found = { here, sets, plain: here.every((p) => p.height) }
    cell.sets.set(bits || key, found)
    return found
  }

  // ---- Heights at one spot
  const up = {
    y: 0,
    down: 0,
    spread: 0,
    rugged: 0,
    cliffs: 0,
    lowRugged: 0,
    lowCliffs: 0,
    piece: null,
    joined: false,
    floor: 0,
  }
  function raise({ heights, floats }, x, z) {
    let first = true,
      soft = 0,
      low = 0
    up.floor = -Infinity
    up.down = Infinity
    for (const p of heights) {
      const y = p.up(x, z)
      if (p.down) {
        const d = p.down(x, z)
        up.down = up.down === Infinity ? d : under(d, up.down, 4)
        const base = p.apart ? p.o.y : y
        up.floor = up.floor === -Infinity ? base : over(base, up.floor, 4)
      }
      if (first) {
        first = false
        up.y = y
        soft = p.soft
        low = p.o.y
        up.spread = p.spread
        up.rugged = p.rugged
        up.cliffs = p.cliffs
        up.lowRugged = p.lowRugged ?? p.rugged
        up.lowCliffs = p.lowCliffs ?? p.cliffs
        up.piece = p
        continue
      }
      up.y = over(y, up.y, (soft + p.soft) / 2)
      const t = share
      soft += (p.soft - soft) * t
      low += (p.o.y - low) * t
      up.spread += (p.spread - up.spread) * t
      up.rugged += (p.rugged - up.rugged) * t
      up.cliffs += (p.cliffs - up.cliffs) * t
      up.lowRugged += ((p.lowRugged ?? p.rugged) - up.lowRugged) * t
      up.lowCliffs += ((p.lowCliffs ?? p.cliffs) - up.lowCliffs) * t
      if (t > 0.5) up.piece = p
    }
    up.joined = !floats && up.piece.joined
    if (up.joined) up.down = -Infinity
    else if (!floats) up.down = up.floor = low
    return up.y
  }
  // Which way each group slopes, near by and over a longer way, and how far it goes up and
  // down round a spot. That takes the height at nine places, so it is worked out on a grid and
  // read between its points. Each block of the grid is kept until a piece in it changes.
  const STEP = coarse ? 4.8 : 2.4,
    BLOCK = 16,
    FAR = coarse ? 2 : 4,
    SPAN = BLOCK + 1 + FAR * 2,
    PARTS = 12
  const slopes = new Map()
  const seen = new Float64Array(SPAN * SPAN),
    lows = new Float64Array(SPAN * SPAN)
  function survey(name, floats, bi, bj) {
    const mine = groups.get(name).stands.get(floats),
      [x0, z0] = [bi * BLOCK * STEP, bj * BLOCK * STEP],
      [x1, z1] = [x0 + (BLOCK + FAR) * STEP, z0 + (BLOCK + FAR) * STEP],
      close = mine.filter(
        ({ box: { min: a, max: b } }) =>
          b.x > x0 - FAR * STEP && a.x < x1 && b.z > z0 - FAR * STEP && a.z < z1,
      ),
      // Beyond a piece it drops away without end. This is as far as matters.
      least = min(...close.map((p) => p.least ?? p.o.y)) - 30,
      most = max(...close.map((p) => p.box.max.y)) + 30,
      block = new Float32Array((BLOCK + 1) ** 2 * PARTS),
      set = { heights: close, floats }
    for (let j = 0; j < SPAN; j++)
      for (let i = 0; i < SPAN; i++) {
        const n = j * SPAN + i
        seen[n] = max(least, raise(set, x0 + (i - FAR) * STEP, z0 + (j - FAR) * STEP))
        lows[n] = min(most, up.down)
      }
    for (let j = 0; j <= BLOCK; j++)
      for (let i = 0; i <= BLOCK; i++) {
        const n = (j + FAR) * SPAN + i + FAR,
          to = (j * (BLOCK + 1) + i) * PARTS
        for (let side = 0; side < (floats ? 2 : 1); side++) {
          const from = side ? lows : seen,
            sign = side ? -1 : 1,
            [e, w, s, t] = [n + FAR, n - FAR, n + FAR * SPAN, n - FAR * SPAN].map((k) => from[k]),
            at = to + side * 6
          block[at] = (sign * (from[n + 1] - from[n - 1])) / (2 * STEP)
          block[at + 1] = (sign * (from[n + SPAN] - from[n - SPAN])) / (2 * STEP)
          block[at + 2] = (sign * (e - w)) / (2 * FAR * STEP)
          block[at + 3] = (sign * (s - t)) / (2 * FAR * STEP)
          block[at + 4] = max(e, w, s, t)
          block[at + 5] = min(e, w, s, t)
        }
      }
    return block
  }
  const lie = new Float64Array(PARTS)
  let last = {}
  function slope({ name, floats }, x, z) {
    const gx = x / STEP,
      gz = z / STEP,
      i = floor(gx),
      j = floor(gz),
      bi = floor(i / BLOCK),
      bj = floor(j / BLOCK),
      n = bj * 4096 + bi
    // Columns are asked about row by row, so it is nearly always the same block again.
    if (last.n !== n || last.floats !== floats || last.name !== name) {
      const key = name + '/' + floats + '/' + n
      let found = slopes.get(key)
      if (!found) slopes.set(key, (found = survey(name, floats, bi, bj)))
      last = { n, name, floats, block: found }
    }
    const { block } = last
    const u = gx - i,
      v = gz - j,
      a = ((j - bj * BLOCK) * (BLOCK + 1) + i - bi * BLOCK) * PARTS,
      c = a + (BLOCK + 1) * PARTS,
      [p, q, r, s] = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v]
    for (let n = 0; n < (floats ? 12 : 6); n++)
      lie[n] =
        block[a + n] * p + block[a + PARTS + n] * q + block[c + n] * r + block[c + PARTS + n] * s
  }
  // Forget the slopes that a change inside a box could reach.
  function resurvey({ min: from, max: to }) {
    last = {}
    const wide = BLOCK * STEP,
      over = (FAR + 1) * STEP
    for (const key of slopes.keys()) {
      const n = +key.slice(key.lastIndexOf('/') + 1),
        bj = Math.round(n / 4096),
        bi = n - bj * 4096
      if (
        bi * wide < to.x + over &&
        (bi + 1) * wide > from.x - over &&
        bj * wide < to.z + over &&
        (bj + 1) * wide > from.z - over
      )
        slopes.delete(key)
    }
  }
  const near2 = [0, 0],
    wide2 = [0, 0]
  function lieOf(n) {
    near2[0] = lie[n]
    near2[1] = lie[n + 1]
    wide2[0] = lie[n + 2]
    wide2[1] = lie[n + 3]
  }
  const partOf = (set) => ({
    set,
    hi: -Infinity,
    lo: -Infinity,
    slant: 1,
    under: 1,
    piece: null,
    base: null,
    joined: false,
    // How much of its own colours show, out of what lies around it.
    fade: 1,
  })
  function stand(set, x, z, top) {
    const { heights, from, floats } = set,
      // What a group comes to where it has no heights. Every such place shares it.
      nothing = (set.nothing ??= partOf(set))
    if (!heights.length || (floats && !heights.some((p) => p.down))) return nothing
    const y = raise(set, x, z)
    if (y < -5000 || y < up.down) return nothing
    const { down, spread, rugged, cliffs, lowRugged, lowCliffs, piece, joined, floor: level } = up
    // Too far down for its foot to show.
    if (joined && y < top - spread * 2 - 12) return nothing
    const part = partOf(set)
    slope(set, x, z)
    lieOf(0)
    const base = joined ? top : level,
      [px, pz] = [x - from[0], z - from[1]]
    let hi =
      y +
      weather(
        px,
        pz,
        y - from[2],
        near2,
        wide2,
        max(0, lie[4] - y),
        max(0, y - lie[5]),
        y - base,
        rugged,
        cliffs,
      )
    part.slant = 1 / hypot(1, worn.steep)
    if (joined) {
      // Eased in from below, so the foot runs out into the ground instead of standing on a rim.
      hi =
        over(hi - spread * 0.1, top, spread) +
        spread * 0.1 * ease(clamp((hi - top) / (spread * 1.8 + 1)))
      part.fade = ease(clamp((share - 0.5) / 0.15))
      // The ground itself is measured straight up and down, so ease into that.
      const t = clamp((hi - top) / 2)
      if (t <= 0) return part
      part.slant = lerp(1, part.slant, t)
      part.piece = share > 0.5 ? piece : null
      // It still belongs to the piece where the ground's own look takes over.
      part.base = piece
      part.joined = true
    } else part.piece = piece
    part.hi = hi
    if (!floats) part.lo = joined ? -Infinity : down
    else {
      lieOf(6)
      const by = weather(
        px + 57,
        pz + 31,
        down,
        near2,
        wide2,
        max(0, down - lie[11]),
        max(0, lie[10] - down),
        y - down,
        lowRugged,
        lowCliffs,
      )
      // Never through a thin rim.
      part.lo = min(down - min(0, by), hi - (hi - down) * 0.6)
      part.under = 1 / hypot(1, worn.steep)
      if (part.lo > hi) part.hi = -Infinity
    }
    return part
  }

  // Two that are apart can still both run out into the same ground. Round off the crease
  // between their feet there, and leave what stands above it alone.
  function meet(parts, top) {
    let a = null,
      b = null
    for (const part of parts) {
      if (!part.joined) continue
      if (!a || part.hi > a.hi) [a, b] = [part, a]
      else if (!b || part.hi > b.hi) b = part
    }
    if (!b) return
    const [high, low] = [a.hi - top, b.hi - top]
    a.hi = top + over(high, low, min(3, low * 2) * clamp((7 - high) / 3))
  }
  // Everything about one column that is the same at every level. `top` is the ground there.
  function column(found, x, z, top) {
    const parts = found.sets.map((set) => stand(set, x, z, top))
    meet(parts, top)
    let low = Infinity,
      high = -Infinity
    for (const { hi, lo } of parts) {
      if (hi === -Infinity) continue
      low = min(low, lo === -Infinity ? top : lo)
      high = max(high, hi)
    }
    for (const { height, box } of found.here) {
      if (height) continue
      low = min(low, box.min.y)
      high = max(high, box.max.y)
    }
    return { x, z, top, parts, plain: found.plain, range: high < low ? null : [low - 3, high + 3] }
  }
  // Several rocks or hollows as one, then weathered as one.
  let owner = null
  function solids(all, from, x, y, z) {
    let far = Infinity,
      soft = 0,
      amp = 0,
      size = 1,
      low = 0
    owner = null
    for (const p of all) {
      const d = p.distance(x, y, z)
      if (!owner) {
        far = d
        ;({ soft, amp, size, low } = p)
        owner = p
        continue
      }
      far = under(d, far, (soft + p.soft) / 2)
      const t = share
      soft += (p.soft - soft) * t
      amp += (p.amp - amp) * t
      size += (p.size - size) * t
      low += (p.low - low) * t
      if (t > 0.5) owner = p
    }
    if (amp && abs(far) < amp + 4) {
      const [px, py, pz] = [(x - from[0]) / size, (y - from[2]) / size, (z - from[1]) / size],
        big = lumps(px, py * 0.8, pz),
        // Layers of harder rock stand out along the walls.
        layer = lumps(px * 0.4, (y - from[2]) / 1.9, pz * 0.4)
      let by = 0.75 * big + 0.4 * lumps(px * 2.7 + 5, py * 2.7, pz * 2.7) + 0.4 * layer
      // Floors stay easy to walk on.
      if (owner.hollow) by *= clamp((low - 0.3) / 2.5, owner.tread, 1)
      far += amp * by
    }
    solids.soft = soft
    return far
  }
  // How far a point is from the finished land. `land` is how far it is above the land with no
  // pieces on it. `made` says which piece it belongs to and how deep in the land a hollow is.
  const made = { piece: null, deep: 0 }
  function measure({ x, z, top, parts, plain }, y, land) {
    let v = land,
      piece = null
    // Nothing here but heights, as in most places.
    if (plain) {
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]
        if (part.hi === -Infinity) continue
        const far = max((y - part.hi) * part.slant, (part.lo - y) * part.under)
        if (far < v) {
          v = far
          piece = part.piece
        }
      }
      made.deep = 0
      made.piece = piece
      return v
    }
    for (const part of parts) {
      const { set } = part
      let far =
          part.hi === -Infinity
            ? Infinity
            : max((y - part.hi) * part.slant, (part.lo - y) * part.under),
        own = part.piece
      if (set.rocks.length) {
        let d = solids(set.rocks, set.from, x, y, z)
        const { spread, joined } = owner
        if (far === Infinity) {
          far = d
          own = owner
        } else {
          // It runs out into the ground first, and then into the land standing there. Land that
          // has only just come out of the ground hardly blends, or the rock would pull up a wall
          // of it along the line where it starts.
          if (joined && part.joined) d = under(d, land, spread)
          far = under(d, far, part.joined ? min(solids.soft, part.hi - top) : solids.soft)
          if (share > 0.5) own = owner
        }
        if (joined && !part.joined) {
          far = under(far, land, spread)
          if (share < 0.5) own = null
        }
      }
      if (far === Infinity) continue
      if (set.own.length) {
        far = over(far, -solids(set.own, set.from, x, y, z), solids.soft)
        if (share < 0.5) own = owner
      }
      if (far < v) {
        v = far
        piece = own
      }
    }
    made.deep = 0
    for (const { set } of parts) {
      if (!set.open.length) continue
      const before = v
      v = over(v, -solids(set.open, set.from, x, y, z), solids.soft)
      if (v - before > 0.05) made.deep = max(made.deep, -before)
      if (share < 0.5) piece = owner
    }
    made.piece = piece
    return v
  }
  return {
    set,
    near,
    column,
    measure,
    made,
    // `any` counts hollows that only show bare stone.
    owner(col, y, land, any) {
      measure(col, y, land)
      const o =
        made.piece?.o ?? (any && col.parts.find((p) => p.base && abs(y - p.hi) < 1.5)?.base.o)
      // Bare earth shows in a hollow that has no surface of its own.
      const bare = o?.surface === 'ground' && (o.lowSurface ?? 'auto') === 'auto'
      return o && (any || !(made.piece.hollow && bare)) ? o : null
    },
    // How much a piece's own surface shows at a point, where it runs into the land around it.
    fade({ parts }, y, ground) {
      let own = 0,
        off = 1.5,
        rock = false
      for (const { set, joined, hi, lo, fade } of parts) {
        if (set.rocks.some((p) => p.joined)) rock = true
        else if (set.rocks.length || set.own.length) return 1
        if (hi === -Infinity) continue
        if (!joined && y < hi + 1.5 && y > lo - 1.5) return 1
        if (joined && abs(y - hi) < off) [own, off] = [fade, abs(y - hi)]
        else if (joined && y < hi) own = max(own, fade)
      }
      return rock ? max(own, ease(clamp((y - ground - 0.1) / 1.4))) : own
    },
    // How much of its rock is bare stone and not earth: all of a boulder, and more of a
    // mountain the higher it is. Below nothing it is the paler stone inside a hollow.
    stony({ parts }, y, ground, hollow) {
      if (hollow) return -1
      for (const { set } of parts) if (set.rocks.length) return clamp((y - ground - 0.4) / 2)
      const t = clamp((y - ground - 3) / 24)
      return t * t * (3 - 2 * t)
    },
    clear: () => set([]),
    // Whether a piece has a bottom of its own to shape, and not the ground it stands on.
    bottomed: ({ id }) => {
      const p = list.find((p) => p.o.id === id)
      return !!p && !p.hanging && (!p.height || !!p.down)
    },
    // The pieces as they were last taken, for another of these to go on from.
    get known() {
      return known
    },
    // Go on from where another of these left off.
    follow(other) {
      settled = new Map(other.settled)
    },
    get settled() {
      return settled
    },
    get list() {
      return list
    },
    get size() {
      return list.length
    },
  }
}
// ---- A model of one piece on its own, for pictures and for showing where it is
export function pieceModel(o) {
  const piece = compile({ ...o, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, joined: false }),
    [a, b] = [o.w / 2, o.d / 2],
    spots = [],
    faces = []
  if (piece.height) {
    const land = createLandPieces(),
      size = 56,
      rows = size + 1
    land.set([{ ...o, id: 'one', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, joined: false }])
    for (const side of piece.island ? ['hi', 'lo'] : ['hi']) {
      const first = spots.length / 3,
        there = []
      for (let j = 0; j <= size; j++)
        for (let i = 0; i <= size; i++) {
          const [x, z] = [((i / size) * 2 - 1) * a * 1.15, ((j / size) * 2 - 1) * b * 1.15],
            here = land.near(x, z),
            [part] = here ? land.column(here, x, z, 0).parts : [],
            is = !!part && part.hi > -Infinity
          there.push(is)
          spots.push(x, is ? part[side] : piece.island ? o.h - 2 : 0, z)
        }
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const n = j * rows + i
          if (!there[n] && !there[n + 1] && !there[n + rows] && !there[n + rows + 1]) continue
          const [p, q, r, s] = [n, n + rows, n + 1, n + rows + 1].map((k) => first + k)
          if (side === 'hi') faces.push(p, q, r, r, q, s)
          else faces.push(p, r, q, r, s, q)
        }
    }
  } else {
    // Out from the middle to its side, in every direction.
    const ball = new T.SphereGeometry(1, 40, 26),
      { position } = ball.attributes
    for (let n = 0; n < position.count; n++) {
      const way = new T.Vector3().fromBufferAttribute(position, n)
      const [x, y, z] = outTo(piece, o, [way.x / o.w, way.y / o.h, way.z / o.d])
      // A basin is shown up to its rim.
      spots.push(x, o.shape === 'pool' ? min(y, o.h) : y, z)
    }
    faces.push(...ball.index.array)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

// ---- In a world file
function readBottom(item, where, { one, amount, point, kinds }) {
  const [tipX, tipZ] = item.lean ? point(item.lean, where + ' "lean"', 2) : [0, 0],
    read = (key, limits) =>
      item[key] == null ? null : amount(item[key], where + ' "' + key + '"', 0, ...limits)
  return {
    deep: read('deep', bottomLimits.deep),
    flat: read('flat', bottomLimits.flat),
    lowBumps: read('bumps', bottomLimits.lowBumps),
    tipX,
    tipZ,
    lowSurface: one(item.surface, ['auto', ...kinds], where + ' "surface"', 'auto'),
  }
}
function writeBottom(o, num) {
  const item = {
    deep: o.deep == null ? undefined : num(o.deep),
    flat: o.flat == null ? undefined : num(o.flat),
    lean: o.tipX || o.tipZ ? [num(o.tipX), num(o.tipZ)] : undefined,
    bumps: o.lowBumps == null ? undefined : num(o.lowBumps),
    surface: (o.lowSurface ?? 'auto') === 'auto' ? undefined : o.lowSurface,
  }
  return Object.values(item).some((v) => v !== undefined) ? item : undefined
}
export function readPiece(item, where, { body, one, amount, point, colour, effectOf, groupOf }) {
  const shape = one(item.shape, Object.keys(pieceShapes), where + ' "shape"', 'mound'),
    { size, options } = pieceShapes[shape],
    hollow = item.hollow ?? options.hollow ?? false,
    liquid =
      hollow && item.liquid
        ? { water: 'Water', lava: 'Lava' }[one(item.liquid, ['water', 'lava'], where + ' "liquid"')]
        : null,
    kinds = Object.keys(surfaces),
    [leanX, leanZ] = item.lean ? point(item.lean, where + ' "lean"', 2) : [0, 0],
    o = {
      kind: 'Land',
      id: item.id,
      name: typeof item.name === 'string' ? item.name : pieceName({ shape, liquid }),
      group: groupOf(item, where),
      shape,
      ...body({ size, ...item }, where),
      leanX,
      leanZ,
      joined: item.joined ?? options.joined ?? true,
      hollow,
      liquid,
      raised: item.raised === true,
      solid: false,
      surface: one(item.surface, ['ground', ...kinds], where + ' "surface"', 'ground'),
      sides: one(item.sides, ['auto', ...kinds], where + ' "sides"', 'auto'),
      color: colour(item.color, where + ' "color"', '#ffffff'),
      sideColor: colour(item.sideColor, where + ' "sideColor"', null),
      effect: effectOf(item, where, false),
      seed: amount(item.seed, where + ' "seed"', 1, 0, 9999),
      ...readBottom(item.bottom ?? {}, where + ' "bottom"', { one, amount, point, kinds }),
    }
  for (const [key, range] of Object.entries(pieceLimits))
    o[key] = amount(
      item[key],
      where + ' "' + key + '"',
      options[key] ?? pieceDefaults[key] ?? 0.5,
      ...range,
    )
  if (item.points?.length)
    o.points = item.points
      .slice(0, mostPoints)
      .map((p, i) => point(p, where + ' "points" ' + (i + 1), 7).map((n) => clamp(n, -3, 3)))
  if (item.grain) o.grain = point(item.grain, where + ' "grain"', 3)
  return o
}
export function writePiece(o, { xyz, size, turn, num }) {
  const { options } = pieceShapes[o.shape],
    item = {
      id: o.id,
      shape: o.shape,
      name: o.name === pieceName(o) ? undefined : o.name,
      group: o.group,
      at: xyz(o),
      size: size(o),
      turn: turn(o),
      lean: o.leanX || o.leanZ ? [num(o.leanX), num(o.leanZ)] : undefined,
      hollow: o.hollow === (options.hollow ?? false) ? undefined : o.hollow,
      joined: o.joined === (options.joined ?? true) ? undefined : o.joined,
      raised: o.raised || undefined,
      liquid: o.liquid?.toLowerCase(),
      surface: o.surface === 'ground' ? undefined : o.surface,
      sides: o.sides === 'auto' ? undefined : o.sides,
      color: o.color === '#ffffff' ? undefined : o.color,
      sideColor: o.sideColor ?? undefined,
      effect: o.effect ?? undefined,
      seed: o.seed === 1 ? undefined : num(o.seed),
      points: o.points?.length ? o.points.map((p) => p.map(num)) : undefined,
      grain: o.grain?.map(num),
      bottom: writeBottom(o, num),
    }
  for (const key of Object.keys(pieceLimits))
    if (o[key] !== undefined && o[key] !== (options[key] ?? pieceDefaults[key] ?? 0.5))
      item[key] = num(o[key])
  return item
}
