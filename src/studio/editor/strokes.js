import * as T from 'three'
import { fitTerrain } from '../../worlds/format/assets.js'
import { brushLimits, tipOf } from '../../worlds/format/brush.js'
import { strokeOnGround } from '../../worlds/format/sculpt.js'

const { lerp } = T.MathUtils
const tidy = (v) => +v.toFixed(3),
  // How long to hold still before the land starts to grow, and by how much a second.
  pause = 380,
  growth = 1.1

// Draws on the land. However slowly or often you go over a spot, one stroke changes it once
// and evenly, by the amount on the slider. Holding still builds it up further.
export function createStrokes(studio) {
  const { $, change, grass, helpers, lands, landscapeSource, models, motion, notify, surface } =
    studio
  let stroke = null
  const settings = () => studio.landSettings()

  // ---- Strokes that move the surface
  function begin(mode, p, shape) {
    const { radius, amount, hardness, lift, tip, target } = settings(),
      op = { mode, path: [[tidy(p.x), tidy(p.z)]], radius, hardness, ...tip }
    if (['Smooth', 'Restore'].includes(mode)) op.strength = amount
    else op.strength = settings().strength
    if (mode === 'Flatten') op.y = tidy(p.y + lift)
    if (mode === 'Slope') op.y = op.end = tidy(p.y)
    const own = shape && studio.volume.terrain.find(shape),
      onGround = target !== 'shapes' && !own?.floating
    stroke = {
      op,
      shape,
      target,
      floating: !!own?.floating,
      live: onGround && strokeOnGround(surface, studio.original, op),
      // Land shapes under it, with the strokes each one had before.
      parts: new Map(),
      base: op.strength,
      still: performance.now(),
      started: false,
    }
  }
  const full = () => notify('This world has as many strokes as it can hold')
  function extend(p) {
    const { op, live } = stroke,
      [x, z] = [tidy(p.x), tidy(p.z)],
      [ax, az] = op.path.at(-1),
      { clientX, clientY } = studio.held,
      // Land that rises under a still pointer isn't a move.
      resting = stroke.at?.[0] === clientX && stroke.at[1] === clientY,
      far = resting ? 0 : Math.hypot(x - ax, z - az),
      now = performance.now()
    let boxes = []
    stroke.at = [clientX, clientY]
    if (!stroke.started) {
      if (live && studio.draft.brushes.length >= 4000) return full()
      reach(p)
      // Nothing to draw on, such as open ground when working only on shapes.
      if (!live && !stroke.parts.size) return
      change(true)
      if (live) {
        studio.draft.brushes.push(op)
        boxes.push(live.to(op.path[0]))
      }
      stroke.started = true
      studio.lastStamp = p
    } else if (op.mode === 'Slope') {
      if (far < 0.05) return
      // The far end sits on the land as it was, not on the slope being drawn.
      live?.undo()
      for (const [id, before] of stroke.parts)
        studio.draft.objects.find((o) => o.id === id).strokes = before
      if (stroke.parts.size) studio.volume.land()
      op.path = [op.path[0], [x, z]]
      op.end = tidy(surface.height(x, z))
      if (live) boxes = [stroke.box, ...op.path.map((q) => live.to(q))]
      reach(p)
    } else if (far > Math.max(0.2, op.radius * 0.1)) {
      op.path.push([x, z])
      if (live) boxes.push(live.to([x, z]))
      reach(p)
      stroke.still = now
      stroke.grew = null
    } else if (stroke.grows && now - stroke.still > pause) {
      const passed = Math.min(0.12, (now - (stroke.grew ?? now)) / 1000)
      stroke.grew = now
      op.strength = +Math.min(
        brushLimits.strength[1],
        op.strength + stroke.base * growth * passed,
      ).toFixed(3)
      live?.again()
      boxes.push(stroke.box)
    } else return
    stroke.grew ??= now
    if (live) follow(boxes)
    paintShapes()
    $('landReadout').textContent = says()
    grass.touch(p.x, p.z, op.radius)
    motion()
  }
  function says() {
    const { op, base } = stroke
    if (op.mode === 'Slope') return 'From ' + op.y.toFixed(1) + ' m to ' + op.end.toFixed(1) + ' m'
    if (op.mode === 'Flatten') return 'Level at ' + op.y.toFixed(1) + ' m'
    if (['Raise', 'Lower'].includes(op.mode) && op.strength > base)
      return (op.mode === 'Raise' ? 'Up ' : 'Down ') + op.strength.toFixed(1) + ' m'
    return $('landReadout').textContent
  }
  // Show the part of the ground that moved, and remember the whole of it.
  function follow(boxes) {
    const { grid, heights } = surface,
      join = (list) => [
        Math.min(...list.map((b) => b[0])),
        Math.min(...list.map((b) => b[1])),
        Math.max(...list.map((b) => b[2])),
        Math.max(...list.map((b) => b[3])),
      ],
      [i0, j0, i1, j1] = join(boxes)
    stroke.box = join(stroke.box ? [stroke.box, ...boxes] : boxes)
    landscapeSource.ground.follow(i0, j0, i1, j1)
    const [a, b, c, d] = stroke.box,
      { xGrid: X, zGrid: Z, stride } = grid
    // The slope changes a little past the brush too.
    studio.stroke = { x0: X[a] - 5, z0: Z[b] - 5, x1: X[c] + 5, z1: Z[d] + 5 }
    if (studio.shorelineDirty) return
    const wet = surface.waterCeiling + Math.abs(stroke.op.strength) + 2
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++)
        if (heights[j * stride + i] <= wet) return (studio.shorelineDirty = true)
  }

  // ---- Land shapes the stroke passes over
  // One in the air only counts when it is the one you point at, and then the ground below it
  // is left alone.
  function under(p) {
    const { op, target, shape, floating } = stroke
    if (target === 'ground') return []
    if (floating) return [studio.volume.terrain.find(shape)]
    const { reach } = tipOf(op)
    return studio.volume.terrain.list.filter((part) => {
      if (part.floating || Math.hypot(part.o.x - p.x, part.o.z - p.z) > part.reach + reach)
        return false
      if (part.o.id === shape || part.depthAt(...part.local(p.x, p.z)) > 0) return true
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 8,
          r = reach * (i < 16 ? 0.5 : 0.92)
        if (part.depthAt(...part.local(p.x + r * Math.cos(a), p.z + r * Math.sin(a))) > 0)
          return true
      }
      return false
    })
  }
  function reach(p) {
    for (const { o } of under(p)) {
      if (stroke.parts.has(o.id)) continue
      const own = studio.draft.objects.find((item) => item.id === o.id)
      if ((own.strokes?.length ?? 0) >= 600) {
        notify(own.name + ' has as many strokes as it can hold')
        continue
      }
      stroke.parts.set(o.id, own.strokes ?? [])
    }
  }
  // Edits on a shape belong to it, so they follow it around. Its strokes are kept as shares
  // of its size.
  function paintShapes() {
    if (!stroke.parts.size) return
    const { op } = stroke
    for (const [id, before] of stroke.parts) {
      const o = studio.draft.objects.find((item) => item.id === id),
        part = studio.volume.terrain.find(id),
        own = {
          ...op,
          path: op.path.map(([x, z]) => {
            const [u, v] = part.local(x, z)
            return [tidy(u / o.w), tidy(v / o.d)]
          }),
        }
      if (op.y !== undefined) own.y = tidy(op.y - o.y)
      if (op.end !== undefined) own.end = tidy(op.end - o.y)
      if (own.tip || own.stretch)
        own.turn = ((((own.turn ?? 0) - o.yaw) % 360) + 360) % 360 || undefined
      o.strokes = [...before, own]
    }
    studio.volume.land()
    for (const id of stroke.parts.keys())
      fitTerrain(
        models.get(id),
        studio.draft.objects.find((o) => o.id === id),
      )
    studio.shorelineDirty = true
  }

  // ---- Holes and lumps
  function ball(p, mode) {
    const { radius, tip, target } = settings(),
      now = performance.now(),
      { lastStamp } = studio
    if (studio.draft.volumes.length >= 800) return full()
    if (
      lastStamp &&
      (now < studio.nextStamp ||
        // Holding still keeps going the way you look, a little deeper each time.
        lastStamp.distanceTo(p) < radius * 0.12)
    )
      return
    if (!lastStamp) change(true)
    studio.lastStamp = p.clone()
    const op = { x: p.x, y: p.y, z: p.z, radius, mode, ...tip }
    if (mode === 'Dig' && target !== 'both') op.target = target
    add([op])
    grass.touch(p.x, p.z, radius)
    motion()
    // Big holes take longer to draw, so leave the page room to breathe.
    studio.nextStamp = now + Math.max(200, (performance.now() - now) * 2.5)
  }
  function add(ops) {
    studio.draft.volumes.push(...ops)
    if (ops.length > 1) studio.volume.rebuild()
    else studio.volume.update(ops[0])
    studio.volume.land()
    refit(ops)
  }
  function refit(ops) {
    const { terrain } = studio.volume
    studio.refitLand(
      lands().filter((o) => terrain.holes(terrain.find(o.id)).some((op) => ops.includes(op))),
    )
  }

  // ---- Tunnels, from where you press to where you let go
  const line = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0xffb36b, depthTest: false, transparent: true }),
  )
  line.visible = line.frustumCulled = false
  line.renderOrder = 122
  helpers.add(line)
  let bore = null
  function aim(p) {
    if (!bore) bore = { from: p.clone(), to: p.clone() }
    bore.to.copy(p)
    const { position } = line.geometry.attributes,
      { radius } = settings()
    position.setXYZ(0, bore.from.x, bore.from.y + radius * 0.6, bore.from.z)
    position.setXYZ(1, p.x, p.y + radius * 0.6, p.z)
    position.needsUpdate = true
    line.visible = true
    $('landReadout').textContent = bore.from.distanceTo(p).toFixed(1) + ' m long'
  }
  function drill() {
    const { from, to } = bore,
      { radius, tip, target } = settings(),
      long = from.distanceTo(to),
      room = 800 - studio.draft.volumes.length,
      count = Math.min(120, Math.ceil(long / (radius * 0.45)) + 1)
    bore = null
    line.visible = false
    if (long < radius * 0.5) return notify('Drag from one side to the other')
    if (count > room) return full()
    change(true)
    add(
      Array.from({ length: count }, (_, i) => {
        const t = i / (count - 1),
          op = {
            x: tidy(lerp(from.x, to.x, t)),
            // Low enough that the floor is easy to walk onto from either end.
            y: tidy(lerp(from.y, to.y, t) + radius * 0.6),
            z: tidy(lerp(from.z, to.z, t)),
            radius,
            mode: 'Dig',
            ...tip,
          }
        if (target !== 'both') op.target = target
        return op
      }),
    )
    studio.lastStamp = to
  }

  function paint(p, shape) {
    if (!p) return
    const { mode } = studio.stroking
    if (mode === 'Tunnel') return aim(p)
    if (mode === 'Dig' || mode === 'Grow') return ball(p, mode)
    if (!stroke) {
      begin(mode, p, shape)
      stroke.grows = ['Raise', 'Lower', 'Roughen'].includes(mode)
    }
    extend(p)
  }
  function lift() {
    if (bore) drill()
    stroke = null
  }
  return { paint, lift }
}
