import * as T from 'three'
import { tipOf } from '../../worlds/format/brush.js'
import { dispose } from '../assets.js'

// What the pointer is over, and what a press, drag or click does there.
export function createPointer(studio) {
  const {
    $,
    ball,
    camera,
    chrome,
    fields,
    gizmo,
    helpers,
    invalidate,
    isLevel,
    landHit,
    layer,
    mask,
    models,
    native,
    notify,
    paint,
    picked,
    place,
    props,
    settle,
    renderer,
    select,
    session,
    spread,
    spreading,
    surface,
    tipSettings,
    ui,
    viewport,
  } = studio
  const ray = new T.Raycaster()
  function cast(x, y) {
    // The camera may have moved since the last frame.
    camera.updateMatrixWorld()
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  }
  function hit() {
    const ground = studio.volume.hit(ray),
      reach = ground ? ray.ray.origin.distanceTo(ground) : Infinity,
      [model] = ray.intersectObjects(
        layer.children.filter((m) => m !== props.root && m.visible),
        true,
      ),
      solid = [model, props.hit(ray.ray), native.pick(ray)]
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance)[0]
    return solid && solid.distance < reach ? solid.point : ground
  }
  let down,
    // What was selected before the first press of a double click.
    held = null,
    pressed = 0
  let hover
  let hoverId
  const ring = new T.Mesh(
    new T.RingGeometry(0.96, 1, 144).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x76ffe1,
      depthTest: false,
      transparent: true,
      opacity: 0.92,
      side: T.DoubleSide,
    }),
  )
  ring.visible = false
  ring.renderOrder = 120
  helpers.add(ring)
  function clearHover() {
    invalidate()
    mask.hide()
    ring.visible = false
    if (hover) {
      dispose(hover)
      hover = null
      hoverId = null
    }
    viewport.style.cursor = ''
  }
  function pick() {
    if (chrome.tool === 'areasTab') return studio.areas.pick(ray)
    // Out of bounds boxes surround a course, so anything else comes first.
    return pickPiece() ?? (isLevel() ? studio.areas.pick(ray) : null)
  }
  function pickPiece() {
    // Props are found through their lists, as only the ones in view are drawn.
    const land = studio.draft.objects.some((o) => o.kind === 'Land')
        ? studio.volume.hit(ray)
        : null,
      piece = land && studio.volume.pieceAt(land),
      reach = piece ? ray.ray.origin.distanceTo(land) : Infinity,
      [model] = ray.intersectObjects(studio.reachable(), true),
      prop = props.root.visible ? props.hit(ray.ray, studio.isLocked) : null,
      stock = native.pick(ray),
      near = (hit) => hit?.distance ?? Infinity
    if (reach < Math.min(near(model), near(prop), near(stock)))
      return studio.isLocked(piece.id) ? null : piece.id
    if (near(stock) < Math.min(near(model), near(prop))) return stock.piece?.id ?? null
    if (near(prop) < near(model)) return prop.id
    if (!model) return null
    let obj = model.object
    while (obj.parent !== layer) obj = obj.parent
    return obj.userData.id
  }
  // `many` is for several pieces at once that are not a group.
  function preview(id, many = null) {
    if (studio.areas.get(id) || (!id && studio.areas.visible)) {
      clearHover()
      studio.areas.highlight(id ?? studio.selected)
      viewport.style.cursor = id ? 'pointer' : ''
      if (id) $('hint').textContent = studio.areas.get(id).name + ' · Click to edit'
      return
    }
    if (id === hoverId) return
    clearHover()
    if (!id) {
      $('hint').textContent = 'Click to select · Drag to orbit · F to focus'
      return
    }
    const r = native.entries.get(id)
    const together = r
      ? []
      : many?.length > 1
        ? studio.draft.objects.filter((p) => many.includes(p.id))
        : studio.groups.members(id)
    const o = r
      ? (studio.draft.edits[id] ?? native.describe(r))
      : together.length
        ? { name: many ? studio.groups.titleOf(together) : studio.groups.nameOf(id, together) }
        : studio.draft.objects.find((m) => m.id === id)
    if (!o || o.removed) return
    hoverId = id
    hover = new T.Group()
    const mat = new T.MeshBasicMaterial({
      color: 0x83ffed,
      opacity: 0.32,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    function highlight(geometry, matrix) {
      const m = new T.Mesh(geometry, mat)
      m.applyMatrix4(matrix)
      hover.add(m)
    }
    if (r && !r.root) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(native.pieces.soup(r).position, 3))
      // The outline follows a piece that has been moved.
      highlight(g, r.stand ? native.moved(r) : native.matrixFor(o, native.describe(r)))
    } else if (r) r.root.traverse(outlineMesh)
    else {
      const ids = together.length ? together.map((p) => p.id) : [id]
      hover.add(props.glow(ids, mat))
      for (const one of ids.slice(0, 150)) models.get(one)?.traverse(outlineMesh)
    }
    function outlineMesh(n) {
      if (n.isMesh) highlight(n.geometry.clone(), n.matrixWorld)
    }
    helpers.add(hover)
    $('hint').textContent = o.name + ' · Click to select'
    viewport.style.cursor = 'pointer'
  }
  function cursor(e) {
    cast(e.clientX, e.clientY)
    if (studio.areas.armed) {
      const p = studio.basins.hit(ray, studio.volume.hit(ray))
      if (studio.painting) studio.areas.move(p)
      return
    }
    if (studio.brush || studio.liquid) {
      const drawn = { Paths: studio.paths, Region: studio.landscape }[studio.brush],
        { point, shape } = studio.liquid || drawn ? {} : landHit(),
        p = studio.liquid
          ? studio.basins.hit(ray, studio.volume.hit(ray))
          : (point ?? studio.volume.hit(ray)),
        own = shape && studio.volume.terrain.find(shape)
      if (!p) mask.hide()
      if (drawn) {
        if (studio.painting) drawn.move(p)
        return
      }
      ring.visible = !!p && !ball()
      if (p) {
        ring.position.copy(p)
        const size = studio.liquid
            ? $('hollow').classList.contains('on')
              ? 1
              : +$('poolRadius').value
            : +$('worldRadius').value,
          settings = studio.liquid ? {} : { ...tipSettings(), ...studio.edgePreview(e, ray.ray) },
          edge = tipOf({ radius: 1, ...settings }).at
        mask.show(
          p,
          size,
          ball(),
          studio.liquid === 'Lava' ||
            ['Dig', 'Tunnel', 'Lower'].includes(studio.brush && using(e).id)
            ? 0xff7640
            : studio.liquid
              ? 0x45baff
              : 0x76ffe1,
          settings,
        )
        ring.scale.set(size, 1, size)
        const vertices = ring.geometry.attributes.position
        for (let i = 0; i < vertices.count; i++) {
          const a = ((i % 145) / 144) * Math.PI * 2,
            far = (i < 145 ? 0.96 : 1) / edge(Math.cos(a), Math.sin(a))
          vertices.setX(i, Math.cos(a) * far)
          vertices.setZ(i, Math.sin(a) * far)
          const x = p.x + vertices.getX(i) * size,
            z = p.z + vertices.getZ(i) * size,
            depth = own?.floating ? own.depthAt(...own.local(x, z)) : 0,
            y = depth > 0 ? own.top(depth, ...own.local(x, z)) : surface.height(x, z)
          vertices.setY(i, Number.isFinite(y) ? y - p.y + 0.08 : 0)
        }
        vertices.needsUpdate = true
        ring.frustumCulled = false
        ring.material.color.set(
          studio.liquid === 'Lava' ? 0xff7536 : studio.liquid ? 0x66dcff : 0x76ffe1,
        )
        $('landReadout').textContent =
          'X ' + p.x.toFixed(1) + '   Y ' + p.y.toFixed(1) + '   Z ' + p.z.toFixed(1)
      }
      if (studio.painting) {
        studio.held = e
        paint(p, shape)
      }
    } else if (
      !studio.asset ||
      (studio.asset === 'Collectible' && !studio.relocate && !studio.draft.world && !session.mode)
    )
      preview(picked(pick()))
    else if (spreading()) {
      const p = studio.volume.hit(ray)
      if (p) mask.show(p, spread().radius, false, 0x76ffe1)
      else mask.hide()
    }
  }
  viewport.addEventListener('pointermove', (e) => {
    if (!e.buttons || studio.painting) studio.pointer = e
  })
  viewport.addEventListener('pointerleave', () => {
    studio.pointer = null
    clearHover()
  })
  viewport.addEventListener('pointerdown', (e) => {
    ui.activeElement?.blur()
    if (e.timeStamp - pressed > 500) held = studio.selected
    pressed = e.timeStamp
    studio.dropPoint()
    studio.pointer = null
    clearHover()
    down =
      !e.altKey && e.button === 0 && !studio.dragging && (!gizmo.object || !gizmo.axis)
        ? [e.clientX, e.clientY]
        : null
    if (studio.areas.armed && down) {
      cast(e.clientX, e.clientY)
      studio.painting = studio.areas.down(studio.basins.hit(ray, studio.volume.hit(ray)))
      if (studio.painting) viewport.setPointerCapture(e.pointerId)
      return
    }
    if (studio.brush && down) {
      cast(e.clientX, e.clientY)
      studio.painting = true
      studio.stroking = studio.strokeFor(e)
      studio.lastStamp = null
      viewport.setPointerCapture(e.pointerId)
      if (studio.brush === 'Paths') return studio.paths.down(studio.volume.hit(ray))
      if (studio.brush === 'Region') return studio.landscape.down(studio.volume.hit(ray))
      cursor(e)
    }
  })
  // The tool a press would use now, or the one being used.
  const using = (e) => (studio.painting ? studio.stroking : studio.strokeFor(e))
  function endStroke() {
    if (studio.painting && studio.stroking) studio.lift()
    if (studio.areas.armed && studio.painting) studio.areas.up()
    studio.held = null
    studio.pointer = null
    if (studio.painting && studio.brush === 'Paths') studio.paths.up()
    if (studio.painting && studio.brush === 'Region') studio.landscape.up()
    if (studio.painting && studio.lastStamp) {
      renderer.shadowMap.needsUpdate = true
      if (studio.stroke) settle(studio.stroke)
      studio.stroke = null
      fields()
      studio.bare = true
      // The sea is only drawn again when an edit reached it.
      const shore = studio.shorelineDirty || studio.finishing?.shore
      studio.finishing = Object.assign(() => studio.basins.rebuild(shore), { shore })
      studio.shorelineDirty = false
      studio.invalidate()
      studio.minimap.refresh()
    }
    studio.painting = false
    studio.stroking = null
    studio.lastStamp = null
  }
  // Twice on a land piece that is already selected adds a point to it there.
  viewport.addEventListener('dblclick', (e) => {
    if (studio.brush || studio.liquid || studio.asset || held !== studio.selected) return
    cast(e.clientX, e.clientY)
    const p = studio.volume.hit(ray)
    if (p) studio.addPoint(p)
  })
  viewport.addEventListener('pointercancel', endStroke)
  window.addEventListener('blur', endStroke)
  viewport.addEventListener('pointerup', (e) => {
    if (studio.painting && studio.areas.armed) {
      cast(e.clientX, e.clientY)
      studio.painting = false
      down = null
      studio.areas.up(studio.basins.hit(ray, studio.volume.hit(ray)))
      return
    }
    if (studio.painting) {
      if (
        ['Paths', 'Region'].includes(studio.brush) ||
        (studio.held && (e.clientX !== studio.held.clientX || e.clientY !== studio.held.clientY))
      )
        cursor(e)
      endStroke()
      down = null
      return
    }
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    down = null
    cast(e.clientX, e.clientY)
    if (studio.routes.adding) {
      studio.routes.add(pick(), hit())
    } else if (studio.liquid) {
      studio.basins.fill(studio.liquid, studio.basins.hit(ray, studio.volume.hit(ray)))
    } else if (
      studio.asset === 'Collectible' &&
      !studio.relocate &&
      !studio.draft.world &&
      !session.mode
    ) {
      const r = native.entries.get(pick())
      if (!r?.ring) return notify('Choose an existing collectible, or use Scene to find one')
      studio.relocate = studio.draft.edits[r.id] ?? native.describe(r)
      $('hint').textContent = 'Click a new surface to move this collectible'
    } else if (studio.asset) {
      const p = hit()
      if (p) place(p, e.shiftKey)
      else notify('Aim at terrain or a structure')
    } else if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const id = pick()
      if (id) studio.pickMore(id)
    } else {
      select(picked(pick()))
    }
  })
  Object.assign(studio, { ray, cast, hit, ring, preview, clearHover, cursor })
}
