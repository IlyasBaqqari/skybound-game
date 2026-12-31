import * as T from 'three'
import { editMatrix } from '../shared/edits.js'
import { carry } from './hitboxes.js'

// A seed of its own for each name, so what one part rolls never changes another.
function seedOf(name) {
  let n = 7
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 2147483646
  return n + 1
}

// Lets a world's code name the things it builds. Studio can then change one, and the
// change finds it again by that name, whatever else the code does since.
export function createParts({ geometry, blocks, platforms }, changes, editing) {
  const names = new Set()
  let open = null

  // Everything `build` adds belongs to the part. `anchor` is the middle of its base, and
  // it moves, turns and grows from there.
  function part(name, anchor, build) {
    if (typeof name !== 'string' || !name) throw Error('A part needs a name')
    if (open) throw Error('The part ' + name + ' is inside ' + open)
    if (names.has(name)) throw Error('Two parts are called ' + name)
    if (!Array.isArray(anchor) || anchor.length !== 3 || !anchor.every(Number.isFinite))
      throw Error('The part ' + name + ' needs an [x, y, z] anchor')
    names.add(name)
    const first = blocks.children.length,
      floor = platforms.length,
      seed = geometry.resetSeed(seedOf(name))
    open = name
    try {
      build()
    } finally {
      open = null
      geometry.resetSeed(seed)
    }
    // Studio keeps each part as it was built, and makes the changes itself.
    if (editing) {
      if (blocks.children.length > first)
        blocks.userData.linkPart?.(first, { anchor, name, solids: platforms.slice(floor) })
      return
    }
    const change = changes.find((c) => c.part === name)
    if (change) alter(change, anchor, blocks.children.slice(first), platforms.splice(floor))
  }
  function alter(change, anchor, children, solids) {
    if (change.removed) {
      for (const child of children) child.removeFromParent()
      return
    }
    const { matrix } = editMatrix(new T.Vector3(...anchor), { ...change, to: change.to ?? anchor })
    for (const child of children) {
      child.updateMatrix()
      child.matrix.premultiply(matrix)
      child.matrixAutoUpdate = false
    }
    for (const p of solids) platforms.push(carry(p, anchor, change))
  }
  // Changes to parts the code no longer builds.
  const unused = () => changes.filter((c) => !names.has(c.part))
  return { part, unused }
}
