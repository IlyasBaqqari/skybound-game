import * as T from 'three'

// Pieces that share a group are held as one. The group itself is never stored,
// only its id on each piece, so it can't get out of step with them.
// Several pieces that are only picked together, for now, have the id `*`.
export function createGroups({ getDraft, height, picks = () => new Set() }) {
  const members = (id) =>
    id ? getDraft().objects.filter((o) => (id === '*' ? picks().has(o.id) : o.group === id)) : []
  const { degToRad, radToDeg } = T.MathUtils

  function titleOf(list) {
    const names = new Set(list.map((o) => o.name.replace(/ \d+$/, '')))
    if (names.size === 1) return [...names][0] + ' × ' + list.length
    // The biggest thing in it says the most about it.
    const { name } = list.reduce((a, b) => (b.w * b.d * b.h > a.w * a.d * a.h ? b : a))
    return name.replace(/ \d+$/, '') + ' and ' + (list.length - 1) + ' more'
  }
  // The name it was given, or one from a readable id such as `sky-island`.
  function nameOf(id, list = members(id)) {
    const own = getDraft().groups?.[id]
    if (own) return own
    // Ids that Studio made up say nothing: `group-k3f9`, `land-2`, or a long random one.
    if (id === '*' || /^(group|land)-|-(?=[a-z]*\d)[a-z0-9]{4}$|[0-9a-f]{12}$/.test(id))
      return titleOf(list)
    const words = id.replace(/-set$/, '').replace(/[-_]+/g, ' ')
    return words[0].toUpperCase() + words.slice(1)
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
      name: nameOf(id, list),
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
          // Land pieces keep their places in what they build together.
          lift: o.kind !== 'Land' && Math.abs(o.y - ground) < 0.4 ? o.y - ground : null,
        }
      }),
    }
  }
  function carry({ from, list }, to, follow) {
    // Land is one shape made of many, so stretching it stretches them all.
    const land = list.every(({ o }) => o.kind === 'Land'),
      tall = land ? to.h / from.h : 1
    const turn = degToRad(to.yaw - from.yaw),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      across = to.w / from.w,
      along = to.d / from.d,
      moved = to.x !== from.x || to.z !== from.z || turn || across !== 1 || along !== 1
    for (const { o, x, y, z, w, h, d, yaw, lift } of list) {
      const dx = (x - from.x) * across,
        dz = (z - from.z) * along
      o.x = to.x + dx * cos + dz * sin
      o.z = to.z - dx * sin + dz * cos
      const ground = follow && moved && lift !== null ? height(o.x, o.z) + lift : y
      o.y = land
        ? to.y + (y - from.y) * tall
        : (Number.isFinite(ground) ? ground : y) + to.y - from.y
      if (land) {
        const own = degToRad(yaw - from.yaw),
          [c, s] = [Math.cos(own), Math.sin(own)]
        o.w = w * Math.hypot(across * c, along * s)
        o.d = d * Math.hypot(across * s, along * c)
        o.h = h * tall
      }
      o.yaw = turn ? yaw + radToDeg(turn) : yaw
    }
  }
  return { members, titleOf, nameOf, get, grab, carry }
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
