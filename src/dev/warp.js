import { undersideOf } from '../core/open-decks.js'
import { lavaLevel } from '../worlds/shared/lava.js'
import { portalAt } from '../worlds/shared/portal.js'
import { legacyCount, worlds } from '../worlds/registry.js'

// Moves the player to other places, worlds, levels and checkpoints. Landings are
// checked against lava, water, slopes and walls before anyone is dropped on them.
export function createWarp(game) {
  const { session, region, player, pos, race, route, rings, platforms, abilities } = game
  const { collections, tide, surface, water, collision, recovery, build, update, resume } = game

  const UNSAFE_KINDS = new Set(['ramp', 'tree', 'pad', 'bend'])

  function isWalkablePlatform(p) {
    if (!p || UNSAFE_KINDS.has(p.kind) || p.wall || p.rail || p.railSide || p.sloped) return false
    if (p.radius) return p.radius >= 1.6
    return p.w >= 2.2 && p.d >= 2.2
  }

  function isPlatformOverlappingHoriz(p, x, z, pad = 0.42) {
    if (p.kind === 'bend' || p.faces) return collision.inside(p, { x, y: p.y, z })
    if (p.radius) return Math.hypot(x - p.x, z - p.z) < p.radius + pad
    if (p.w == null || p.d == null) return false
    return Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad
  }

  function isSafeStandingSpot(x, y, z, floorPlatform = null) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false
    const limit = region.limit - 10
    if (Math.abs(x) >= limit || Math.abs(z) >= limit) return false

    // Never stand on or near lava; only allow elevated walkable decks over the caldera.
    const lava = lavaLevel(region, x, z)
    if (lava !== undefined && (!floorPlatform || y <= lava + 3)) return false

    const groundY = surface.height(x, z)
    const waterY = water.waterAt(x, z)
    const isWet = water.wet(x, z)

    if (floorPlatform) {
      if (!isWalkablePlatform(floorPlatform)) return false
      if (y < groundY - 0.15) return false
      if (isWet && y <= waterY + 0.15 && water.deepWater(x, z)) return false
    } else {
      if (isWet && groundY <= waterY + 0.4) return false
      if (water.deepWater(x, z)) return false
      // Ensure terrain isn't a sheer slope where the runner slides or gets blocked.
      const sx = Math.abs(surface.height(x + 1.2, z) - surface.height(x - 1.2, z))
      const sz = Math.abs(surface.height(x, z + 1.2) - surface.height(x, z - 1.2))
      if (sx > 1.8 || sz > 1.8) return false
    }

    // Verify no solid geometry embeds the runner or blocks headroom.
    const nearby = collision.localPlatforms({ x, z })
    for (const p of nearby) {
      if (p === floorPlatform) continue
      if (!isPlatformOverlappingHoriz(p, x, z, 0.42)) continue
      const bottom = undersideOf(p)
      if (bottom !== undefined) {
        if (y + 0.1 < p.y && y + 2.15 > bottom) return false
      } else {
        if (y < p.y - 0.08) return false
      }
    }
    return true
  }

  function resolveSafeSpotAt(x, z, hintY) {
    const nearby = collision.localPlatforms({ x, z })
    const candidates = []
    for (const p of nearby) {
      if (!isWalkablePlatform(p)) continue
      if (!isPlatformOverlappingHoriz(p, x, z, -0.55)) continue
      if (isSafeStandingSpot(x, p.y, z, p)) {
        candidates.push({ x, y: p.y, z, surface: p })
      }
    }
    if (candidates.length) {
      if (hintY !== undefined) {
        candidates.sort((a, b) => Math.abs(a.y - hintY) - Math.abs(b.y - hintY))
      } else {
        candidates.sort((a, b) => b.y - a.y)
      }
      return candidates[0]
    }
    const gy = surface.height(x, z)
    if (isSafeStandingSpot(x, gy, z, null)) {
      return { x, y: gy, z, surface: null }
    }
    return null
  }

  function findSafeSpotNear(targetPos, { minDist = 4.2, preferLower = false } = {}) {
    const px = targetPos.x
    const py = targetPos.y
    const pz = targetPos.z
    const hintY = py - 1.13

    // 1. Check rings of offsets at safe pickup clearance (outside 2.85 m landing radius).
    for (const dist of [minDist, minDist + 1.4, minDist + 3.0, minDist + 5.0]) {
      const steps = 12
      let bestSpot = null
      let bestScore = Infinity
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps
        const cx = px + Math.cos(a) * dist
        const cz = pz + Math.sin(a) * dist
        const spot = resolveSafeSpotAt(cx, cz, hintY)
        if (!spot) continue
        const dy = Math.abs(spot.y - hintY)
        if (dy > 4.5) continue
        const score = dy + (preferLower ? spot.y * 0.02 : 0)
        if (score < bestScore) {
          bestScore = score
          bestSpot = spot
        }
      }
      if (bestSpot) return bestSpot
    }

    // 2. Fallback: find the nearest safe walkable platform deck near target.
    let bestPlat = null
    let bestDist = Infinity
    for (const p of platforms) {
      if (!isWalkablePlatform(p)) continue
      const d = Math.hypot(p.x - px, p.z - pz)
      if (d > 48 || Math.abs(p.y - hintY) > 12) continue
      if (!isSafeStandingSpot(p.x, p.y, p.z, p)) continue
      if (d < bestDist) {
        bestDist = d
        bestPlat = { x: p.x, y: p.y, z: p.z, surface: p }
      }
    }
    if (bestPlat) return bestPlat

    // 3. Final fallback: safe spot right under target if it's on a tiny isolated deck.
    return resolveSafeSpotAt(px, pz, hintY)
  }

  // The closest safe spot, checking wider and wider circles.
  function searchOutward(x, z, maxRadius, gap) {
    for (let rad = gap; rad <= maxRadius; rad += gap) {
      const steps = Math.max(12, Math.round(rad / 3))
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps
        const spot = resolveSafeSpotAt(x + Math.cos(a) * rad, z + Math.sin(a) * rad)
        if (spot) return spot
      }
    }
    return null
  }

  function findSafeLandmarkSpot(area) {
    // 1. Try exact landmark center if it is outside lava and completely safe.
    const centerSpot = resolveSafeSpotAt(area.x, area.z)
    if (centerSpot) return centerSpot

    // 2. Prefer safe platforms or flat ground along this landmark's own collectibles.
    //    This guarantees volcanic/tower landmarks (Mt Brasa, Ember Vault, Sunspire, Starwatch, etc.)
    //    land on their real playable trails or entry stations rather than inside hazards.
    const areaRings = rings.filter((r) => r.area === area)
    if (areaRings.length) {
      const scored = []
      for (const r of areaRings) {
        const spot = findSafeSpotNear(r.position, { minDist: 4.2, preferLower: true })
        if (!spot) continue
        // Prefer lower entry/trailhead spots with comfortable platforms.
        const platBonus = spot.surface ? -8 : 0
        const score = spot.y + platBonus
        scored.push({ spot, lookAt: r.position, score })
      }
      if (scored.length) {
        scored.sort((a, b) => a.score - b.score)
        const chosen = scored[0]
        const yaw = Math.atan2(chosen.spot.x - chosen.lookAt.x, chosen.spot.z - chosen.lookAt.z)
        return { ...chosen.spot, yaw }
      }
    }

    // 3. Spiral outward across the landmark radius looking for safe platforms or dry flat ground.
    const around = searchOutward(area.x, area.z, Math.max(40, area.radius || 55), 8)
    if (around) return { ...around, yaw: Math.atan2(around.x - area.x, around.z - area.z) }

    // 4. Nearest safe walkable platform anywhere in the world to the landmark center.
    let nearest = null
    let bestD = Infinity
    for (const p of platforms) {
      if (!isWalkablePlatform(p)) continue
      if (!isSafeStandingSpot(p.x, p.y, p.z, p)) continue
      const d = Math.hypot(p.x - area.x, p.z - area.z)
      if (d < bestD) {
        bestD = d
        nearest = {
          x: p.x,
          y: p.y,
          z: p.z,
          surface: p,
          yaw: Math.atan2(p.x - area.x, p.z - area.z),
        }
      }
    }
    return nearest
  }

  // The game's own respawn clears old movement, then the player is moved.
  // Course progress and stored powers carry over.
  function place(x, y, z, yaw = player.yaw, ground = null) {
    const { nextGate } = race
    const stack = abilities.stack.filter((kind) => kind !== abilities.borrowed?.kind)
    recovery.spawn()
    recovery.clearFlight()
    race.nextGate = nextGate
    abilities.stack.splice(0, Infinity, ...stack)
    player.vx = player.vy = player.vz = 0
    pos.set(x, y, z)
    player.camY = player.apex = y
    player.yaw = yaw
    player.ground = ground
    player.safe = { x, y, z, surface: ground }
    resume()
    return true
  }
  function placeAt(spot, yaw = spot?.yaw) {
    return !!spot && place(spot.x, spot.y + 0.08, spot.z, yaw, spot.surface)
  }
  const facing = (spot, target) => Math.atan2(spot.x - target.x, spot.z - target.z)
  function placeNear(target, minDist) {
    const spot = findSafeSpotNear(target, { minDist })
    return !!spot && placeAt(spot, facing(spot, target))
  }
  function nearest(points) {
    return points.sort((a, b) => pos.distanceToSquared(a) - pos.distanceToSquared(b))
  }

  function toWorld(world) {
    region.selectedWorld = world
    build(0)
  }
  function toLevel(id) {
    build(id)
  }
  function toPortal() {
    if (session.mode) return false
    const at = portalAt(region.worldIndex)
    if (!at) return false
    const [x, y, z] = at
    return placeNear({ x, y: y + 1.13, z }, 7.2)
  }
  function toCollectible() {
    const left = nearest(rings.filter((r) => r.visible).map((r) => r.position))
    return left.slice(0, 24).some((position) => placeNear(position, 4.2))
  }
  function toPiece() {
    if (session.mode) return false
    const left = tide.items.filter((o) => o.piece && o.root.visible)
    return nearest(left.map((o) => o.root.position)).some((position) => placeNear(position, 4.2))
  }

  const placesIn = ({ file }) =>
    (file.places ?? []).map(({ name, at, size }) => ({
      name,
      x: at[0],
      z: at[2],
      radius: Math.max(size[0], size[2]) / 2,
    }))
  const landmarks = () => [
    collections.areas,
    collections.coinAreas.filter((a) => a.radius > 0),
    collections.sliceAreas.filter((a) => a.radius > 0),
    ...worlds.slice(legacyCount).map(placesIn),
  ]
  // Takes the landmark's name or its place in the list.
  function toLandmark(world, which) {
    const names = landmarks()[world]?.map((a) => a.name)
    if (!names) throw Error('Unknown world: ' + world + '. Use 0 to ' + (worlds.length - 1))
    const index =
      typeof which === 'string'
        ? names.findIndex((name) => name.toLowerCase() === which.toLowerCase())
        : which
    if (!names[index]) throw Error('Unknown landmark: ' + which + '. Try ' + names.join(', '))
    if (session.mode || region.worldIndex !== world) toWorld(world)
    return placeAt(findSafeLandmarkSpot(region.places?.[index] ?? landmarks()[world][index]))
  }
  // Leave Y empty to land on the nearest safe ground. A given Y is used as is.
  function toCoords(x, y, z) {
    if (![x, z].every(Number.isFinite)) return false
    if (Math.max(Math.abs(x), Math.abs(z)) >= region.limit) throw Error('That is outside the world')
    if (Number.isFinite(y)) return place(x, y, z)
    const spot = resolveSafeSpotAt(x, z) || searchOutward(x, z, 120, 4)
    if (!spot) throw Error('No safe ground near there')
    return placeAt(spot)
  }

  const checkpoints = () => (session.mode ? route.filter((p) => p.kind === 'check') : [])
  // Zero is the start of the level.
  function toCheckpoint(number) {
    race.checkpoint = number ? checkpoints()[number - 1] : race.start
    race.passed = number
    race.won = false
    recovery.spawn()
    update()
    resume()
  }

  // Where to come back to after a refresh. In mid-air, use the last safe ground.
  function here() {
    const spot = player.ground || player.swimming ? pos : player.safe || pos
    return {
      world: region.worldIndex,
      level: session.mode,
      spot: session.mode ? null : { x: spot.x, y: spot.y + 0.08, z: spot.z, yaw: player.yaw },
    }
  }

  return {
    place,
    here,
    get landmarks() {
      return landmarks()
    },
    checkpoints,
    toWorld,
    toLevel,
    toPortal,
    toCollectible,
    toPiece,
    toLandmark,
    toCoords,
    toCheckpoint,
  }
}
