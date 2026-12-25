import * as T from 'three'
import { lavaMaterial } from '../worlds/solara-isles/eruption.js'
import { liquidSolver } from './liquids.js'

// Pools, the sea and tunnels share one solver, so liquids join where they meet.
export function createBasins(game, volume, tools) {
  const { terrain, display, landscapeSource, actor } = game
  const { $, notify, change, cancelChange, getDraft, focus, excavate } = tools
  const { surface, water, region } = terrain
  const group = new T.Group()
  display.scene.add(group)
  const hot = lavaMaterial()
  hot.uniforms.t = water.waterMaterial.uniforms.time
  hot.uniforms.mist = water.waterMaterial.uniforms.mist
  const solver = liquidSolver(surface, volume),
    sand = new T.Color(0xe6c780),
    basalt = new T.Color(0x4a3436)
  let seeds,
    ground,
    stained = false,
    solved = null,
    chosen = null,
    moving = null,
    playing = false
  const levelAt = (k) => {
    const { xGrid, zGrid, stride: s } = surface.grid
    return water.seaLevel(xGrid[k % s], zGrid[Math.floor(k / s)])
  }
  function clearDrawing() {
    for (const node of group.children) node.geometry.dispose()
    group.clear()
  }
  function clear() {
    clearDrawing()
    solved = chosen = moving = seeds = null
    surface.liquidAt = region.lavaAt = undefined
  }
  function draw(kind, { positions, depth }) {
    if (!positions.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('depth', new T.Float32BufferAttribute(depth, 1))
    if (kind === 'Lava') {
      g.rotateX(Math.PI / 2)
      const lava = new T.Mesh(g, hot)
      lava.rotation.x = -Math.PI / 2
      group.add(lava)
    } else
      for (const original of [water.waterMesh, ...water.waterLayers]) {
        const m = new T.Mesh(g, original.material)
        m.position.y = original.position.y
        m.renderOrder = original.renderOrder
        group.add(m)
      }
  }
  function bodyAt(x, z, feet) {
    if (!solved) return
    for (const body of solved.bodies) if (solver.contains(body, body.level, x, z, feet)) return body
    const level = water.seaLevel(x, z)
    if (solver.contains(solved.sea, level, x, z, feet)) return { ...solved.sea, level }
  }
  // The game's lakes have sandy beds. Give pools the same, and lava scorched rock.
  function paintBeds(bodies) {
    if (!bodies.length && !stained) return
    const { color } = landscapeSource.mesh.geometry.attributes,
      tone = new T.Color()
    color.array.set(ground)
    for (const { mask, level, kind } of bodies)
      for (let k = 0; k < mask.length; k++) {
        if (!mask[k]) continue
        tone.fromArray(ground, k * 3)
        tone.lerp(
          kind === 'Lava' ? basalt : sand,
          0.35 + 0.65 * T.MathUtils.smoothstep(level - surface.heights[k], 0, 1.4),
        )
        tone.toArray(color.array, k * 3)
      }
    color.needsUpdate = true
    stained = bodies.length > 0
  }
  // Remember the scene's own water before any edits are applied.
  function capture() {
    seeds = surface.flooded.slice()
    ground = landscapeSource.mesh.geometry.attributes.color.array.slice()
    stained = false
    surface.liquidAt = (x, z) => bodyAt(x, z, playing ? actor.pos.y : undefined)
    region.lavaAt = (x, z) => {
      const body = surface.liquidAt(x, z)
      return body?.kind === 'Lava' ? body.level : undefined
    }
  }
  function rebuild(redrawSea = false) {
    if (!seeds) return
    clearDrawing()
    solved = solver.solve(getDraft().pools, seeds, levelAt)
    const { sea, bodies } = solved,
      { flooded } = surface
    let changed = redrawSea
    for (let k = 0; k < sea.mask.length; k++) {
      const next = sea.mask[k] ? 1 : 0
      if (flooded[k] !== next) {
        flooded[k] = next
        changed = true
      }
    }
    if (changed) water.fillWater(landscapeSource.mesh.geometry)
    if (surface.grid.cutMask?.size) draw('Water', solver.geometry(sea, levelAt, true))
    paintBeds(bodies)
    for (const body of bodies) {
      const mesh = solver.geometry(body, () => body.level)
      body.volume = mesh.volume
      draw(body.kind, mesh)
    }
    list()
  }
  const title = (body) => {
    if (body.natural) return region.isles || game.session.mode ? 'the sea' : 'the natural water'
    return body.kind + ' ' + (getDraft().pools.indexOf(body.pools[0]) + 1)
  }
  function element(tag, text, parent) {
    const node = document.createElement(tag)
    node.textContent = text
    parent.append(node)
    return node
  }
  function setLevel(body, value) {
    change()
    for (const p of body.pools) p.y = value
    rebuild()
  }
  function details(row, body) {
    const p = body.pools[0]
    const label = element('label', 'Surface height (m)', row)
    const input = element('input', '', label)
    input.type = 'number'
    input.step = 0.25
    input.id = 'poolLevel'
    input.value = body.level.toFixed(2)
    input.onchange = () => {
      const value = Number(input.value)
      if (Number.isFinite(value)) setLevel(body, T.MathUtils.clamp(value, -200, 400))
    }
    if (body.spill) element('small', 'Full to the brim. Raise the rim to go higher.', row)
    const actions = element('div', '', row)
    actions.className = 'row'
    const swap = element('button', 'Change to ' + (p.kind === 'Water' ? 'lava' : 'water'), actions)
    swap.onclick = () => {
      change()
      for (const pool of body.pools) pool.kind = p.kind === 'Water' ? 'Lava' : 'Water'
      rebuild()
    }
    const stamp = p.carve && getDraft().brushes.find((s) => s.id === p.carve)
    if (stamp) {
      const move = element('button', 'Move', actions)
      move.onclick = () => {
        moving = p
        $('poolRadius').value = stamp.radius
        $('poolRadius').oninput()
        $('hint').textContent = 'Click the new centre on dry land'
      }
    }
    const drain = element('button', 'Drain', actions)
    drain.className = 'danger'
    drain.onclick = () => {
      change()
      getDraft().pools = getDraft().pools.filter((pool) => !body.pools.includes(pool))
      chosen = null
      rebuild()
    }
  }
  function list() {
    $('pools').replaceChildren()
    for (const p of getDraft().pools) {
      const { state, body } = solved.results.get(p)
      // Joined pools are one body, so they share one entry.
      if (state === 'joined' && !body.natural) continue
      const row = element('div', '', $('pools'))
      row.className = 'pool ' + p.kind.toLowerCase()
      const own = getDraft().pools.indexOf(p) + 1
      const head = element('button', p.kind + ' ' + own, row)
      const text = {
        full: () => Math.round(body.volume).toLocaleString('en-GB') + ' m³',
        joined: () => 'Joined ' + title(body),
        under: () => 'Dry · sits below ' + title(body),
        dry: () => 'Dry · nothing holds it in',
      }[state]()
      element('span', text, head)
      const open = chosen === p || body?.pools.includes(chosen)
      head.classList.toggle('on', state === 'full' && open)
      head.onclick = () => {
        chosen = p
        focus({ x: p.x, y: body?.level ?? p.y, z: p.z }, 26)
        list()
      }
      if (state === 'full') {
        if (open) details(row, body)
      } else {
        const remove = element('button', 'Remove', row)
        remove.onclick = () => {
          change()
          getDraft().pools = getDraft().pools.filter((pool) => pool !== p)
          rebuild()
        }
      }
    }
  }
  // Aim at the visible surface rather than the bed beneath it.
  function hit(ray, ground) {
    if (!solved) return ground
    const { origin, direction } = ray.ray
    let point = ground,
      best = ground ? origin.distanceTo(ground) : Infinity
    for (const body of [...solved.bodies, { natural: true }]) {
      const level = body.level ?? water.seaLevel(ground?.x ?? 0, ground?.z ?? 0)
      const t = (level - origin.y) / direction.y
      if (!(t > 0) || t >= best) continue
      const p = ray.ray.at(t, new T.Vector3())
      if (Math.max(Math.abs(p.x), Math.abs(p.z)) >= region.limit) continue
      const found = bodyAt(p.x, p.z, level - 0.1)
      if (!found || Math.abs(found.level - level) > 0.001) continue
      best = t
      point = p
      point.liquid = found
    }
    return point
  }
  function touching(point, radius, depth) {
    const { xGrid, zGrid, stride: s } = surface.grid
    let best
    for (const body of [...solved.bodies, solved.sea])
      for (const k of body.list) {
        if (Math.hypot(xGrid[k % s] - point.x, zGrid[Math.floor(k / s)] - point.z) > radius)
          continue
        const level = body.natural ? levelAt(k) : body.level
        if (point.y - level < depth && level - point.y < 1 && (!best || level > best.level))
          best = { body, level }
        break
      }
    return best
  }
  function abandon(message) {
    cancelChange()
    excavate()
    notify(message)
  }
  function dig(kind, point) {
    const draft = getDraft(),
      radius = Number($('poolRadius').value),
      depth = T.MathUtils.clamp(Number($('depth').value), 0.25, 40)
    if (draft.brushes.length >= 4000) return notify('Terrain stroke limit reached')
    const meets = touching(point, radius, depth)
    const y = meets?.level ?? point.y - 0.35
    const stamp = {
      id: crypto.randomUUID(),
      x: point.x,
      y: y - depth,
      z: point.z,
      radius,
      mode: 'Excavate',
      hardness: 0.48,
      strength: 1,
    }
    change()
    draft.brushes.push(stamp)
    if (meets) {
      excavate()
      chosen = meets.body.pools[0] ?? null
      list()
      notify('Extended ' + title(meets.body))
      return
    }
    const p = { x: point.x, y, z: point.z, kind, carve: stamp.id, bed: stamp.y }
    draft.pools.push(p)
    excavate()
    const { state } = solved.results.get(p)
    if (state === 'dry') return abandon('The ground is too steep to hold a pool here')
    if (state === 'under') return abandon('There is already liquid in this column')
    chosen = p
    list()
    report(p)
  }
  function report(p) {
    const { state, body } = solved.results.get(p)
    notify(
      state === 'joined'
        ? 'Joined ' + title(body)
        : p.kind +
            ' · ' +
            Math.round(body.volume) +
            ' m³' +
            (body.spill ? ' · Full to the brim' : ''),
    )
  }
  function relocate(point) {
    const stamp = getDraft().brushes.find((s) => s.id === moving.carve)
    if (!stamp || point.liquid) return notify('Choose a dry spot')
    change()
    const dy = point.y - 0.35 - moving.y
    Object.assign(stamp, { x: point.x, y: stamp.y + dy, z: point.z })
    Object.assign(moving, { x: point.x, y: moving.y + dy, z: point.z, bed: stamp.y })
    chosen = moving
    moving = null
    excavate()
    $('hint').textContent = 'Click dry ground to add another pool'
  }
  function fill(kind, point) {
    if (!point) return
    const { pools } = getDraft()
    if (moving && pools.includes(moving)) return relocate(point)
    const liquid = point.liquid
    // Existing liquid is selected, never stacked.
    if (liquid) {
      chosen = liquid.pools[0] ?? null
      list()
      notify(
        chosen
          ? 'Selected ' + title(liquid) + '. Change its height or type in the panel.'
          : 'This is ' + title(liquid) + '. Dig beside it to extend it.',
      )
      return
    }
    if (pools.length >= 100) return notify('Drain a pool first. The limit is 100.')
    if ($('carve').classList.contains('on')) return dig(kind, point)
    const p = {
      x: point.x,
      z: point.z,
      y: point.y + T.MathUtils.clamp(Number($('depth').value), 0.1, 40),
      bed: point.y,
      kind,
    }
    change()
    pools.push(p)
    rebuild()
    const { state, body } = solved.results.get(p)
    if (state === 'dry')
      return abandon('Nothing holds liquid here. Lower the ground or dig a pool.')
    if (state === 'under') return abandon('There is already liquid in this column')
    if (state === 'full') for (const pool of body.pools) pool.y = p.y = body.level
    chosen = p
    list()
    report(p)
  }
  return {
    capture,
    rebuild,
    clear,
    fill,
    hit,
    play(active) {
      playing = active
    },
    cancel() {
      moving = null
    },
  }
}
