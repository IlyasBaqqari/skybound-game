import * as T from 'three'
import { fitTerrain } from '../assets.js'
import { most } from '../project.js'
import { brushLimits, tipOf } from '../../worlds/format/brush.js'
import { strokeBox, strokeLimits } from '../../worlds/format/mould.js'
import { strokeOnGround } from '../../worlds/format/sculpt.js'
import { createTrimmer } from './trim.js'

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
  // The page can stall with the button down. That isn't holding still.
  function allow(held, now) {
    const gap = now - (held.seen ?? now)
    if (gap > 120) held.still += gap - 120
    held.seen = now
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
    allow(stroke, now)
    stroke.at = [clientX, clientY]
    if (!stroke.started) {
      if (live && studio.draft.brushes.length >= most.brushes) return full()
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

  // ---- Digging and growing
  // The stroke follows the land as it was when you pressed, so going over a spot twice
  // doesn't move it twice.
  let mould = null
  const trim = createTrimmer()
  function press(p, mode) {
    const { radius, strength, hardness, tip, along } = settings(),
      now = performance.now(),
      { ray } = studio.ray
    if (mould) {
      allow(mould, now)
      mould.missed = now < mould.next && p
      if (mould.missed) return
    }
    if (!mould) {
      if (studio.draft.volumes.length >= most.volumes) return full()
      const op = { mode, path: [], radius, strength, hardness, ...tip }
      change(true)
      studio.draft.volumes.push(op)
      mould = { op, live: studio.volume.draw(op), base: strength, still: now, next: 0 }
    }
    const { op, live, base } = mould,
      { clientX, clientY } = studio.held,
      resting = mould.at?.[0] === clientX && mould.at[1] === clientY,
      room = (op.strength + radius) * 2,
      away = ray.origin.distanceTo(p),
      spot = resting ? null : studio.volume.trace(ray, away - room, away + room),
      last = op.path.at(-1),
      far = spot && last ? Math.hypot(spot.x - last[0], spot.y - last[1], spot.z - last[2]) : 0
    mould.at = [clientX, clientY]
    if (spot && (!last || far > Math.max(0.3, radius * 0.2))) {
      if (op.path.length >= strokeLimits.points) return
      // A quick flick leaves a long gap, so follow the land between the two.
      const steps = last ? Math.min(12, Math.ceil(far / (radius * 0.6))) : 1,
        from = mould.sight
      let seen = null
      for (let i = 1; i <= steps; i++) {
        const sight = ray.clone()
        if (i < steps) sight.direction.lerpVectors(from, ray.direction, i / steps).normalize()
        const at = i < steps ? studio.volume.trace(sight, away - room, away + room) : spot
        if (!at) continue
        // Straight back towards you, or the way the land faces.
        const way =
          along === 'view'
            ? sight.direction.clone().negate()
            : studio.volume.facing(at, Math.max(1.5, radius * 0.7))
        live.to([...at.toArray(), ...way.toArray()].map(tidy))
        open(op, op.path.slice(-2))
        seen = sight.direction.clone()
        // Leave the rest of a long way for the next frame.
        if (i < steps && performance.now() - now > 8) {
          mould.at = null
          break
        }
      }
      mould.sight = seen ?? from ?? ray.direction.clone()
      mould.still = now
      mould.grew = null
      // Big strokes take longer to draw, so leave the page room to breathe.
      mould.next = mould.at ? now + (performance.now() - now) * 1.5 : 0
    } else if (last && now - mould.still > pause) {
      const passed = Math.min(0.25, (now - (mould.grew ?? now)) / 1000)
      mould.grew = now
      if (!passed) return
      op.strength = Math.min(strokeLimits.strength[1], op.strength + base * growth * passed)
      op.strength = tidy(op.strength)
      live.again()
      open(op, op.path)
      // Any more often than this looks the same.
      mould.next = now + Math.max(45, (performance.now() - now) * 2)
      $('landReadout').textContent =
        (op.mode === 'Dig' ? 'In ' : 'Out ') + op.strength.toFixed(1) + ' m'
    } else return
    studio.lastStamp = p.clone()
    grass.touch(p.x, p.z, radius)
    motion()
  }
  // Open up the land shapes a digging stroke has reached.
  function open(op, path) {
    if (op.mode !== 'Dig' || !path.length) return
    const { terrain } = studio.volume,
      box = strokeBox({ ...op, path })
    for (const id of op.on ?? []) {
      const mesh = models.get(id)?.children[0],
        hole = terrain.holes(terrain.find(id)).find(({ ops }) => ops?.includes(op))
      if (mesh && hole && !trim(mesh, hole, box)) refit([op])
    }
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
      lands().filter((o) =>
        terrain
          .holes(terrain.find(o.id))
          .some((hole) => (hole.ops ?? [hole]).some((op) => ops.includes(op))),
      ),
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
      room = most.volumes - studio.draft.volumes.length,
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
    if (mode === 'Dig' || mode === 'Grow') return press(p, mode)
    if (!stroke) {
      begin(mode, p, shape)
      stroke.grows = ['Raise', 'Lower', 'Roughen'].includes(mode)
    }
    extend(p)
  }
  function lift() {
    if (bore) drill()
    if (mould) {
      // Finish the way to where you let go.
      for (let i = 0; i < 12 && studio.held && (mould.missed || !mould.at); i++) {
        mould.next = 0
        press(mould.missed || studio.lastStamp, mould.op.mode)
      }
      mould.live.end()
      if (!mould.op.path.length) studio.draft.volumes.pop()
      else {
        // The shapes it cut are built again properly, after a frame without any of this.
        const { op } = mould
        setTimeout(() => {
          if (!studio.draft.volumes.includes(op)) return
          refit([op])
          motion()
        }, 60)
      }
    }
    mould = null
    stroke = null
    studio.reseed()
  }
  // Where the stroke in hand began, which is what its uneven edge is measured from.
  const began = new T.Vector3()
  function strokeStart() {
    const { path } = mould?.op ?? stroke?.op ?? {}
    if (!path?.length) return null
    return path[0].length === 2 ? began.set(path[0][0], 0, path[0][1]) : began.fromArray(path[0])
  }
  return { paint, lift, strokeStart }
}
