import * as T from 'three'
import { worlds } from '../worlds/registry.js'
import { crateName, flagsFor, print, read, write } from '../worlds/format/format.js'
import { levelFrame, readLevel } from '../levels/edits.js'
import { variant } from './assets.js'
import { editMatrix, fixed, matchEdits, worldEdits } from '../worlds/shared/edits.js'

const rounded = (values, places) => values.map((v) => +v.toFixed(places) || 0)
// The name of an original, which for a crate says what it gives now.
const nameOf = (b, item) =>
  item === b.item ? b.name : b.name.replace(crateName(b.item), crateName(item))
const spot = (o) => o.at ?? o.to,
  place = (o) => o.type + ' ' + spot(o).join()

// Turn a draft's changes to original objects into edits the game can apply. In a level the
// pieces placed with them are saved too, so nothing has to wait for those.
function toEdits(native, draft, level, goal) {
  const edits = [],
    skipped = []
  for (const o of Object.values(draft.edits)) {
    const r = native.entries.get(o.id)
    const skip = (reason) => skipped.push({ name: o.name, reason })
    if (!r) {
      skip(
        level
          ? 'It is now part of the platform it stands on, or is no longer in the level'
          : 'This object is no longer in the world',
      )
      continue
    }
    const b = native.describe(r)
    const same = ['x', 'y', 'z', 'w', 'h', 'd'].every((k) => Math.abs(o[k] - b[k]) < 0.0005)
    const turn = rounded([o.pitch || 0, o.yaw || 0, o.roll || 0], 2)
    const turned = turn.some((n) => n % 360)
    const bare = o.hideMarks && !o.removed
    if (bare && !level) skip('Hidden markings stay in Studio')
    // Only what differs from how it was built.
    const flags = flagsFor(b.kind).filter((flag) => (o[flag] ?? b[flag]) !== b[flag])
    const swapped = o.item !== b.item
    if (same && !turned && !o.removed && !flags.length && !swapped && !(bare && level)) continue
    const reason = r.fixed
      ? 'Ramps and curved walls have to stay as they were built'
      : fixed(r.type, level)
    if (reason) {
      skip(reason)
      continue
    }
    // Removing an original without its Studio replacement would leave a gap.
    if (
      !level &&
      o.removed &&
      draft.objects.some((p) => p.kind === 'Platform' && p.name === o.name)
    ) {
      skip('Its replacement platform stays in Studio, so the original does too')
      continue
    }
    if (
      level &&
      o.removed &&
      goal &&
      [r.p, r.gate].includes(goal) &&
      !draft.objects.some((p) => p.style === 'finish')
    ) {
      skip('A level needs a finish. Place another and save again to take this one away')
      continue
    }
    const origin = native.pieces.origin(r)
    const usual = nameOf(b, o.item)
    const edit = {
      type: r.type,
      name: o.name === usual ? usual.split(' · ').slice(0, -1).join(' · ') : o.name,
      at: rounded(origin.toArray(), 3),
    }
    if (o.removed) edit.removed = true
    else {
      edit.to = rounded(origin.clone().applyMatrix4(native.matrixFor(o, b)).toArray(), 3)
      const scale = rounded([o.w / b.w, o.h / b.h, o.d / b.d], 4)
      if (scale.some((n) => n !== 1)) edit.scale = scale
      if (turned) edit.turn = turn
      for (const flag of flags) edit[flag] = o[flag]
      if (swapped) edit.item = o.item
      if (bare) edit.hideMarks = true
    }
    edits.push(edit)
  }
  for (const o of level ? [] : draft.objects)
    if (o.kind === 'Gear crate')
      edits.push({
        type: 'gear crate',
        name: o.name,
        added: true,
        to: rounded([o.x, o.y, o.z], 3),
        item: o.item,
      })
  const found = matchEdits(native.pieces, edits, level)
  for (const { edit, reason } of found.skipped) skipped.push({ name: edit.name, reason })
  return {
    edits: [...found.matches.map((m) => m.edit), ...found.added].sort(
      (a, b) => a.type.localeCompare(b.type) || spot(a)[0] - spot(b)[0] || spot(a)[2] - spot(b)[2],
    ),
    skipped,
  }
}

