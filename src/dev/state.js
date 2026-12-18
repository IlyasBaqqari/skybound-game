import { best, clearTimes, medals, order, setKeepsakes, setTime, sets } from '../levels/campaign.js'
import { clearLessons, lessonIds, newLesson, readLessons, setLessons } from '../levels/lessons.js'
import { outfits } from '../cosmetics/outfits.js'
import { atLava, lavaY } from '../worlds/solara-isles/isles.js'
import { portals, worlds } from '../worlds/shared/portal.js'
import { activeTuningOverrides, tuning } from '../core/tuning.js'

const STORAGE_PREFIXES = ['skybound-', 'valley-']
const DEV_KEY_PREFIX = 'skybound-dev-'
const isGameSaveKey = (k) =>
  !k.startsWith(DEV_KEY_PREFIX) && STORAGE_PREFIXES.some((p) => k.startsWith(p))

export function createDevState(ctx) {
  const {
    $,
    session,
    region,
    player,
    pos,
    powerState,
    controls,
    race,
    rings,
    platforms,
    collections,
    abilities,
    tide,
    closet,
    journey,
    portal,
    practiceRecords,
    surface,
    water,
    collision,
    build,
    resume,
    showAutoRun,
    updateAccess,
    beginGuide,
    startTour,
    playgroundCards,
    startGame,
    update,
    hud,
    recovery,
  } = ctx

  const highlandAreas = [...collections.areas, collections.trails]
  let highlandCatalog = null

  function captureHighlandCatalog() {
    if (session.mode || region.worldIndex !== 0 || !rings.length) return highlandCatalog
    highlandCatalog = highlandAreas.map((area, index) => ({
      index,
      name: area.name,
      color: area.color,
      ids: rings.filter((r) => r.area === area).map((r) => r.ringId),
    }))
    return highlandCatalog
  }

  function ensureHighlandCatalog({ restoreScene = false } = {}) {
    if (highlandCatalog) return highlandCatalog
    if (!session.mode && region.worldIndex === 0 && rings.length) {
      return captureHighlandCatalog()
    }
    const prevMode = session.mode
    const prevWorld = region.selectedWorld
    const prevPaused = session.paused
    const prevSaved = closet.state()

    region.selectedWorld = 0
    build(0)
    captureHighlandCatalog()

    if (restoreScene) {
      closet.sync(prevSaved)
      region.selectedWorld = prevWorld
      build(prevMode)
      session.paused = prevPaused
    }
    return highlandCatalog
  }

  function staticAreaCatalog(worldIndex) {
    const list = worldIndex === 1 ? collections.coinAreas : collections.sliceAreas
    return list.map((area) => {
      const ids = []
      for (let n = 0; n < area.total; n++) ids.push(area.index + ':' + n)
      return {
        index: area.index,
        name: area.name,
        color: area.color,
        ids,
      }
    })
  }

  function getAreaCatalog(worldIndex) {
    if (worldIndex === 0) {
      captureHighlandCatalog()
      return highlandCatalog
    }
    return staticAreaCatalog(worldIndex)
  }

  function getWorldAreaStats(worldIndex) {
    const state = closet.state()
    const key = ['rings', 'coins', 'slices'][worldIndex]
    const collected = new Set(state[key])
    const catalog = getAreaCatalog(worldIndex)
    if (!catalog) return null
    return catalog.map((area) => {
      let found = 0
      for (const id of area.ids) if (collected.has(id)) found++
      return {
        index: area.index,
        name: area.name,
        color: area.color,
        found,
        total: area.ids.length,
        ids: area.ids,
      }
    })
  }

  function refreshCurrentWorldCollectibles() {
    if (session.mode) return
    const worldIndex = region.worldIndex
    const list =
      worldIndex === 0
        ? highlandAreas
        : worldIndex === 1
          ? collections.coinAreas
          : collections.sliceAreas
    for (const area of list) area.found = 0
    for (const r of rings) r.visible = true
    race.score = closet.restore(rings, worldIndex)
    portal.place(true, worldIndex, closet.counts)
    update()
    hud()
  }

  function setWorldCollectibleCount(worldIndex, targetCount, { preserve = true } = {}) {
    const max = worlds[worldIndex].total
    const target = Math.max(0, Math.min(max, Math.round(targetCount)))
    const state = closet.state()
    const key = ['rings', 'coins', 'slices'][worldIndex]

    if (worldIndex === 0 && !highlandCatalog && target > 0) {
      ensureHighlandCatalog({ restoreScene: true })
    }

    if (target === 0) {
      closet.sync({ [key]: [] })
      refreshCurrentWorldCollectibles()
      return
    }

    const catalog = getAreaCatalog(worldIndex)
    if (!catalog) return

    const allIds = catalog.flatMap((a) => a.ids)
    let nextIds
    if (preserve) {
      const current = state[key].filter((id) => allIds.includes(id))
      if (current.length >= target) {
        nextIds = current.slice(0, target)
      } else {
        const set = new Set(current)
        for (const id of allIds) {
          if (set.size >= target) break
          set.add(id)
        }
        nextIds = [...set]
      }
    } else {
      nextIds = allIds.slice(0, target)
    }

    closet.sync({ [key]: nextIds })
    refreshCurrentWorldCollectibles()
  }

  function setAreaCollectibleCount(worldIndex, areaIndex, targetCount) {
    if (worldIndex === 0 && !highlandCatalog) {
      ensureHighlandCatalog({ restoreScene: true })
    }
    const catalog = getAreaCatalog(worldIndex)
    const area = catalog?.find((a) => a.index === areaIndex)
    if (!area) return

    const state = closet.state()
    const key = ['rings', 'coins', 'slices'][worldIndex]
    const areaIdSet = new Set(area.ids)
    const kept = state[key].filter((id) => !areaIdSet.has(id))
    const clamped = Math.max(0, Math.min(area.ids.length, Math.round(targetCount)))
    const nextIds = [...kept, ...area.ids.slice(0, clamped)]
    closet.sync({ [key]: nextIds })
    refreshCurrentWorldCollectibles()
  }

  function setPuzzleBits(worldIndex, bits) {
    const stat = tide.stats[worldIndex]
    if (!stat) return
    const mask = (1 << stat.total) - 1
    stat.bits = bits & mask
    try {
      if (stat.bits) localStorage.setItem(stat.key, String(stat.bits))
      else localStorage.removeItem(stat.key)
    } catch {
      $('saveWarning').hidden = false
    }
    if (!session.mode && region.worldIndex === worldIndex) {
      for (const o of tide.items) {
        if (o.piece && o.i < stat.total) {
          o.root.visible = !(stat.bits & (1 << o.i))
        }
      }
      const btnText = $('puzzleButton')?.querySelector('span')
      if (btnText) btnText.textContent = stat.count + ' / ' + stat.total
    }
    while (abilities.stack.length > abilities.capacity) abilities.stack.shift()
    hud()
  }

  function setPuzzleCount(worldIndex, count) {
    const stat = tide.stats[worldIndex]
    if (!stat) return
    const clamped = Math.max(0, Math.min(stat.total, Math.round(count)))
    const bits = clamped === 0 ? 0 : (1 << clamped) - 1
    setPuzzleBits(worldIndex, bits)
  }

  function togglePuzzlePiece(worldIndex, pieceIndex) {
    const stat = tide.stats[worldIndex]
    if (!stat || pieceIndex < 0 || pieceIndex >= stat.total) return
    setPuzzleBits(worldIndex, stat.bits ^ (1 << pieceIndex))
  }

  function setCourseCleared(id, cleared, defaultTime = 42) {
    if (cleared) {
      const current = best(id)
      setTime(id, current > 0 ? current : defaultTime)
    } else {
      setTime(id, 0)
    }
  }

  function setCourseTime(id, seconds) {
    const n = Number(seconds)
    if (!Number.isFinite(n) || n <= 0) setTime(id, 0)
    else setTime(id, n)
  }

  function setSetCleared(setIndex, mode) {
    const set = sets[setIndex]
    if (!set) return
    const ids = set.ids
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      const shouldClear = mode === 'all' || (mode === 'exceptLast' && i < ids.length - 1)
      setCourseCleared(id, shouldClear, 35 + i * 7)
    }
  }

  function clearPracticeAndFlightRecords() {
    try {
      for (const key of practiceRecords) localStorage.removeItem(key)
      for (const key of Object.keys(localStorage)) {
        if (
          key.startsWith('valley-') ||
          key.startsWith('skybound-rift-run-') ||
          key.startsWith('skybound-isles-run-') ||
          key.startsWith('skybound-rift-flight-') ||
          key.startsWith('skybound-isles-flight-')
        ) {
          localStorage.removeItem(key)
        }
      }
    } catch {}
  }

  function setOnboarding(next) {
    journey.set(next)
    updateAccess()
  }

  function setCosmetics({ look, gear }) {
    closet.sync({ look, gear })
  }

  function setAutoRun(enabled) {
    controls.autoRun = !!enabled
    try {
      localStorage.setItem('skybound-auto-run', controls.autoRun ? 'on' : 'off')
    } catch {}
    showAutoRun()
  }

  function grantPower(kind) {
    if (abilities.capacity === 0 && !session.mode) return false
    abilities.store(kind)
    hud()
    return true
  }

  function fillFlow() {
    if (!abilities.flowEnabled) return false
    abilities.points = tuning.flowMax
    abilities.bankSingle()
    hud()
    return true
  }

  function clearPowers() {
    abilities.stack.length = 0
    abilities.points = 0
    abilities.charge = null
    powerState.surfTime = 0
    hud()
  }

  function jumpToWorld(worldIndex) {
    region.selectedWorld = worldIndex
    build(0)
    updateAccess()
  }

  function jumpToLevel(levelId) {
    build(levelId)
    updateAccess()
  }

  // ---- Safe teleport validation & placement ----

  const UNSAFE_KINDS = new Set(['ramp', 'tree', 'pad', 'bend'])

  function isWalkablePlatform(p) {
    if (!p || UNSAFE_KINDS.has(p.kind) || p.wall || p.rail || p.railSide) return false
    if (p.radius) return p.radius >= 1.6
    return p.w >= 2.2 && p.d >= 2.2
  }

  function isPlatformOverlappingHoriz(p, x, z, pad = 0.42) {
    if (p.kind === 'bend') return collision.inside(p, { x, y: p.y, z })
    if (p.radius) return Math.hypot(x - p.x, z - p.z) < p.radius + pad
    if (p.w == null || p.d == null) return false
    return Math.abs(x - p.x) < p.w / 2 + pad && Math.abs(z - p.z) < p.d / 2 + pad
  }

  function isSafeStandingSpot(x, y, z, floorPlatform = null) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return false
    const limit = region.limit - 10
    if (Math.abs(x) >= limit || Math.abs(z) >= limit) return false

    // Never stand on or near lava; only allow elevated walkable decks over the caldera.
    if (region.isles && atLava(x, z)) {
      if (!floorPlatform || y <= lavaY + 3) return false
    }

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
      if (p.bottom !== undefined) {
        if (y + 0.1 < p.y && y + 2.15 > p.bottom) return false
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
    const maxRadius = Math.max(40, area.radius || 55)
    for (let rad = 8; rad <= maxRadius; rad += 8) {
      const steps = Math.max(12, Math.round(rad / 3))
      for (let i = 0; i < steps; i++) {
        const a = (i * Math.PI * 2) / steps
        const cx = area.x + Math.cos(a) * rad
        const cz = area.z + Math.sin(a) * rad
        const spot = resolveSafeSpotAt(cx, cz)
        if (spot) {
          const yaw = Math.atan2(spot.x - area.x, spot.z - area.z)
          return { ...spot, yaw }
        }
      }
    }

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

  function teleportTo(x, y, z, yaw, surfaceRef = null) {
    recovery.clearFlight()
    powerState.surfTime = 0
    powerState.hover = null
    powerState.dash = null
    powerState.boostJump = false
    powerState.autoChute = false
    player.vx = player.vy = player.vz = 0
    player.crash = null
    player.swimming = false
    player.ground = surfaceRef
    player.wall = null
    player.climb = null
    player.pivot = null
    player.chain = 0
    pos.set(x, y, z)
    player.camY = player.apex = y
    player.safe = { x, y, z, surface: surfaceRef }
    if (yaw !== undefined) player.yaw = yaw
    resume()
  }

  function teleportToPortal() {
    if (session.mode) return false
    const [px, py, pz] = portals[region.worldIndex]
    const spot = findSafeSpotNear({ x: px, y: py + 1.13, z: pz }, { minDist: 7.2 })
    if (spot) {
      const yaw = Math.atan2(spot.x - px, spot.z - pz)
      teleportTo(spot.x, spot.y + 0.08, spot.z, yaw, spot.surface)
      return true
    }
    const tx = px + 7.2
    const ty = Math.max(surface.height(tx, pz), py) + 0.25
    teleportTo(tx, ty, pz, Math.atan2(tx - px, 0))
    return true
  }

  function teleportToNearestCollectible() {
    const remaining = rings.filter((r) => r.visible)
    if (!remaining.length) return false
    remaining.sort((a, b) => pos.distanceToSquared(a.position) - pos.distanceToSquared(b.position))
    for (const r of remaining.slice(0, 24)) {
      const spot = findSafeSpotNear(r.position, { minDist: 4.2 })
      if (!spot) continue
      const yaw = Math.atan2(spot.x - r.position.x, spot.z - r.position.z)
      teleportTo(spot.x, spot.y + 0.08, spot.z, yaw, spot.surface)
      return true
    }
    return false
  }

  function teleportToNearestPuzzlePiece() {
    if (session.mode) return false
    const remaining = tide.items.filter((o) => o.piece && o.root.visible)
    if (!remaining.length) return false
    remaining.sort(
      (a, b) => pos.distanceToSquared(a.root.position) - pos.distanceToSquared(b.root.position),
    )
    for (const o of remaining) {
      const spot = findSafeSpotNear(o.root.position, { minDist: 4.2 })
      if (!spot) continue
      const yaw = Math.atan2(spot.x - o.root.position.x, spot.z - o.root.position.z)
      teleportTo(spot.x, spot.y + 0.08, spot.z, yaw, spot.surface)
      return true
    }
    return false
  }

  function getCurrentWorldLandmarks() {
    if (session.mode) return []
    const list =
      region.worldIndex === 0
        ? collections.areas
        : region.worldIndex === 1
          ? collections.coinAreas.filter((a) => a.radius > 0)
          : collections.sliceAreas.filter((a) => a.radius > 0)
    return list.map((a) => ({
      name: a.name,
      x: a.x,
      z: a.z,
      radius: a.radius,
      color: a.color,
      area: a,
    }))
  }

  function teleportToLandmark(landmark) {
    if (!landmark || session.mode) return false
    const spot = findSafeLandmarkSpot(landmark.area || landmark)
    if (!spot) return false
    teleportTo(spot.x, spot.y + 0.08, spot.z, spot.yaw, spot.surface)
    return true
  }

  function teleportToCoords(x, y, z) {
    const nx = Number(x)
    const nz = Number(z)
    if (!Number.isFinite(nx) || !Number.isFinite(nz)) return false
    if (y === '' || y === null || y === undefined) {
      const spot = resolveSafeSpotAt(nx, nz)
      if (spot) {
        teleportTo(spot.x, spot.y + 0.08, spot.z, undefined, spot.surface)
        return true
      }
      teleportTo(nx, surface.height(nx, nz) + 0.25, nz)
      return true
    }
    const ny = Number(y)
    if (!Number.isFinite(ny)) return false
    teleportTo(nx, ny, nz)
    return true
  }

  function applyPreset(preset) {
    const needsHighlandRings =
      (preset.rings && preset.rings > 0) ||
      (preset.ringAreas && Object.keys(preset.ringAreas).length > 0)
    if (needsHighlandRings && !highlandCatalog) {
      ensureHighlandCatalog({ restoreScene: false })
    }

    // 1. Clear or configure campaign times and keepsakes
    clearTimes()
    setKeepsakes([])
    if (preset.clearRecords !== false) clearPracticeAndFlightRecords()

    if (Array.isArray(preset.clearedLevels)) {
      for (const [i, id] of preset.clearedLevels.entries()) {
        setTime(id, 32 + (i % 9) * 4.5)
      }
    }

    // 2. Lessons
    if (preset.lessons === 'all') setLessons(lessonIds)
    else if (preset.lessons === 'none') clearLessons()
    else if (Array.isArray(preset.lessons)) setLessons(preset.lessons)
    else {
      const read = (preset.clearedLevels || []).filter((id) => lessonIds.includes(id))
      setLessons(read)
    }

    // 3. Collectibles
    const buildWorldIds = (worldIndex, count, areaOverrides) => {
      const catalog = getAreaCatalog(worldIndex)
      if (!catalog) return []
      if (areaOverrides) {
        const ids = []
        for (const area of catalog) {
          const wanted = areaOverrides[area.name] ?? areaOverrides[area.index] ?? 0
          const n =
            wanted === 'all'
              ? area.ids.length
              : wanted === 'all-1'
                ? Math.max(0, area.ids.length - 1)
                : Math.max(0, Math.min(area.ids.length, wanted))
          ids.push(...area.ids.slice(0, n))
        }
        return ids
      }
      const total = Math.max(0, Math.min(worlds[worldIndex].total, count || 0))
      return catalog.flatMap((a) => a.ids).slice(0, total)
    }

    const ringIds = buildWorldIds(0, preset.rings, preset.ringAreas)
    const coinIds = buildWorldIds(1, preset.coins, preset.coinAreas)
    const sliceIds = buildWorldIds(2, preset.slices, preset.sliceAreas)

    closet.sync({
      rings: ringIds,
      coins: coinIds,
      slices: sliceIds,
      look: preset.look ?? 0,
      gear: preset.gear ?? null,
    })

    // 4. Puzzles
    const puzzleCounts = preset.puzzles || [0, 0, 0]
    for (let i = 0; i < 3; i++) {
      const val = puzzleCounts[i] ?? 0
      const stat = tide.stats[i]
      const bits =
        val === 'all'
          ? (1 << stat.total) - 1
          : val === 'all-1'
            ? (1 << (stat.total - 1)) - 1
            : val > 0
              ? (1 << Math.min(stat.total, val)) - 1
              : 0
      stat.bits = bits
      try {
        if (bits) localStorage.setItem(stat.key, String(bits))
        else localStorage.removeItem(stat.key)
      } catch {}
    }

    // 5. Onboarding
    journey.set({
      phase: preset.phase ?? 'ready',
      seen: preset.seen ?? 1,
      rings: preset.wallGardenRings || 0,
    })
    updateAccess()

    // 6. Close pause overlay and launch destination
    $('overlay').hidden = true
    if (preset.launch === 'startGame') {
      region.selectedWorld = 0
      startGame()
      return
    }

    const targetWorld = preset.world ?? 0
    const targetLevel = preset.level ?? 0
    region.selectedWorld = targetWorld
    build(targetLevel)
    updateAccess()

    if (preset.launch === 'tour' && !targetLevel) {
      startTour()
    } else if (preset.launch === 'playgroundCards' && !targetLevel) {
      playgroundCards()
    } else if (targetLevel && newLesson(targetLevel)) {
      beginGuide()
    } else if (preset.spawnAt === 'portal' && !targetLevel) {
      teleportToPortal()
    } else if (preset.spawnAt === 'nextCollectible' && !targetLevel) {
      teleportToNearestCollectible()
    } else if (preset.spawnAt === 'nextPiece' && !targetLevel) {
      teleportToNearestPuzzlePiece()
    }
  }

  function exportSaveJson() {
    const snapshot = {}
    try {
      const keys = Object.keys(localStorage).filter(isGameSaveKey).sort()
      for (const k of keys) snapshot[k] = localStorage.getItem(k)
    } catch {}
    return JSON.stringify(snapshot, null, 2)
  }

  function importSaveJson(raw) {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Expected a JSON object mapping localStorage keys to strings.')
    }
    for (const key of Object.keys(localStorage)) {
      if (isGameSaveKey(key)) localStorage.removeItem(key)
    }
    for (const [key, value] of Object.entries(parsed)) {
      if (isGameSaveKey(key) && value !== null) {
        localStorage.setItem(key, String(value))
      }
    }
  }

  function hardWipeAllStorage() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (isGameSaveKey(key)) localStorage.removeItem(key)
      }
    } catch {}
  }

  function getSnapshot() {
    captureHighlandCatalog()
    return {
      mode: session.mode,
      worldIndex: region.worldIndex,
      pos: { x: pos.x, y: pos.y, z: pos.z },
      counts: closet.counts,
      wardrobe: closet.state(),
      puzzles: tide.stats.map((p) => ({
        kind: p.kind,
        power: p.power,
        place: p.place,
        bits: p.bits,
        count: p.count,
        total: p.total,
        key: p.key,
      })),
      capacity: abilities.capacity,
      flowEnabled: abilities.flowEnabled,
      flowPoints: abilities.points,
      flowMax: tuning.flowMax,
      stack: [...abilities.stack],
      journey: journey.state,
      lessons: readLessons(),
      autoRun: controls.autoRun,
      clearedCount: order.filter((id) => best(id) > 0).length,
      highlandCatalogReady: !!highlandCatalog,
      overrides: activeTuningOverrides(),
      outfits,
      medals,
      sets,
    }
  }

  return {
    captureHighlandCatalog,
    ensureHighlandCatalog,
    getWorldAreaStats,
    setWorldCollectibleCount,
    setAreaCollectibleCount,
    setPuzzleBits,
    setPuzzleCount,
    togglePuzzlePiece,
    setCourseCleared,
    setCourseTime,
    setSetCleared,
    clearPracticeAndFlightRecords,
    setOnboarding,
    setCosmetics,
    setAutoRun,
    grantPower,
    fillFlow,
    clearPowers,
    jumpToWorld,
    jumpToLevel,
    teleportTo,
    teleportToPortal,
    teleportToNearestCollectible,
    teleportToNearestPuzzlePiece,
    getCurrentWorldLandmarks,
    teleportToLandmark,
    teleportToCoords,
    findSafeLandmarkSpot,
    applyPreset,
    exportSaveJson,
    importSaveJson,
    hardWipeAllStorage,
    getSnapshot,
    refreshCurrentWorldCollectibles,
  }
}
