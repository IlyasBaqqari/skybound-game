import * as T from 'three'
import { lavaMaterial } from '../worlds/solara-isles/eruption.js'

// Same diagonal and six neighbours as the gameplay terrain. The candidate
// volume is the connected component below the selected surface elevation.
function triangle({ grid, axisIndex }, x, z) {
  const u = axisIndex(x, -164, 76),
    v = axisIndex(z, -320, -92)
  const i = Math.floor(u),
    j = Math.floor(v),
    k = i + j * grid.stride
  return [k + 1, k + grid.stride, u - i + v - j <= 1 ? k : k + grid.stride + 1]
}
function regionBelow(surface, seed, level) {
  const {
    grid: { stride: s, zGrid },
    heights,
  } = surface
  const stack = [seed],
    inside = new Set([seed])
  const offsets = [1, -1, s, -s, 1 - s, s - 1]
  while (stack.length) {
    const k = stack.pop()
    if (
      k % s === 0 ||
      k % s === s - 1 ||
      k < s ||
      k >= s * (zGrid.length - 1) ||
      inside.size > 18000
    )
      return null
    for (const d of offsets) {
      const n = k + d
      if (!inside.has(n) && heights[n] < level) {
        inside.add(n)
        stack.push(n)
      }
    }
  }
  return inside
}
export function basin(surface, p) {
  const {
    heights,
    grid: { stride: s, xGrid: X, zGrid: Z },
  } = surface
  const bed = surface.height(p.x, p.z)
  if (!Number.isFinite(bed) || p.y <= bed + 0.01) return null
  const seed = triangle(surface, p.x, p.z).reduce((a, b) => (heights[a] < heights[b] ? a : b))
  let level = p.y,
    inside = regionBelow(surface, seed, level)
  if (!inside) {
    let low = bed,
      high = level
    // A spill at the requested height should stop at the lip, not flood the map.
    for (let i = 0; i < 12; i++) {
      const mid = (low + high) / 2,
        cells = regionBelow(surface, seed, mid)
      if (cells) {
        inside = cells
        low = mid
      } else high = mid
    }
    if (!inside || low - bed < 0.04) return null
    level = low
  }
  const squares = new Set()
  for (const k of inside) {
    squares.add(k)
    squares.add(k - 1)
    squares.add(k - s)
    squares.add(k - s - 1)
  }
  const positions = [],
    depth = []
  let volume = 0
  function clip(ids) {
    const poly = []
    for (let i = 0; i < 3; i++) {
      const a = ids[i],
        b = ids[(i + 1) % 3],
        x = X[a % s],
        z = Z[Math.floor(a / s)]
      if (inside.has(a)) poly.push([x, z, level - heights[a]])
      if (inside.has(a) !== inside.has(b)) {
        const t = (level - heights[a]) / (heights[b] - heights[a])
        poly.push([x + t * (X[b % s] - x), z + t * (Z[Math.floor(b / s)] - z), 0])
      }
    }
    for (let i = 2; i < poly.length; i++) {
      const a = poly[0],
        b = poly[i - 1],
        c = poly[i]
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
      volume += (area * (a[2] + b[2] + c[2])) / 3
      for (const [x, z, d] of [a, b, c]) {
        positions.push(x, level, z)
        depth.push(d)
      }
    }
  }
  for (const k of squares) {
    clip([k, k + s, k + 1])
    clip([k + s, k + s + 1, k + 1])
  }
  return {
    positions,
    depth,
    level,
    volume,
    inside,
    contains(x, z) {
      return surface.height(x, z) < level && triangle(surface, x, z).some((k) => inside.has(k))
    },
  }
}

