import * as T from 'three'
import { worlds } from '../worlds/registry.js'
import { flagsFor } from '../worlds/format/format.js'
import { editMatrix, fixed, matchEdits, worldEdits } from '../worlds/shared/edits.js'

const rounded = (values, places) => values.map((v) => +v.toFixed(places) || 0)
const place = (o) => o.type + ' ' + o.at.join()

// Turn a draft's changes to original objects into edits the game can apply.
function toEdits(native, draft) {
  const edits = [],
    skipped = []
  for (const o of Object.values(draft.edits)) {
    const r = native.entries.get(o.id)
    const skip = (reason) => skipped.push({ name: o.name, reason })
    if (!r) {
      skip('This object is no longer in the world')
      continue
    }
    const b = native.describe(r)
    const same = ['x', 'y', 'z', 'w', 'h', 'd'].every((k) => Math.abs(o[k] - b[k]) < 0.0005)
    const turn = rounded([o.pitch || 0, o.yaw || 0, o.roll || 0], 2)
    const turned = turn.some((n) => n % 360)
    if (o.hideMarks && !o.removed) skip('Hidden markings stay in Studio')
    // Only what differs from how it was built.
    const flags = flagsFor(b.kind).filter((flag) => (o[flag] ?? b[flag]) !== b[flag])
    if (same && !turned && !o.removed && !flags.length) continue
    const reason = fixed(r.type)
    if (reason) {
      skip(reason)
      continue
    }
    // Removing an original without its Studio replacement would leave a gap.
    if (o.removed && draft.objects.some((p) => p.kind === 'Platform' && p.name === o.name)) {
      skip('Its replacement platform stays in Studio, so the original does too')
      continue
    }
    const origin = native.pieces.origin(r)
    const edit = {
      type: r.type,
      name: o.name === b.name ? b.name.split(' · ').slice(0, -1).join(' · ') : o.name,
      at: rounded(origin.toArray(), 3),
    }
    if (o.removed) edit.removed = true
    else {
      edit.to = rounded(origin.clone().applyMatrix4(native.matrixFor(o, b)).toArray(), 3)
      const scale = rounded([o.w / b.w, o.h / b.h, o.d / b.d], 4)
      if (scale.some((n) => n !== 1)) edit.scale = scale
      if (turned) edit.turn = turn
      for (const flag of flags) edit[flag] = o[flag]
    }
    edits.push(edit)
  }
  const found = matchEdits(native.pieces, edits)
  for (const { edit, reason } of found.skipped) skipped.push({ name: edit.name, reason })
  return {
    edits: found.matches
      .map((m) => m.edit)
      .sort((a, b) => a.type.localeCompare(b.type) || a.at[0] - b.at[0] || a.at[2] - b.at[2]),
    skipped,
  }
}

// Start a new draft from what the game already uses.
export function fromEdits(native, world) {
  const { matches, skipped } = matchEdits(native.pieces, worldEdits[world].edits),
    edits = {}
  for (const { edit, piece } of matches) {
    const o = { ...native.describe(piece) }
    if (edit.removed) o.removed = true
    else {
      const { matrix, scale } = editMatrix(native.pieces.origin(piece), edit),
        [pitch, yaw, roll] = edit.turn ?? [0, 0, 0]
      Object.assign(o, new T.Vector3(o.x, o.y, o.z).applyMatrix4(matrix))
      Object.assign(o, { w: o.w * scale.x, h: o.h * scale.y, d: o.d * scale.z, pitch, yaw, roll })
      for (const flag of flagsFor(o.kind)) o[flag] = edit[flag] ?? o[flag]
    }
    edits[o.id] = o
  }
  return { edits, skipped }
}

export async function publish(native, draft, world) {
  const { edits, skipped } = toEdits(native, draft),
    kept = new Set(edits.map(place)),
    dropped = (worldEdits[world].edits ?? []).filter((e) => !kept.has(place(e)))
  const response = await fetch('/__studio/edits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file: worlds[world].id, edits }),
  })
  if (!response.ok) throw Error((await response.text()) || 'Could not write the file')
  worldEdits[world].edits = edits
  return { edits, skipped, dropped }
}
