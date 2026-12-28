import { mechanics } from '../core/mechanics.js'
import { inCurve } from '../core/curves.js'
import { atLava, lavaY } from '../worlds/solara-isles/isles.js'
import { hardFall } from './flight-limits.js'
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
  const { height } = surface

  // How much open ground rises per metre along x and z.
  function gradient(reach, x = pos.x, z = pos.z) {
    return [
      (height(x + reach, z) - height(x - reach, z)) / (2 * reach),
      (height(x, z + reach) - height(x, z - reach)) / (2 * reach),
    ]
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

  // Static island colliders are shared by the runner, camera and dash preview.
  // Preserve insertion order when several decks overlap the same cell.
  const cells = new Map(),
    emptyCell = []
  const cellIndex = (x, z) => Math.floor(x / 16) + 128 * Math.floor(z / 16)

  function indexIsles() {
    cells.clear()
    if (!region.isles && !region.file) return
    for (const p of platforms) {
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
    return region.isles || region.file
      ? cells.get(cellIndex(point.x, point.z)) || emptyCell
      : platforms
  }

  function below() {
    let top =
      region.isles && atLava(pos.x, pos.z)
        ? lavaY
        : wet(pos.x, pos.z)
          ? waterAt(pos.x, pos.z)
          : height(pos.x, pos.z)
    for (const p of localPlatforms()) if (p.y <= pos.y && p.y > top && inside(p)) top = p.y
    return top
  }

  function inside(p, point = pos) {
    if (p.kind === 'bend') return inCurve(p, point)
    if (p.radius) return Math.hypot(point.x - p.x, point.z - p.z) < p.radius
    return Math.abs(point.x - p.x) < p.w / 2 + 0.23 && Math.abs(point.z - p.z) < p.d / 2 + 0.23
  }
  const STEP_HEIGHT = 0.8,
    HEAD_HEIGHT = 1.96

  function canStep(p, feet = pos.y) {
    return (
      player.ground &&
      player.vy <= 0 &&
      p.kind !== 'tree' &&
      !p.steep &&
      p.y >= feet &&
      p.y <= feet + (p.autoStep ? 1.1 : STEP_HEIGHT) + 0.0001
    )
  }

  function underDeck(p, y) {
    return p.bottom !== undefined
      ? y + HEAD_HEIGHT < p.bottom
      : p.kind === 'bridge' && p.y - y > 2.6
  }

  function shiftAxis(point, axis, delta, allowStep) {
    if (!delta) return false
    const old = point[axis]
    point[axis] = T.MathUtils.clamp(old + delta, -region.limit, region.limit)
    let blocked = false
    for (const p of localPlatforms(point)) {
      if (
        p.kind === 'bend' ||
        p.y <= point.y + 0.001 ||
        (allowStep && canStep(p)) ||
        !inside(p, point) ||
        underDeck(p, point.y)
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
      }
    }
    return blocked
  }

  // Lets a Super Run end at the first solid wall it touches.
  const hooks = {}
  function move(axis, delta) {
    if (!shiftAxis(pos, axis, delta, true)) return
    if (hooks.impact?.(axis, delta)) return
    effects.approach = Math.max(effects.approach, Math.hypot(player.vx, player.vz))
    if (axis === 'x') player.vx = 0
    else player.vz = 0
  }

  function nearbyWall(dx, dz, sprinting = false) {
    let best = Infinity,
      hit = null
    for (const p of localPlatforms()) {
      if (p.kind === 'bend' || p.kind === 'tree' || p.y < pos.y + 0.025 || underDeck(p, pos.y))
        continue
      const x = pos.x - p.x,
        z = pos.z - p.z
      const ex = Math.abs(x) - p.w / 2,
        ez = Math.abs(z) - p.d / 2
      const axis = ex > ez ? 'x' : 'z',
        gap = Math.max(ex, ez)
      const n = Math.sign(axis === 'x' ? x : z)
      if (gap < 0.18 || gap > 0.92 || Math.min(ex, ez) > 0.18) continue
      const inward = -n * (axis === 'x' ? dx : dz)
      // Extend the catch slightly for a parallel sprint on a high wall.
      // Never extend vault reach or pull a head-on approach onto a wall.
      const assist =
        sprinting &&
        p.striped &&
        p.y - pos.y > HEAD_HEIGHT &&
        Math.abs(inward) < 0.55 &&
        Math.abs(axis === 'x' ? player.vz : player.vx) > 4.2
      if (inward < -0.2 || (!assist && (gap > 0.56 || (gap > 0.42 && inward < 0.2)))) continue
      // At a corner prefer a reachable lip to a closer sheer wall.
      const reachable =
        !p.steep && p.y - pos.y <= HEAD_HEIGHT && player.apex - pos.y < hardFall(powerState)
      const rank = gap + (reachable ? 0 : 1)
      if (rank >= best) continue
      best = rank
      hit = { p, axis, n, inward, reachable, gap }
    }
    return hit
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
    return (
      Math.abs(x - player.ground.x) > player.ground.w / 2 ||
      Math.abs(z - player.ground.z) > player.ground.d / 2
    )
  }
  return {
    hooks,
    gradient,
    canRespawnHere,
    indexIsles,
    localPlatforms,
    below,
    inside,
    STEP_HEIGHT,
    HEAD_HEIGHT,
    canStep,
    shiftAxis,
    move,
    nearbyWall,
    edgeReady,
  }
}