// Start a new draft from what the game already uses.
export function fromEdits(native, list, level) {
  const { matches, added, skipped } = matchEdits(native.pieces, list, level),
    edits = {}
  for (const { edit, piece } of matches) {
    const o = { ...native.describe(piece) }
    if (edit.hideMarks) o.hideMarks = true
    if (edit.removed) o.removed = true
    else {
      const { matrix, scale } = editMatrix(native.pieces.origin(piece), edit),
        [pitch, yaw, roll] = edit.turn ?? [0, 0, 0]
      Object.assign(o, new T.Vector3(o.x, o.y, o.z).applyMatrix4(matrix))
      Object.assign(o, { w: o.w * scale.x, h: o.h * scale.y, d: o.d * scale.z, pitch, yaw, roll })
      for (const flag of flagsFor(o.kind)) o[flag] = edit[flag] ?? o[flag]
      if (edit.item) {
        o.name = nameOf(o, edit.item)
        o.item = edit.item
      }
    }
    edits[o.id] = o
  }
  const objects = added.map(({ name, item, to: [x, y, z] }) => ({
    ...variant('Gear crate'),
    id: crypto.randomUUID(),
    name: name ?? crateName(item),
    item,
    x,
    y,
    z,
    yaw: 0,
  }))
  return { edits, objects, skipped }
}

export async function publish(native, draft, world) {
  const { edits, skipped } = toEdits(native, draft),
    kept = new Set(edits.map(place)),
    dropped = (worldEdits[world].edits ?? []).filter((e) => !e.added && !kept.has(place(e)))
  const response = await fetch('/__studio/edits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file: worlds[world].id, edits }),
  })
  if (!response.ok) throw Error((await response.text()) || 'Could not write the file')
  worldEdits[world].edits = edits
  return { edits, skipped, dropped }
}

// An original level's file: what changed on its own pieces, and everything placed with them.
// There is no text when nothing has changed. `goal` is the level's own finish.
export function levelText(native, draft, level, goal) {
  const { edits, skipped } = toEdits(native, draft, level, goal),
    copies = draft.objects.filter((o) => o.kind === 'Replica'),
    frame = read(levelFrame(level)),
    usual = write(frame),
    file = write({
      ...frame,
      ...draft,
      world: frame.world,
      objects: draft.objects.filter((o) => o.kind !== 'Replica'),
      edits: {},
      changes: [],
    }),
    added = {}
  // Music and what the player is given have files of their own.
  for (const key in file)
    if (key !== 'music' && JSON.stringify(file[key]) !== JSON.stringify(usual[key]))
      added[key] = file[key]
  // Copies of the same piece share its triangles.
  const models = new Map()
  for (const { model } of copies) {
    const key = JSON.stringify(model)
    if (!models.has(key)) models.set(key, { name: 'm' + (models.size + 1), model })
  }
  const whole = {
    edits,
    ...added,
    copies: copies.map((o) => ({
      id: o.id,
      name: o.name,
      group: o.group,
      at: rounded([o.x, o.y, o.z], 3),
      size: rounded([o.w, o.h, o.d], 3),
      turn: o.pitch || o.yaw || o.roll ? rounded([o.pitch ?? 0, o.yaw, o.roll ?? 0], 3) : undefined,
      solid: o.solid,
      model: models.get(JSON.stringify(o.model)).name,
    })),
    models: models.size
      ? Object.fromEntries([...models.values()].map(({ name, model }) => [name, model]))
      : undefined,
  }
  const text = print(whole)
  if (!Object.keys(JSON.parse(text)).length) return { text: null, skipped }
  // Read it back first, so a broken one never reaches the disk.
  readLevel(level, JSON.parse(text))
  return { text, skipped }
}
