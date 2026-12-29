import { levelKey, medals, order, sets } from '../levels/campaign.js'
import { hasLesson } from '../levels/lessons.js'
import { contains } from '../worlds/shared/areas.js'
import { legacyCount, worlds } from '../worlds/registry.js'
import { progressKey, recordKey } from '../worlds/format/progress.js'
import { sliceSlotCost } from '../player/abilities.js'
import { equipmentKey } from '../player/equipment.js'
import { badgesKey } from '../player/badges.js'
import { SAVE_VERSION, autoRunKey, isChoice, isGameKey, versionKey } from '../core/save.js'
import { backup, readSave, writeSave } from './backup.js'

const WARDROBE = 'skybound-highland-outfits-v1'
const JOURNEY = 'skybound-onboarding-v1'
const LESSONS = 'skybound-lessons-1'
const CURRENCIES = ['rings', 'coins', 'slices']
export const lessonIds = order.filter(hasLesson)

const parse = (text, fallback) => {
  try {
    return JSON.parse(text) ?? fallback
  } catch {
    return fallback
  }
}
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v)
// What the game expects to find under its structured keys.
const SHAPES = {
  [WARDROBE]: (v) => isObject(v) && CURRENCIES.every((k) => !(k in v) || Array.isArray(v[k])),
  [JOURNEY]: isObject,
  [LESSONS]: Array.isArray,
}
const isRecord = (key) =>
  /^(valley-|skybound-(rift|isles)-(run|flight)-)/.test(key) ||
  worlds.slice(legacyCount).some(({ id }) => key.startsWith(recordKey(id, '')))