export function createBasins({ terrain, display }, $, notify, change, getDraft, focus, excavate) {
  const { surface, water, region } = terrain
  const group = new T.Group()
  display.scene.add(group)
  const hot = lavaMaterial()
  hot.uniforms.t = water.waterMaterial.uniforms.time
  hot.uniforms.mist = water.waterMaterial.uniforms.mist
  const active = []
  function clear() {
    for (const node of group.children) node.geometry.dispose()
    group.clear()
    active.length = 0
    surface.pondAt = region.lavaAt = undefined
  }
  function draw(p, b) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(b.positions, 3))
    g.setAttribute('depth', new T.Float32BufferAttribute(b.depth, 1))
    if (p.kind === 'Lava') {
      g.rotateX(Math.PI / 2)
      const lava = new T.Mesh(g, hot)
      lava.rotation.x = -Math.PI / 2
      group.add(lava)
    } else {
      for (const original of [water.waterMesh, ...water.waterLayers]) {
        const m = new T.Mesh(g, original.material)
        m.position.y = original.position.y
        m.renderOrder = original.renderOrder
        group.add(m)
      }
    }
  }
  function find(kind, x, z) {
    for (const { p, b } of active) if (p.kind === kind && b.contains(x, z)) return b.level
  }
  function rebuild() {
    clear()
    const list = $('pools')
    list.replaceChildren()
    const pools = getDraft().pools
    pools.forEach((p, index) => {
      const b = basin(surface, p)
      const clash = b && active.some((a) => a.b.contains(p.x, p.z) || b.contains(a.p.x, a.p.z))
      if (b && !clash) {
        active.push({ p, b })
        draw(p, b)
      }
      const row = document.createElement('div')
      row.className = 'pool'
      const title = document.createElement('button')
      title.textContent =
        p.kind +
        ' ' +
        (index + 1) +
        ' · ' +
        (!b ? 'Dry / open' : clash ? 'Overlaps' : Math.round(b.volume) + ' m³')
      title.onclick = () => focus(p, 22)
      const text = document.createElement('small')
      text.textContent =
        b && !clash
          ? 'Surface ' + b.level.toFixed(2) + ' m' + (b.level < p.y ? ' · spill limit' : '')
          : 'Lower the terrain or drain this fill'
      const edit = document.createElement('div')
      edit.className = 'row'
      for (const [label, delta] of [
        ['Lower', -0.5],
        ['Raise', 0.5],
        [p.kind === 'Water' ? 'Lava' : 'Water', null],
        ['Drain', 0],
      ]) {
        const btn = document.createElement('button')
        btn.textContent = label
        btn.onclick = () => {
          change()
          if (delta === null) p.kind = label
          else if (delta) p.y = (b?.level ?? p.y) + delta
          else pools.splice(index, 1)
          rebuild()
        }
        edit.append(btn)
      }
      row.append(title, text, edit)
      const stamp = p.carve && getDraft().brushes.find((s) => s.id === p.carve)
      if (stamp) {
        const controls = document.createElement('div')
        controls.className = 'row'
        const move = document.createElement('button')
        move.textContent = 'Move pool'
        move.onclick = () => {
          moving = p
          $('poolRadius').value = stamp.radius
          $('poolRadius').oninput()
          $('hint').textContent = 'Click the new centre on dry land'
        }
        const resize = document.createElement('button')
        resize.textContent = 'Resize'
        resize.onclick = () => {
          change()
          const depth = Number($('depth').value)
          stamp.radius = Number($('poolRadius').value)
          stamp.y = p.y - depth
          excavate()
        }
        resize.title = 'Apply the radius and depth sliders to this pool'
        controls.append(move, resize)
        row.append(controls)
      }
      list.append(row)
    })
    if (active.some((a) => a.p.kind === 'Water')) surface.pondAt = (x, z) => find('Water', x, z)
    if (active.some((a) => a.p.kind === 'Lava')) region.lavaAt = (x, z) => find('Lava', x, z)
  }
  let moving
  function fill(kind, point) {
    const pools = getDraft().pools
    if (!point) return
    if (moving && pools.includes(moving)) {
      const stamp = getDraft().brushes.find((s) => s.id === moving.carve)
      if (stamp) {
        if (water.wet(point.x, point.z) || active.some((a) => a.b.contains(point.x, point.z)))
          return notify('Choose a dry spot')
        change()
        const dy = point.y - 0.35 - moving.y
        stamp.x = moving.x = point.x
        stamp.z = moving.z = point.z
        stamp.y += dy
        moving.y += dy
        moving = null
        excavate()
        $('hint').textContent = 'Click to add another pool'
        return
      }
    }
    const existing = active.find((a) => a.b.contains(point.x, point.z))
    if (existing) {
      change()
      existing.p.kind = kind
      existing.p.y = existing.b.level
      rebuild()
      notify('Changed basin to ' + kind)
      return
    }
    if (pools.length >= 100) return notify('Drain a basin first · 100 fill limit')
    if (water.wet(point.x, point.z))
      return notify('Choose dry ground away from the existing lake or ocean')
    const p = {
      x: point.x,
      z: point.z,
      y: point.y + T.MathUtils.clamp(Number($('depth').value), 0.1, 40),
      kind,
    }
    if (!$('poolMode').selectedIndex) {
      const depth = p.y - point.y
      const radius = Number($('poolRadius').value)
      const stamp = {
        id: crypto.randomUUID(),
        x: p.x,
        y: point.y - depth - 0.35,
        z: p.z,
        radius,
        mode: 'Flatten',
        hardness: 0.48,
        strength: 1,
      }
      if (getDraft().brushes.length >= 4000) return notify('Terrain stroke limit reached')
      if (active.some((a) => Math.hypot(a.p.x - p.x, a.p.z - p.z) < radius))
        return notify('Move further from the other pool')
      change()
      getDraft().brushes.push(stamp)
      p.carve = stamp.id
      p.y = point.y - 0.35
      excavate()
    }
    const b = basin(surface, p)
    if (!b) return notify('No closed basin here. Lower the ground or raise a rim first.')
    if (active.some((a) => b.contains(a.p.x, a.p.z)))
      return notify('This fill would join an existing basin. Drain it first.')
    if ($('poolMode').selectedIndex) change()
    p.y = b.level
    pools.push(p)
    rebuild()
    notify(
      kind +
        ' · ' +
        Math.round(b.volume) +
        ' m³ · ' +
        (b.level - surface.height(point.x, point.z)).toFixed(2) +
        ' m deep at click',
    )
  }
  return {
    rebuild,
    clear,
    fill,
    cancel() {
      moving = null
    },
  }
}
