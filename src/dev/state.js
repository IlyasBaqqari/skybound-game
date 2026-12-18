import { best, clearTimes, medals, order, setKeepsakes, setTime, sets } from '../levels/campaign.js'
import { clearLessons, lessonIds, newLesson, readLessons, setLessons } from '../levels/lessons.js'
import { outfits } from '../cosmetics/outfits.js'
import { portals, worlds } from '../worlds/shared/portal.js'

const STORAGE_PREFIXES = ['skybound-', 'valley-']

export function createDevState(ctx) {
  const {
    $,
    session,
    region,
    player,
    pos,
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
    abilities.points = 12
    abilities.bankSingle()
    hud()
    return true
  }

  function clearPowers() {
    abilities.stack.length = 0
    abilities.points = 0
    abilities.charge = null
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

  function findSafeGroundY(x, z, hintY) {
    let bestY = surface.height(x, z)
    let bestDiff = Infinity
    for (const p of platforms) {
      if (p.w == null || p.d == null) continue
      const hw = p.w / 2 + 0.6
      const hd = p.d / 2 + 0.6
      if (Math.abs(x - p.x) <= hw && Math.abs(z - p.z) <= hd) {
        if (hintY !== undefined) {
          const diff = Math.abs(p.y - hintY)
          if (diff < bestDiff && p.y <= hintY + 2) {
            bestDiff = diff
            bestY = p.y
          }
        } else if (p.y > bestY) {
          bestY = p.y
        }
      }
    }
    return bestY
  }

  function teleportTo(x, y, z, yaw) {
    recovery.clearFlight()
    player.vx = player.vy = player.vz = 0
    player.crash = null
    player.swimming = false
    player.ground = null
    player.wall = null
    player.climb = null
    player.pivot = null
    player.chain = 0
    pos.set(x, y, z)
    player.camY = player.apex = y
    player.safe = { x, y, z, surface: null }
    if (yaw !== undefined) player.yaw = yaw
    resume()
  }

  function teleportToPortal() {
    if (session.mode) return false
    const [px, py, pz] = portals[region.worldIndex]
    const tx = px + 7.2
    const tz = pz
    const ty = Math.max(surface.height(tx, tz), py) + 0.4
    const yaw = Math.atan2(tx - px, tz - pz)
    teleportTo(tx, ty, tz, yaw)
    return true
  }

  function teleportNearTarget(targetPos) {
    const px = targetPos.x
    const py = targetPos.y
    const pz = targetPos.z
    // Pick a nearby offset that shares a supporting platform when possible.
    let chosen = null
    for (const [dx, dz] of [
      [0, 4.2],
      [4.2, 0],
      [0, -4.2],
      [-4.2, 0],
      [3.2, 3.2],
      [-3.2, -3.2],
    ]) {
      const cx = px + dx
      const cz = pz + dz
      const cy = findSafeGroundY(cx, cz, py - 1)
      if (Math.abs(cy - (py - 1.13)) < 3.5) {
        chosen = [cx, cy + 0.25, cz]
        break
      }
    }
    if (!chosen) {
      const cx = px
      const cz = pz + 4.2
      const cy = Math.max(surface.height(cx, cz), py - 1.1)
      chosen = [cx, cy + 0.25, cz]
    }
    const yaw = Math.atan2(chosen[0] - px, chosen[2] - pz)
    teleportTo(chosen[0], chosen[1], chosen[2], yaw)
  }

  function teleportToNearestCollectible() {
    const remaining = rings.filter((r) => r.visible)
    if (!remaining.length) return false
    let closest = remaining[0]
    let bestDist = pos.distanceToSquared(closest.position)
    for (const r of remaining) {
      const d = pos.distanceToSquared(r.position)
      if (d < bestDist) {
        bestDist = d
        closest = r
      }
    }
    teleportNearTarget(closest.position)
    return true
  }

  function teleportToNearestPuzzlePiece() {
    if (session.mode) return false
    const remaining = tide.items.filter((o) => o.piece && o.root.visible)
    if (!remaining.length) return false
    let closest = remaining[0]
    let bestDist = pos.distanceToSquared(closest.root.position)
    for (const o of remaining) {
      const d = pos.distanceToSquared(o.root.position)
      if (d < bestDist) {
        bestDist = d
        closest = o
      }
    }
    teleportNearTarget(closest.root.position)
    return true
  }

  function getCurrentWorldLandmarks() {
    if (session.mode) return []
    const list =
      region.worldIndex === 0
        ? collections.areas
        : region.worldIndex === 1
          ? collections.coinAreas.slice(0, -1)
          : collections.sliceAreas.slice(0, -1)
    return list.map((a) => ({ name: a.name, x: a.x, z: a.z, color: a.color }))
  }

  function teleportToLandmark(landmark) {
    if (!landmark || session.mode) return false
    const y = findSafeGroundY(landmark.x, landmark.z) + 0.5
    teleportTo(landmark.x, y, landmark.z)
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
      const keys = Object.keys(localStorage)
        .filter((k) => STORAGE_PREFIXES.some((p) => k.startsWith(p)))
        .sort()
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
      if (STORAGE_PREFIXES.some((p) => key.startsWith(p))) localStorage.removeItem(key)
    }
    for (const [key, value] of Object.entries(parsed)) {
      if (STORAGE_PREFIXES.some((p) => key.startsWith(p)) && value !== null) {
        localStorage.setItem(key, String(value))
      }
    }
  }

  function hardWipeAllStorage() {
    try {
      for (const key of Object.keys(localStorage)) {
        if (STORAGE_PREFIXES.some((p) => key.startsWith(p))) localStorage.removeItem(key)
      }
    } catch {}
  }

  function getSnapshot() {
    captureHighlandCatalog()
    return {
      mode: session.mode,
      worldIndex: region.worldIndex,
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
      stack: [...abilities.stack],
      journey: journey.state,
      lessons: readLessons(),
      autoRun: controls.autoRun,
      clearedCount: order.filter((id) => best(id) > 0).length,
      highlandCatalogReady: !!highlandCatalog,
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
    teleportToPortal,
    teleportToNearestCollectible,
    teleportToNearestPuzzlePiece,
    getCurrentWorldLandmarks,
    teleportToLandmark,
    applyPreset,
    exportSaveJson,
    importSaveJson,
    hardWipeAllStorage,
    getSnapshot,
    refreshCurrentWorldCollectibles,
  }
}
