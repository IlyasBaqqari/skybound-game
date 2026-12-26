import * as T from 'three'

// Pieces that share a group are held as one. The group itself is never stored,
// only its id on each piece, so it can't get out of step with them.
export function createGroups({ getDraft, height }) {
  const members = (id) => (id ? getDraft().objects.filter((o) => o.group === id) : [])
  const { degToRad, radToDeg } = T.MathUtils

  function titleOf(list) {
    const names = new Set(list.map((o) => o.name.replace(/ \d+$/, '')))
    return (names.size === 1 ? [...names][0] : 'Mixed group') + ' × ' + list.length
  }
  // A box around the pieces, standing on the lowest one.
  function get(id) {
    const list = members(id)
    if (!list.length) return null
    const box = new T.Box3()
    for (const { x, y, z, w, h, d } of list) {
      const r = Math.max(w, d) / 2
      box.expandByPoint(new T.Vector3(x - r, y, z - r))
      box.expandByPoint(new T.Vector3(x + r, y + h, z + r))
    }
    const { min, max } = box
    return {
      id,
      kind: 'Group',
      name: titleOf(list),
      x: (min.x + max.x) / 2,
      y: min.y,
      z: (min.z + max.z) / 2,
      w: max.x - min.x,
      h: max.y - min.y,
      d: max.z - min.z,
      pitch: 0,
      yaw: 0,
      roll: 0,
      solid: false,
    }
  }
  // Remember where everything stood before a move, turn or stretch.
  function grab(group) {
    return {
      from: { ...group },
      list: members(group.id).map((o) => {
        const ground = height(o.x, o.z)
        return {
          o,
          x: o.x,
          y: o.y,
          z: o.z,
          w: o.w,
          h: o.h,
          d: o.d,
          yaw: o.yaw ?? 0,
          // How far above the ground it stood, for those that stood on it.
          lift: Math.abs(o.y - ground) < 0.4 ? o.y - ground : null,
        }
      }),
    }
  }
  function carry({ from, list }, to, follow) {
    const turn = degToRad(to.yaw - from.yaw),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      across = to.w / from.w,
      along = to.d / from.d,
      moved = to.x !== from.x || to.z !== from.z || turn || across !== 1 || along !== 1
    for (const { o, x, y, z, yaw, lift } of list) {
      const dx = (x - from.x) * across,
        dz = (z - from.z) * along
      o.x = to.x + dx * cos + dz * sin
      o.z = to.z - dx * sin + dz * cos
      const ground = follow && moved && lift !== null ? height(o.x, o.z) + lift : y
      o.y = (Number.isFinite(ground) ? ground : y) + to.y - from.y
      o.yaw = turn ? yaw + radToDeg(turn) : yaw
    }
  }
  return { members, titleOf, get, grab, carry }
}

const TRIES = 14
// Spots around a point, none closer than asked. Gives up on ones that don't fit.
export function scatterSpots({ count, radius, apart, snap, allowed }, centre) {
  const cell = Math.max(apart, 0.5),
    taken = new Map(),
    spots = []
  const key = (x, z) => Math.floor(x / cell) + ':' + Math.floor(z / cell)
  const crowded = (x, z) => {
    if (!apart) return false
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const p of taken.get(key(x + i * cell, z + j * cell)) ?? [])
          if (Math.hypot(p.x - x, p.z - z) < apart) return true
    return false
  }
  let misses = 0
  while (spots.length < count && misses < count * TRIES) {
    const first = !spots.length && !misses,
      angle = Math.random() * Math.PI * 2,
      r = first ? 0 : Math.sqrt(Math.random()) * radius
    let x = centre.x + Math.cos(angle) * r,
      z = centre.z + Math.sin(angle) * r
    if (snap) {
      x = Math.round(x / snap) * snap
      z = Math.round(z / snap) * snap
    }
    if (crowded(x, z) || !allowed(x, z)) {
      misses++
      continue
    }
    const at = key(x, z)
    if (!taken.has(at)) taken.set(at, [])
    taken.get(at).push({ x, z })
    spots.push({ x, z })
  }
  return spots
}