// Edits collect in a draft. Apply writes them together, then the page reloads
// so the game reads the new save the way a player's browser would.
export function createSaveEditor({ session, region, rings, collections, tide, build, menu }) {
  const draft = new Map()
  const stored = (key) => localStorage.getItem(key)
  const get = (key) => (draft.has(key) ? draft.get(key) : stored(key))
  function set(key, value) {
    if (value === stored(key)) draft.delete(key)
    else draft.set(key, value)
  }
  const wardrobe = () => {
    const kept = parse(get(WARDROBE), {})
    const data = isObject(kept) ? kept : {}
    for (const name of CURRENCIES) if (!Array.isArray(data[name])) data[name] = []
    return data
  }
  const setWardrobe = (patch) => set(WARDROBE, JSON.stringify({ ...wardrobe(), ...patch }))

  // Highland ring IDs come from their positions, so they need a built world.
  let highland = null
  function captureHighland() {
    if (highland || session.mode || region.worldIndex || !rings.length) return
    highland = [...collections.areas, collections.trails].map((area, index) => ({
      index,
      name: area.name,
      color: area.color,
      // Studio groups rings by its own areas, and keeps the original here.
      ids: rings.filter((r) => (r.sourceArea ?? r.area) === area).map((r) => r.ringId),
    }))
  }
  // Only needed when the tools open during training, before Highland exists.
  // Building it restarts the level, so this says whether that happened.
  function ensureHighland() {
    captureHighland()
    if (highland) return false
    const { mode } = session
    const world = region.selectedWorld
    region.selectedWorld = 0
    build(0)
    captureHighland()
    region.selectedWorld = world
    build(mode)
    menu()
    return true
  }
  // World files keep their own saves, listing the ids that were found.
  const isFile = (world) => world >= legacyCount
  const fileKey = (world) => progressKey(worlds[world].id)
  const fileSave = (world) => ({ found: [], pieces: [], ...parse(get(fileKey(world)), {}) })
  const setFile = (world, patch) => {
    const saved = { ...fileSave(world), ...patch }
    set(fileKey(world), saved.found.length + saved.pieces.length ? JSON.stringify(saved) : null)
  }
  const collected = (world) =>
    isFile(world) ? fileSave(world).found : wardrobe()[CURRENCIES[world]]
  const setCollected = (world, ids) =>
    isFile(world) ? setFile(world, { found: ids }) : setWardrobe({ [CURRENCIES[world]]: ids })
  // Where places overlap, the one listed last wins, as in the game.
  function fileCatalog({ file }) {
    const places = (file.places ?? []).map(({ name, color, shape, at, size }, index) => ({
      index,
      name,
      color,
      ids: [],
      zone: { shape, x: at[0], y: at[1], z: at[2], w: size[0], h: size[1], d: size[2] },
    }))
    const rest = { index: places.length, name: 'Open ground', color: '#ffbb00', ids: [] }
    for (const { id, at } of file.collectibles ?? []) {
      const point = { x: at[0], y: at[1], z: at[2] }
      ;(places.findLast((a) => contains(a.zone, point)) ?? rest).ids.push(id)
    }
    return [...places, rest]
  }
  function catalog(world) {
    if (isFile(world)) return fileCatalog(worlds[world])
    if (!world) {
      ensureHighland()
      return highland
    }
    const areas = world === 1 ? collections.coinAreas : collections.sliceAreas
    return areas.map(({ index, name, color, total }) => ({
      index,
      name,
      color,
      ids: Array.from({ length: total }, (_, n) => index + ':' + n),
    }))
  }

  function areaStats(world) {
    const owned = new Set(collected(world))
    return catalog(world).map(({ index, name, color, ids }) => ({
      index,
      name,
      color,
      total: ids.length,
      found: ids.filter((id) => owned.has(id)).length,
    }))
  }
  function setCount(world, count) {
    const target = Math.max(0, Math.min(worlds[world].total, Math.round(count) || 0))
    const all = catalog(world).flatMap((a) => a.ids)
    const known = new Set(all)
    const ids = new Set(collected(world).filter((id) => known.has(id)))
    for (const id of all) if (ids.size < target) ids.add(id)
    setCollected(world, [...ids].slice(0, target))
  }
  function setAreaCount(world, index, count) {
    const area = catalog(world).find((a) => a.index === index)
    const own = new Set(area.ids)
    const kept = collected(world).filter((id) => !own.has(id))
    setCollected(world, [...kept, ...area.ids.slice(0, Math.max(0, count))])
  }

  // Which pieces are held, one bit each in the order the world lists them.
  const pieceIds = (world) => (worlds[world].file.puzzle?.pieces ?? []).map((p) => p.id)
  function bits(world) {
    if (!isFile(world)) return Number(get(tide.stats[world].key)) || 0
    const { pieces } = fileSave(world)
    return pieceIds(world).reduce((all, id, i) => all | (Number(pieces.includes(id)) << i), 0)
  }
  function setBits(world, value) {
    if (!isFile(world)) return set(tide.stats[world].key, value ? String(value) : null)
    setFile(world, { pieces: pieceIds(world).filter((_, i) => value & (1 << i)) })
  }
  const setPuzzleCount = (world, count) => setBits(world, (1 << count) - 1)
  const togglePiece = (world, piece) => setBits(world, bits(world) ^ (1 << piece))

  const best = (id) => Math.max(0, Number(get(levelKey(id))) || 0)
  function setTime(id, seconds) {
    const time = Number(seconds)
    set(levelKey(id), time > 0 && Number.isFinite(time) ? String(Math.max(0.001, time)) : null)
  }
  const setCleared = (id, cleared, time = 42) => setTime(id, cleared ? best(id) || time : 0)
  function setSetCleared(index, mode) {
    const { ids } = sets[index]
    ids.forEach((id, i) =>
      setCleared(id, mode === 'all' || (mode === 'exceptLast' && i < ids.length - 1), 35 + i * 7),
    )
  }

  const journey = () => ({ phase: 'welcome', seen: 0, ...parse(get(JOURNEY), {}) })
  const setJourney = (patch) => set(JOURNEY, JSON.stringify({ ...journey(), ...patch }))
  const lessons = () => parse(get(LESSONS), [])
  const setLessons = (ids) => set(LESSONS, ids.length ? JSON.stringify(ids) : null)

  // The version stays, or the next load would reset the new save too.
  function clear(match = () => true) {
    for (const key of new Set([...Object.keys(readSave()), ...draft.keys()]))
      if (key !== versionKey && match(key)) set(key, null)
  }

  // Work out a preset's whole save. Auto-run is a control choice, so it stays.
  function loadPreset(preset) {
    const pick = (world, count, areas) => {
      const list = count || areas ? catalog(world) : []
      if (!areas) return list.flatMap((a) => a.ids).slice(0, count)
      return list.flatMap(({ name, ids }) => {
        const wanted = areas[name] ?? 0
        return ids.slice(0, wanted === 'all' ? ids.length : wanted === 'all-1' ? -1 : wanted)
      })
    }
    const saved = {
      rings: pick(0, preset.rings, preset.ringAreas),
      coins: pick(1, preset.coins),
      slices: pick(2, preset.slices),
      look: preset.look ?? 0,
      gear: preset.gear ?? undefined,
    }
    clear((key) => !isChoice(key))
    set(WARDROBE, JSON.stringify(saved))
    const owned = preset.kit ?? []
    if (owned.length) set(equipmentKey, JSON.stringify({ owned, selected: owned.at(-1) }))
    preset.clearedLevels.forEach((id, i) => setTime(id, 32 + (i % 9) * 4.5))
    const read = preset.lessons
    setLessons(read === 'all' ? lessonIds : read === 'none' ? [] : read)
    preset.puzzles.forEach((count, world) => {
      const { total } = tide.stats[world]
      setPuzzleCount(world, count === 'all' ? total : count === 'all-1' ? total - 1 : count)
    })
    set(JOURNEY, JSON.stringify({ phase: preset.phase, seen: preset.seen }))
  }

  function exportJson() {
    const save = { ...readSave(), ...Object.fromEntries(draft) }
    for (const key of Object.keys(save)) if (save[key] === null) delete save[key]
    return JSON.stringify(save, null, 2)
  }
  function importJson(text) {
    const next = JSON.parse(text)
    if (!next || typeof next !== 'object' || Array.isArray(next))
      throw Error('expected an object of save keys')
    const entries = Object.entries(next)
    if (!entries.length) throw Error('the save is empty. Use Wipe to start fresh')
    for (const [key, value] of entries) {
      if (!isGameKey(key)) throw Error('"' + key + '" is not a Skybound save key')
      if (!['string', 'number'].includes(typeof value)) throw Error('"' + key + '" must be text')
      if (SHAPES[key] && !SHAPES[key](JSON.parse(value)))
        throw Error('"' + key + '" has the wrong kind of value')
    }
    if (String(next[versionKey]) !== SAVE_VERSION)
      throw Error('"' + versionKey + '" must be ' + SAVE_VERSION)
    clear()
    for (const [key, value] of entries) set(key, String(value))
  }

  function apply() {
    backup.protect()
    writeSave(JSON.parse(exportJson()))
    draft.clear()
  }

  // Studio plays with a finished save. Returns whether one had to be written.
  function finish(preset) {
    const finished = () => {
      const { counts, slots, cleared } = snapshot()
      return (
        journey().phase === 'ready' &&
        slots === 3 &&
        cleared === medals.length &&
        worlds.slice(0, legacyCount).every(({ goal }, i) => counts[i] >= goal) &&
        preset.kit.every((id) => parse(get(equipmentKey), {}).owned?.includes(id))
      )
    }
    if (finished()) return false
    loadPreset(preset)
    const ready = finished()
    if (ready) adopt()
    draft.clear()
    return ready
  }
  function adopt() {
    writeSave(JSON.parse(exportJson()))
    backup.adopt()
  }
  // Or with one the owner put together from a preset. Badges and gear can change at any time,
  // but the rest is only read as the page loads. Returns whether any of that changed.
  function start(preset, { powers, slot, gear }) {
    const reached = () => {
        const saved = wardrobe()
        return JSON.stringify([
          CURRENCIES.map((name) => [...(saved[name] ?? [])].sort()),
          tide.stats.map((_, world) => bits(world)),
          medals.map((m) => best(m.id) > 0),
          journey().phase,
        ])
      },
      before = reached()
    // Tours and first visits would get in the way of a test.
    loadPreset({ ...preset, kit: gear, phase: 'ready', seen: 7 })
    tide.stats.forEach(({ kind, total }, world) => setPuzzleCount(world, powers[kind] ? total : 0))
    const { slices } = wardrobe()
    if (slot !== slices.length >= sliceSlotCost) setCount(2, slot ? sliceSlotCost : 0)
    const levels = Object.entries(powers).filter(([, level]) => level > 1)
    set(badgesKey, levels.length ? JSON.stringify(Object.fromEntries(levels)) : null)
    const moved = reached() !== before
    if (moved) adopt()
    draft.clear()
    return moved
  }

  function snapshot() {
    const data = wardrobe()
    const counts = worlds.map((_, world) => collected(world).length)
    const filed = worlds.slice(legacyCount).map(({ name, file }) => ({
      power: file.puzzle?.name ?? 'No puzzle',
      place: name,
      total: file.puzzle?.pieces?.length ?? 0,
    }))
    const puzzles = [...tide.stats, ...filed].map(({ power, place, total }, world) => {
      const owned = bits(world)
      const count = owned.toString(2).split('1').length - 1
      return { power, place, total, bits: owned, count }
    })
    const solved = puzzles.filter((p, i) => i < legacyCount && p.count === p.total).length
    return {
      counts,
      puzzles,
      solved,
      slots: Number(solved >= 1) + Number(solved >= 3) + Number(counts[2] >= sliceSlotCost),
      look: data.look ?? 0,
      gear: data.gear ?? null,
      journey: journey(),
      lessons: lessons(),
      autoRun: get(autoRunKey) === 'on',
      cleared: medals.filter((m) => best(m.id) > 0).length,
    }
  }

  return {
    captureHighland,
    ensureHighland,
    areaStats,
    setCount,
    setAreaCount,
    togglePiece,
    setPuzzleCount,
    best,
    setTime,
    setCleared,
    setSetCleared,
    setJourney,
    setLessons,
    setAutoRun: (on) => set(autoRunKey, on ? 'on' : 'off'),
    setCosmetics: (patch) => setWardrobe(patch),
    clearRecords: () => clear(isRecord),
    wipe: () => clear(),
    loadPreset,
    exportJson,
    importJson,
    apply,
    finish,
    start,
    snapshot,
    discard: () => draft.clear(),
    get changes() {
      return draft.size
    },
  }
}
