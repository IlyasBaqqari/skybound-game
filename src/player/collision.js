import { mechanics } from '../core/mechanics.js'
import { inCurve } from '../core/curves.js'
import { undersideOf } from '../core/open-decks.js'
import {
  WALL,
  column,
  over,
  slopeOf,
  wallBeside,
  wallMet,
  underside,
} from '../core/angled-shapes.js'
import { lavaLevel } from '../worlds/shared/lava.js'
import { hardFall } from './flight-limits.js'
import { createOpenLand } from './open-land.js'
import * as T from 'three'

// Steady enough to charge a Super Jump or change gear on.
export const firmFloor = (floor) => !!floor && !['ramp', 'tree', 'pad', 'surf'].includes(floor.kind)
export const firmFooting = (player) => firmFloor(player.ground) && !player.sliding

export function createCollision({
  region,
  platforms,
  pos,
  water,
  surface,
  player,
  powerState,
  effects,
  seaFloor,
  fieldFloor,
}) {
  const { wet, waterAt } = water
  const { height, land, grid } = surface
  // How far across the leaning end of a slab can be.
  const LIP = 0.5

  // How much the ground rises per metre along x and z. The top of a piece knows its slope
  // exactly. Land is measured, without counting pieces that only stand beside it.
  function gradient(reach, x = pos.x, z = pos.z) {
    const piece = grid.pieceFloor && slopeAt(x, z, land(x, z))
    if (piece) {
      const slope = [...slopeOf(piece, x, z, 0.23)],
        steep = Math.hypot(...slope)
      if (steep < mechanics.slope.slideGrade) return slope
      // The end of a tilted slab leans back. That's a lip to step over, not a hill, as long as
      // it is narrow and there is gentle floor straight after it.
      const lipX = (slope[0] / steep) * LIP,
        lipZ = (slope[1] / steep) * LIP,
        floor = column(piece, x + lipX, z + lipZ)
      if (!floor || floor[1] > pos.y + STEP_HEIGHT || column(piece, x - lipX, z - lipZ))
        return slope
      const after = slopeOf(piece, x + lipX, z + lipZ)
      return Math.hypot(...after) < mechanics.slope.slideGrade ? [...after] : slope
    }
    return [
      (land(x + reach, z) - land(x - reach, z)) / (2 * reach),
      (land(x, z + reach) - land(x, z - reach)) / (2 * reach),
    ]
  }
  // Note the ground under the runner, and the piece it belongs to, if any.
  function readGround() {
    fieldFloor.y = land(pos.x, pos.z)
    fieldFloor.piece = grid.pieceFloor ? slopeAt(pos.x, pos.z, fieldFloor.y) : null
    if (fieldFloor.piece) fieldFloor.y = topAt(fieldFloor.piece, pos)
  }
  // Whether a piece's sloping top starts here, over a deck. The end of a tilted slab leans back
  // over the deck it meets, and is a wall, so it doesn't count.
  const steepest = Math.sqrt(1 - WALL ** 2) / WALL
  function slopeStarts(deck) {
    const { piece, y } = fieldFloor
    return !!piece && y > deck.y && Math.hypot(...slopeOf(piece, pos.x, pos.z, 0.23)) < steepest
  }
  // Somewhere to come back to after a crash. Open ground has to be gentle all
  // around, so neither a slope nor a narrow ledge on a cliff will do, even when
  // a Super Run could cross it.
  function canRespawnHere() {
    if (!firmFooting(player)) return false
    const { slides, settleGrade } = mechanics.slope
    if (!slides || player.ground !== fieldFloor) return true
    return [1, 0.3].every((reach) => Math.hypot(...gradient(reach)) < settleGrade)
  }

  // Each 16 m square knows the platforms within a metre of it, which the runner, camera and
  // dash preview all ask for many times a step. Index again after adding or moving any.
  // Preserve insertion order when several decks overlap the same cell.
  const cells = new Map(),
    emptyCell = []
  const cellIndex = (x, z) => Math.floor(x / 16) + 128 * Math.floor(z / 16)

  // Pieces with sloping tops, which count as ground.
  const slopes = new Map()

  function indexPlatforms() {
    cells.clear()
    slopes.clear()
    fill(
      slopes,
      platforms.filter((p) => p.sloped),
    )
    grid.pieceFloor = slopes.size ? pieceFloor : undefined
    fill(cells, platforms)
  }
  function fill(cells, list) {
    for (const p of list) {
      const w = p.w * 0.5 + 1,
        d = p.d * 0.5 + 1
      for (let x = Math.floor((p.x - w) / 16); x <= Math.floor((p.x + w) / 16); x++) {
        for (let z = Math.floor((p.z - d) / 16); z <= Math.floor((p.z + d) / 16); z++) {
          const key = x + 128 * z
          if (!cells.has(key)) cells.set(key, [])
          cells.get(key).push(p)
        }
      }
    }
  }

  function localPlatforms(point = pos) {
    return cells.get(cellIndex(point.x, point.z)) || emptyCell
  }
  // Everything within reach, however far that is. It goes through them all, so not every step.
  function platformsWithin(reach) {
    return platforms.filter((p) => {
      const w = p.radius ?? p.w / 2,
        d = p.radius ?? p.d / 2
      return Math.abs(p.x - pos.x) < w + reach && Math.abs(p.z - pos.z) < d + reach
    })
  }

  // The highest sloping top here that is over `y` and not overhead. Someone under a leaning
  // slab is not on it, so far-off spots are judged by where the runner is.
  function slopeAt(x, z, y, from) {
    const feet = from ?? pos.y,
      reach = from === undefined ? 0.5 + 1.5 * Math.hypot(x - pos.x, z - pos.z) : 0.5
    let found = null
    for (const p of slopes.get(cellIndex(x, z)) || emptyCell) {
      if (p.bottom > feet + reach || p.y <= y) continue
      const [low, high] = column(p, x, z) || nowhere
      if (high <= y || low > feet + reach) continue
      if (reach > 0.5 && (column(p, pos.x, pos.z) || nowhere)[0] > feet + 0.5) continue
      y = high
      found = p
    }
    return found
  }
  const nowhere = [-Infinity, -Infinity]
  function pieceFloor(x, z, y, from) {
    const p = slopeAt(x, z, y, from)
    return p ? column(p, x, z)[1] : y
  }
  // The top of a platform at a spot over it, and its underside if it has one.
  const topAt = (p, { x, z }) => (p.sloped ? (column(p, x, z, 0.23) || nowhere)[1] : p.y)
  const baseAt = (p, { x, z }) => (p.faces ? underside(p, x, z, 0.23) : undersideOf(p))

  function below() {
    return deckOver(
      pos,
      lavaLevel(region, pos.x, pos.z) ??
        (wet(pos.x, pos.z) ? waterAt(pos.x, pos.z) : height(pos.x, pos.z)),
      pos.y,
    )
  }
  // The highest level deck at a spot that is between two heights, or the lower one if none is.
  function deckOver(point, top, limit) {
    for (const p of localPlatforms(point))
      if (!p.sloped && p.y <= limit && p.y > top && inside(p, point)) top = p.y
    return top
  }
  // The land or deck to stand on at a spot, no higher than `limit`.
  const floorAt = (x, z, limit) => deckOver({ x, z }, height(x, z), limit)

  function inside(p, point = pos) {
    if (p.kind === 'bend') return inCurve(p, point)
    if (p.radius) return Math.hypot(point.x - p.x, point.z - p.z) < p.radius
    if (p.sloped) return !!column(p, point.x, point.z, 0.23)
    if (p.faces) return over(p, point.x, point.z, 0.23)
    return Math.abs(point.x - p.x) < p.w / 2 + 0.23 && Math.abs(point.z - p.z) < p.d / 2 + 0.23
  }
  const STEP_HEIGHT = 0.8,
    HEAD_HEIGHT = 1.96

  function canStep(p, feet = pos.y, top = p.y) {
    return (
      player.ground &&
      player.vy <= 0 &&
      p.kind !== 'tree' &&
      top >= feet &&
      top <= feet + STEP_HEIGHT + 0.0001
    )
  }

  // Whether the jump the runner is in will bring this platform's edge within reach. Its side
  // counts as a wall until then, so they rise beside it instead of drifting underneath.
  const catches = (p) =>
    player.peak !== null &&
    p.y - player.peak <= mechanics.climb.reach &&
    p.y - pos.y <= mechanics.climb.overhead

  const underDeck = (p, y) => y + HEAD_HEIGHT <= undersideOf(p) + 0.001

  // How high a body meets the walls of an angled piece. That stretches up to a ledge overhead
  // that a jump will catch, but never beside a wall that leans out, as it would put them inside.
  function headFor(p, point) {
    const head = point.y + HEAD_HEIGHT
    return point === pos && catches(p) && underside(p, p.x, p.z, 0) > head ? p.y : head
  }

  function shiftAxis(point, axis, delta, allowStep) {
    if (!delta) return false
    const old = point[axis],
      { x, z } = point
    flat.x = flat.z = 0
    point[axis] = T.MathUtils.clamp(old + delta, -region.limit, region.limit)
    let blocked = false
    for (const p of localPlatforms(point)) {
      if (
        p.kind === 'bend' ||
        p.faces ||
        p.y <= point.y + 0.001 ||
        (allowStep && canStep(p)) ||
        !inside(p, point) ||
        (underDeck(p, point.y) && !(point === pos && catches(p)))
      )
        continue
      const cross = axis === 'x' ? 'z' : 'x'
      const extent = p.radius
        ? Math.sqrt(Math.max(0, p.radius ** 2 - (point[cross] - p[cross]) ** 2)) + 0.001
        : (axis === 'x' ? p.w : p.d) / 2 + 0.231
      const edge = p[axis] - Math.sign(delta) * extent
      if ((edge - old) * Math.sign(delta) >= -0.002) {
        point[axis] = edge
        blocked = true
        if (p.radius) {
          flat.x = (point.x - p.x) / extentOf(p, point)
          flat.z = (point.z - p.z) / extentOf(p, point)
        } else flat[axis] = -Math.sign(delta)
      }
    }
    struck.x = struck.z = 0
    return pushOut(point, x, z, allowStep) || blocked
  }
  // Stop at the walls of angled pieces, and slide along them. Corners between two take a
  // few goes. If there's no way out, the step isn't taken.
  const struck = { x: 0, z: 0 }
  // The same for the straight and round ones.
  const flat = { x: 0, z: 0 }
  const extentOf = (p, point) => Math.hypot(point.x - p.x, point.z - p.z) || 1
  function pushOut(point, fromX, fromZ, allowStep) {
    let blocked = false
    for (let round = 0; round < 4; round++) {
      let moved = false
      for (const p of localPlatforms(point)) {
        if (!p.faces || p.y <= point.y + 0.001) continue
        const wall = wallMet(p, fromX, fromZ, point.x, point.z, point.y, headFor(p, point), 0.23)
        if (!wall || (allowStep && canStep(p, pos.y, topAt(p, point)))) continue
        point.x += wall.x * (wall.depth + 0.001)
        point.z += wall.z * (wall.depth + 0.001)
        struck.x = wall.x
        struck.z = wall.z
        blocked = moved = true
      }
      if (!moved) return blocked
    }
    point.x = fromX
    point.z = fromZ
    return true
  }

  const openLand = createOpenLand({
    surface,
    pos,
    player,
    powerState,
    effects,
    gradient,
    floorAt,
    STEP_HEIGHT,
    HEAD_HEIGHT,
  })

  // Lets a Super Run end at the first solid wall it touches.
  const hooks = {}
  function move(axis, delta) {
    if (!shiftAxis(pos, axis, delta, true)) return
    const angled = struck.x || struck.z
    if (hooks.impact?.(axis, delta, angled ? struck : null)) return
    effects.approach = Math.max(effects.approach, Math.hypot(player.vx, player.vz))
    if (angled) {
      stopInto(struck)
      return
    }
    player.brace = flat.x || flat.z ? { ...flat } : null
    if (axis === 'x') player.vx = 0
    else player.vz = 0
  }
  function stopInto(wall) {
    player.brace = { x: wall.x, z: wall.z }
    const into = Math.min(0, player.vx * wall.x + player.vz * wall.z)
    player.vx -= wall.x * into
    player.vz -= wall.z * into
  }
  // Land overhead stops heads, and its sides are walls like any other. True when a Super Run
  // has crashed into one.
  function meetRoof(lastX, lastY, lastZ) {
    const met = grid.volumeContact?.(
      pos,
      { x: lastX, y: lastY, z: lastZ },
      HEAD_HEIGHT,
      STEP_HEIGHT,
    )
    if (!met) return false
    if (met.roof) player.vy = Math.min(0, player.vy)
    else {
      if (hooks.impact?.(null, 0, met)) return true
      stopInto(met)
    }
    return false
  }

  // The wall of a platform next to the runner.
  function straightSide(p) {
    const above = underDeck(p, pos.y)
    if (above && !catches(p)) return null
    const x = pos.x - p.x,
      z = pos.z - p.z
    if (p.radius) {
      // Runners stop right against a round deck, whichever side they come from.
      const out = Math.hypot(x, z),
        gap = out - p.radius
      if (gap < -0.05 || gap > 0.92) return null
      return { nx: x / out, nz: z / out, gap, top: p.y, deep: p.radius * 2, above }
    }
    const ex = Math.abs(x) - p.w / 2,
      ez = Math.abs(z) - p.d / 2
    const across = ex > ez,
      gap = Math.max(ex, ez)
    const n = Math.sign(across ? x : z)
    if (gap < 0.18 || gap > 0.92 || Math.min(ex, ez) > 0.18) return null
    return {
      nx: across ? n : 0,
      nz: across ? 0 : n,
      gap,
      top: p.y,
      deep: across ? p.w : p.d,
      above,
    }
  }
  function angledSide(p) {
    const wall = wallBeside(p, pos.x, pos.y, pos.y + HEAD_HEIGHT, pos.z, 0.92, 0.18)
    if (!wall || wall.gap < 0.18 || wall.top < pos.y + 0.025) return null
    const above = wall.low > pos.y + HEAD_HEIGHT
    if (above && !catches(p)) return null
    const { x: nx, z: nz, gap, top, lean, deep } = wall,
      back = gap + lean + 0.35
    return {
      nx,
      nz,
      gap,
      top,
      lip: gap + lean,
      deep,
      above,
      steep:
        p.sloped &&
        Math.hypot(...slopeOf(p, pos.x - nx * back, pos.z - nz * back)) >=
          mechanics.slope.slideGrade,
    }
  }
  // Arms only go up for a ledge the runner is heading at. Running along a wall, it has to be
  // no higher than their head.
  const reachFor = (inward) => (inward > 0.55 ? mechanics.climb.reach : HEAD_HEIGHT)
  // `far` is how close a wall has to be.
  function nearbyWall(dx, dz, sprinting = false, far = 0.56) {
    let best = Infinity,
      nearest = Infinity,
      hit = null,
      wall = null
    for (const p of localPlatforms()) {
      if (p.kind === 'bend' || p.kind === 'tree' || p.y < pos.y + 0.025) continue
      const side = p.faces ? angledSide(p) : straightSide(p)
      if (!side) continue
      const { nx, nz, gap, top } = side
      const inward = -(nx * dx + nz * dz)
      // Extend the catch slightly for a parallel sprint on a high wall.
      // Never extend vault reach or pull a head-on approach onto a wall.
      const assist =
        sprinting &&
        p.striped &&
        top - pos.y > HEAD_HEIGHT &&
        Math.abs(inward) < 0.55 &&
        Math.abs(player.vz * nx - player.vx * nz) > 4.2
      if (inward < -0.2 || (!assist && (gap > far || (gap > 0.42 && inward < 0.2)))) continue
      // At a corner prefer a reachable lip to a closer sheer wall.
      const reachable =
        !side.steep && top - pos.y <= reachFor(inward) && player.apex - pos.y < hardFall(powerState)
      const rank = gap + (reachable ? 0 : 1)
      if (!side.above && rank < nearest) {
        nearest = rank
        wall = { p, nx, nz, inward, gap }
      }
      // Where two are flush, such as a deck over its own support, the higher one is the lip.
      const flush = hit && Math.abs(rank - best) < 0.05
      if (flush ? top <= hit.p.y : rank >= best) continue
      best = rank
      // The direction out of the wall, how far the runner is from the lip of it, and how
      // much floor there is behind that. A sloping top is climbed onto as ground.
      const sloping = p.sloped && reachable
      hit = {
        p: sloping ? { kind: 'land', y: top } : p,
        land: sloping || undefined,
        nx,
        nz,
        inward,
        reachable,
        gap,
        lip: side.lip ?? gap,
        deep: side.deep,
        above: side.above,
      }
    }
    if (hit) {
      // A ledge still over their head has no side to run along or kick off, but whatever is
      // under it may have.
      hit.wall = hit.above ? wall : hit
      return hit
    }
    // Land can be vaulted, but never run along or kicked off.
    return player.apex - pos.y < hardFall(powerState) ? openLand.ledge(dx, dz) : null
  }

  // Whether anything but `own` is in the way of a body standing here.
  function obstructed(own, x, z, feet) {
    const point = { x, z }
    return localPlatforms(point).some((p) => {
      if (p === own || p.kind === 'bend') return false
      if (p.y <= feet + 0.05 || underDeck(p, feet) || !inside(p, point)) return false
      if (!p.faces) return true
      const under = p.sloped ? (column(p, x, z, 0.23) || nowhere)[0] : baseAt(p, point)
      return topAt(p, point) > feet + 0.05 && !(under > feet + HEAD_HEIGHT)
    })
  }
  // How much of a vault there's room for. It has to end on top of what's being climbed, with
  // nothing else in the way. `side` is how far it goes along the lip. Nothing if it can't be done.
  function vaultRoom(hit, travel, side) {
    const { p, nx, nz } = hit,
      least = hit.lip + 0.35,
      at = (far, share) => [pos.x - nx * far + side.x * share, pos.z - nz * far + side.z * share],
      floor = (far, share) => floorAt(...at(far, share), p.y + 0.4)
    const fits = (far, share) => {
      const [x, z] = at(far, share)
      if (hit.land) return Math.abs(floor(far, share) - p.y) <= 0.4
      return inside(p, { x, z }) && !obstructed(p, x, z, p.y)
    }
    if (!hit.land && (!fits(least, 0) || obstructed(p, pos.x, pos.z, p.y))) return null
    const step = 0.15,
      along = Math.ceil(Math.hypot(side.x, side.z) / step)
    let share = 0
    for (let i = 1; i <= along; i++) {
      const next = i / along
      if (!fits(least, next) || obstructed(p, ...at(0, next), pos.y)) break
      share = next
    }
    const furthest = Math.min(travel, hit.deep ?? Infinity)
    let far = least
    while (far < furthest) {
      const next = Math.min(furthest, far + step)
      if (!fits(next, share)) break
      far = next
    }
    // Fast enough to be past the far side of something narrow, they carry on over it.
    if (hit.deep && travel > hit.lip + hit.deep) {
      let next = far
      while (next < travel && !obstructed(p, ...at(next, share), p.y)) next += step
      if (next >= travel) far = travel
    }
    return {
      travel: far,
      side: { x: side.x * share, z: side.z * share },
      y: hit.land ? floor(far, share) : p.y,
    }
  }

  function edgeReady(speed) {
    if (speed < 3 || !player.ground) return false
    const x = pos.x + (player.vx / speed) * 1.18,
      z = pos.z + (player.vz / speed) * 1.18
    if (player.ground === seaFloor) return false
    if (player.ground === fieldFloor) {
      const ahead = height(x + (player.vx / speed) * 2, z + (player.vz / speed) * 2)
      return ahead < pos.y - 0.7
    }
    if (player.ground.kind === 'start') return false
    // A piece made of several boxes only ends where all of them do.
    const { piece, y } = player.ground
    if (
      piece &&
      localPlatforms().some((p) => p.piece === piece && p.y > y - 0.7 && inside(p, { x, z }))
    )
      return false
    if (player.ground.faces) return !over(player.ground, x, z, 0)
    return (
      Math.abs(x - player.ground.x) > player.ground.w / 2 ||
      Math.abs(z - player.ground.z) > player.ground.d / 2
    )
  }
  return {
    hooks,
    openLand,
    gradient,
    readGround,
    slopeStarts,
    meetRoof,
    baseAt,
    canRespawnHere,
    indexPlatforms,
    localPlatforms,
    platformsWithin,
    below,
    inside,
    STEP_HEIGHT,
    HEAD_HEIGHT,
    canStep,
    shiftAxis,
    move,
    nearbyWall,
    vaultRoom,
    edgeReady,
  }
}
