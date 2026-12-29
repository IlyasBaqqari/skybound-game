import * as T from 'three'
import { levelFor, pieceName } from '../worlds/format/land-pieces.js'
import { createPools } from '../worlds/format/pools.js'
import { most } from './project.js'

// Studio's pool panel and tools. The liquids themselves are in pools.js.
export function createBasins(game, volume, tools) {
  const { terrain } = game
  const { $, notify, change, cancelChange, getDraft, focus, excavate } = tools
  const { surface, water, region } = terrain
  const liquids = createPools(game, volume, getDraft)
  const { levelAt, bodyAt } = liquids
  let chosen = null,
    moving = null
  function clear() {
    liquids.clear()
    chosen = moving = null
  }
  function rebuild(redrawSea) {
    liquids.rebuild(redrawSea)
    if (liquids.solved) list()
  }
  const title = (body) => {
    if (body.natural) return region.isles || game.session.mode ? 'the sea' : 'the natural water'
    const [p] = body.pools
    return p.piece ? p.piece.name : body.kind + ' ' + (getDraft().pools.indexOf(p) + 1)
  }
  function element(tag, text, parent) {
    const node = document.createElement(tag)
    node.textContent = text
    parent.append(node)
    return node
  }
  // A pool is either placed by itself or part of a hollow in the land.
  function raise(p, y) {
    if (p.piece) p.piece.level = levelFor(p.piece, y)
    else p.y = y
  }
  function setLevel(body, value) {
    change()
    for (const p of body.pools) raise(p, value)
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
      const next = p.kind === 'Water' ? 'Lava' : 'Water'
      for (const pool of body.pools)
        if (pool.piece) pool.piece.liquid = next
        else pool.kind = next
      rebuild()
    }
    const stamp = p.carve && getDraft().brushes.find((s) => s.id === p.carve)
    if (stamp) {
      const move = element('button', 'Move', actions)
      move.onclick = () => {
        tools.arm(p.kind)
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
      for (const { piece } of body.pools) if (piece) piece.liquid = null
      chosen = null
      rebuild()
    }
  }
  function list() {
    tools.listed()
    $('pools').replaceChildren()
    for (const p of getDraft().pools) {
      const { state, body } = liquids.solved.results.get(p)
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
    if (!liquids.solved) return ground
    const { origin, direction } = ray.ray
    let point = ground,
      best = ground ? origin.distanceTo(ground) : Infinity
    for (const body of [...liquids.solved.bodies, { natural: true }]) {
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
    for (const body of [...liquids.solved.bodies, liquids.solved.sea])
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
      depth = T.MathUtils.clamp(Number($('depth').value), 0.1, 100)
    if (draft.brushes.length >= most.brushes) return notify('Terrain stroke limit reached')
    const meets = touching(point, radius, depth)
    const y = meets?.level ?? point.y - 0.35
    const stamp = {
      id: tools.newId('Dig'),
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
    const { state } = liquids.solved.results.get(p)
    if (state === 'dry') return abandon('The ground is too steep to hold a pool here')
    if (state === 'under') return abandon('There is already liquid in this column')
    chosen = p
    list()
    report(p)
  }
  function report(p) {
    const { state, body } = liquids.solved.results.get(p)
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
    if (getDraft().world) tools.disarm()
    else $('hint').textContent = 'Click dry ground to add another pool'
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
    // Worlds made in Studio get new water from the land shapes.
    if (getDraft().world) return tools.disarm()
    if (pools.length >= 100) return notify('Drain a pool first. The limit is 100.')
    if ($('carve').classList.contains('on')) return dig(kind, point)
    const p = {
      x: point.x,
      z: point.z,
      y: point.y + T.MathUtils.clamp(Number($('depth').value), 0.1, 100),
      bed: point.y,
      kind,
    }
    change()
    pools.push(p)
    rebuild()
    const { state, body } = liquids.solved.results.get(p)
    if (state === 'dry')
      return abandon('Nothing holds liquid here. Lower the ground or dig a pool.')
    if (state === 'under') return abandon('There is already liquid in this column')
    if (state === 'full') for (const pool of body.pools) raise(pool, body.level)
    chosen = p
    list()
    report(p)
  }
  return {
    capture: liquids.capture,
    repaint: liquids.repaint,
    reseed: liquids.reseed,
    rebuild,
    reach: liquids.reach,
    clear,
    fill,
    hit,
    play: liquids.play,
    // What a filled hollow ended up with: how high it stands, and whether it is at the brim.
    filling(o) {
      const found = liquids.solved?.pieces.get(o.id)
      if (!found) return null
      const { p, state, body } = found
      return { state, level: body?.level ?? p.y, brim: !!body?.spill }
    },
    // Everything that shares its liquid, to be raised and changed with it.
    sharing(o) {
      const { p = { piece: o }, body } = liquids.solved?.pieces.get(o.id) ?? {}
      return body && !body.natural ? [...body.pools] : [p]
    },
    pour(pools, y) {
      for (const p of pools) raise(p, y)
    },
    turn(pools, liquid) {
      for (const p of pools)
        if (!p.piece) p.kind = liquid ?? p.kind
        else {
          const { piece } = p,
            named = piece.name !== pieceName(piece)
          piece.liquid = liquid
          if (!named) piece.name = pieceName(piece)
        }
    },
    cancel() {
      moving = null
    },
    // Each body of liquid once, for the scene list.
    rows: () =>
      getDraft().pools.flatMap((pool) => {
        const { state, body } = liquids.solved?.results.get(pool) ?? {}
        if (state === 'joined' && !body.natural) return []
        return {
          pool,
          name: pool.kind + ' ' + (getDraft().pools.indexOf(pool) + 1),
          show() {
            chosen = pool
            focus({ x: pool.x, y: body?.level ?? pool.y, z: pool.z }, 26)
            list()
          },
        }
      }),
  }
}
