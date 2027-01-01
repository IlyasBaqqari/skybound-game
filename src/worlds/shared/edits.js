import * as T from 'three'
import highland from '../edits/highland-park.json'
import rift from '../edits/saffron-rift.json'
import isles from '../edits/solara-isles.json'
import { angles, createPieces } from './pieces.js'
import { flagsOf, flagsValid } from '../format/format.js'
import { items } from '../../player/equipment.js'
import { levelEdits, readLevel } from '../../levels/edits.js'

// Changes to original objects, exported from Studio. One file for each world.
export const worldEdits = [highland, rift, isles]

const triple = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite)

// Why an object can't be edited here, if it can't. Anything in a level can.
export function fixed(type, level) {
  if (level) return
  if (type === 'collectible') return 'Collectibles are not included yet'
  if (type === 'puzzle piece') return 'Puzzle pieces are not included yet'
  if (type === 'start platform' || type === 'portal platform')
    return 'The game needs this in its original place'
}

// Find each edit's object by type and original position, never by build order.
// Anything but one match is skipped, so an edit can't land on the wrong object.
export function matchEdits(pieces, edits, level) {
  const matches = [],
    added = [],
    skipped = [],
    used = new Set()
  if (!Array.isArray(edits))
    return { matches, added, skipped: [{ reason: 'This file is not valid' }] }
  for (const edit of edits) {
    const reason = check(edit)
    if (reason) skipped.push({ edit, reason })
  }
  function check(edit) {
    const { type, at, to, scale, turn, removed, item } = edit ?? {}
    if (fixed(type, level)) return fixed(type, level)
    const known = Object.hasOwn(items, item ?? 'glider')
    // Crates are the one thing that can be new, so there is nothing to find.
    if (edit?.added) {
      if (type !== 'gear crate' || !item || !known || !triple(to)) return 'This edit is not valid'
      added.push(edit)
      return
    }
    if (
      typeof type !== 'string' ||
      !triple(at) ||
      !(removed === true || triple(to)) ||
      !(scale === undefined || (triple(scale) && scale.every((n) => n > 0))) ||
      !(turn === undefined || triple(turn)) ||
      !known ||
      !flagsValid(edit)
    )
      return 'This edit is not valid'
    const spot = new T.Vector3(...at),
      found = [...pieces.entries.values()].filter(
        (r) => r.type === type && pieces.origin(r).distanceTo(spot) < 0.02,
      )
    if (!found.length) return 'No ' + type + ' was built there'
    if (found.length > 1) return found.length + ' matching objects were built there'
    if (used.has(found[0])) return 'Another edit already changes this object'
    used.add(found[0])
    matches.push({ edit, piece: found[0] })
  }
  return { matches, added, skipped }
}

export function editMatrix(origin, { to, scale = [1, 1, 1], turn = [0, 0, 0] }) {
  const [pitch, yaw, roll] = turn,
    size = new T.Vector3(...scale),
    rotation = angles({ pitch, yaw, roll })
  const matrix = new T.Matrix4()
    .compose(new T.Vector3(...to), new T.Quaternion().setFromEuler(rotation), size)
    .multiply(new T.Matrix4().makeTranslation(-origin.x, -origin.y, -origin.z))
  return { matrix, scale: size, turn: rotation }
}

export function createWorldEdits({
  region,
  collision,
  navigation,
  rings,
  collectible,
  fileWorlds,
  ...scene
}) {
  const { race } = scene
  const pieces = createPieces(scene)
  const current = (level) =>
    level ? (levelEdits[level]?.edits ?? []) : (worldEdits[region.worldIndex]?.edits ?? [])
  let extra = null

  // A level's own sky, light and sounds, before they are set up.
  function select(level) {
    extra = level && levelEdits[level] ? readLevel(level) : null
    if (!extra) return
    const { sky, light, ambience, pickup } = extra
    Object.assign(region, { sky, light, mist: light.mist, ambience, pickup })
  }

  // Listen to the builders only when there is something to change.
  function begin(level) {
    pieces.watch(current(level)?.length !== 0)
  }
  // Runs on the finished world, so building stays the same and collectibles
  // already have their positions and order.
  function apply(level) {
    const edits = current(level)
    if (edits?.length === 0) {
      if (extra) {
        extend()
        refresh(level)
      }
      return
    }
    pieces.capture()
    pieces.capturePickups(level)
    if (level) rings.forEach((r, i) => pieces.register('collectible:' + i, 'collectible', r))
    const { matches, added, skipped } = matchEdits(pieces, edits, level)
    for (const { edit, piece } of matches) {
      const origin = pieces.origin(piece)
      pieces.place(piece, {
        ...editMatrix(origin, { ...edit, to: edit.to ?? origin.toArray() }),
        removed: edit.removed,
        hideMarks: edit.hideMarks,
        flags: piece.flags && flagsOf({ ...piece.flags, ...edit }),
        item: edit.item,
      })
    }
    for (const { item, to } of added) scene.finds.add({ item, x: to[0], y: to[1], z: to[2] })
    if (level) {
      pieces.steer()
      const left = rings.filter((r) => r.position.y > -9999)
      rings.splice(0, rings.length, ...left)
    }
    if (extra) extend()
    pieces.watch(false)
    pieces.release()
    refresh(level)
    if (skipped.length)
      console.warn(
        'Skybound skipped ' + skipped.length + ' of ' + edits.length + ' world edits',
        skipped,
      )
  }
  // What is new in a level, rather than moved.
  function extend() {
    const { objects, oob } = extra,
      of = (kind) => objects.filter((o) => o.kind === kind)
    fileWorlds().extend(extra)
    for (const o of of('Collectible')) collectible(o.x, o.y, o.z)
    for (const o of of('Gear crate')) scene.finds.add(o)
    race.added = of('Platform').filter((o) => ['check', 'finish'].includes(o.style))
    race.bounds = oob
    const [o] = of('Start')
    if (o)
      race.start = {
        ...race.start,
        x: o.x,
        y: o.y,
        z: o.z,
        heading: T.MathUtils.degToRad(o.yaw),
        facing: true,
      }
  }
  function refresh(level) {
    collision.indexPlatforms()
    navigation.refreshAtlas(level)
  }
  return { select, begin, apply }
}
