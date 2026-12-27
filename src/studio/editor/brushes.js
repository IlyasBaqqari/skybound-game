import { brushLimits, tipOf } from '../../worlds/format/brush.js'
import { fitTerrain } from '../../worlds/format/assets.js'
import { sculpt } from '../../worlds/format/sculpt.js'

const vec = (v) => ({ x: v.x, y: v.y, z: v.z })

// The terrain brushes and the water tool.
export function createBrushes(studio) {
  const {
    $,
    change,
    grass,
    isArea,
    lands,
    landscapeSource,
    layer,
    models,
    motion,
    notify,
    number,
    orbit,
    refitLand,
    select,
    surface,
    tool,
  } = studio
  function pour(way) {
    for (const k of ['carve', 'hollow']) $(k).classList.toggle('on', k === way)
    $('poolRadius').parentElement.hidden = way === 'hollow'
    $('liquidInfo').textContent =
      way === 'carve'
        ? 'Click the ground to dig and fill a pool. Dig beside existing water to extend it.'
        : 'Click inside a hollow to fill it up to the chosen depth, or to its lowest rim.'
  }
  $('carve').onclick = () => pour('carve')
  $('hollow').onclick = () => pour('hollow')
  pour('carve')
  const brushHelp = {
    Dig: 'Hollow out the surface along your view. Aim into a bank to tunnel.',
    Grow: 'Build outwards from any face. Aim underneath a ledge to extend it downwards.',
    Raise: 'Lift the ground to form hills and ridges.',
    Lower: 'Carve a hollow. Use Water to fill it.',
    Smooth: 'Soften sharp changes without flattening the landscape.',
    Flatten: 'Paint at the elevation of your first click.',
    Plateau: 'Create a raised shelf above your first click.',
    Restore: 'Blend the ground back towards its original elevation.',
  }
  let lastBrush = 'Raise'
  let lastLiquid = 'Water'
  function landTool(id) {
    select(null)
    orbit.mouseButtons.LEFT = null
    $('select').classList.remove('on')
    if (id === 'Paths') {
      studio.brush = id
      return
    }
    if (['Water', 'Lava'].includes(id)) {
      studio.liquid = lastLiquid = id
      $('pond').classList.toggle('on', id === 'Water')
      $('magma').classList.toggle('on', id === 'Lava')
      $('hint').textContent = 'Click the ground to add ' + id.toLowerCase()
      return
    }
    const ball = ['Dig', 'Grow'].includes(id)
    $('worldRadius').limit(...(ball ? brushLimits.dig : brushLimits.radius))
    $('worldRadius').oninput()
    $('strength').parentElement.hidden = ['Smooth', 'Flatten', 'Restore'].includes(id) || ball
    $('hardness').parentElement.hidden = ball
    $('brushTall').parentElement.hidden = !ball
    studio.brush = lastBrush = id
    $('brushInfo').textContent = brushHelp[id]
    tipButtons()
    for (const b of $('brushes').children) b.classList.toggle('on', b.textContent === id)
    $('hint').textContent = id + ' · Hold to repeat · [ ] size · Shift [ ] turn · Alt-drag to orbit'
  }
  // The brush's outline, and whether it works on the ground, on shapes or both.
  let tip = 'round'
  let target = 'both'
  const targetHelp = {
    both: 'Everything under the brush, so hills and the ground change together.',
    ground: 'Only the base ground. Shapes stay as they are, even where they overlap.',
    shapes: 'Only the shapes you placed. The ground around them stays as it is.',
  }
  function tipButtons() {
    for (const b of $('brushTips').children) {
      b.classList.toggle('on', b.dataset.tip === tip)
      // Nothing holds up the middle of a ring once it is dug.
      b.hidden = ball() && b.dataset.tip === 'ring'
    }
    $('brushTarget').hidden = studio.brush === 'Grow'
    for (const id of ['Both', 'Ground', 'Shapes'])
      $('target' + id).classList.toggle('on', id.toLowerCase() === target)
    $('targetInfo').textContent =
      studio.brush === 'Grow' ? 'Growing adds new land, so it works anywhere.' : targetHelp[target]
  }
  $('brushTips').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    tip = b.dataset.tip
    tipButtons()
  }
  for (const id of ['Both', 'Ground', 'Shapes'])
    $('target' + id).onclick = () => {
      target = id.toLowerCase()
      tipButtons()
    }
  // Only what differs from a plain round brush.
  function tipSettings() {
    const turn = number('brushTurn', 0, 360) % 360,
      stretch = number('stretch', 0.1, 10),
      tall = number('brushTall', 0.1, 10),
      op = {}
    if (tip !== 'round' && !(ball() && tip === 'ring')) op.tip = tip
    if (turn && (op.tip || stretch !== 1)) op.turn = turn
    if (stretch !== 1) op.stretch = stretch
    if (ball() && tall !== 1) op.tall = tall
    return op
  }
  function landPage(brushes) {
    $('shapePage').hidden = brushes
    $('brushPage').hidden = !brushes
    $('landShapes').classList.toggle('on', !brushes)
    $('landBrushes').classList.toggle('on', brushes)
    if (brushes) return landTool(lastBrush)
    studio.variants.fillShapes()
    if (studio.brush || studio.liquid) select(null)
  }
  $('landShapes').onclick = () => {
    studio.shapeMode = true
    landPage(false)
  }
  $('landBrushes').onclick = () => {
    studio.shapeMode = false
    landPage(true)
  }
  function openTool(key) {
    studio.routes.draw()
    if (key === 'terrainTab') landPage(!studio.shapeMode)
    else if (key === 'waterTab') landTool(lastLiquid)
    else if (key === 'pathsTab') studio.paths.open()
    else if (key === 'areasTab') select(isArea() ? studio.selected : null)
    else if (studio.brush || studio.liquid || isArea()) select(null)
    else tool('select')
    $('landReadout').textContent = ''
  }
  for (const shape of ['box', 'circle', 'polygon'])
    $('area-' + shape).onclick = () => {
      studio.areas.arm(shape)
      $('select').classList.remove('on')
      orbit.mouseButtons.LEFT = null
    }
  $('boundsShow').onchange = () => select(studio.selected)
  $('pond').onclick = () => landTool('Water')
  $('magma').onclick = () => landTool('Lava')
  $('brushes').onclick = (e) => {
    if (e.target.tagName === 'BUTTON') landTool(e.target.textContent)
  }
  $('presets').onclick = (e) => {
    const preset = { Detail: [4, 0.6, 0.15], Hills: [28, 4, 0.12], Basin: [18, 7, 0.47] }[
      e.target.textContent
    ]
    if (!preset) return
    ;['worldRadius', 'strength', 'hardness'].forEach((k, i) => {
      $(k).value = preset[i]
      $(k).oninput()
    })
    landTool(e.target.textContent === 'Basin' ? 'Lower' : 'Raise')
  }
  // The ground or a land shape, whichever the pointer meets first.
  function landHit() {
    const ground = studio.volume.hit(studio.ray)
    if (target === 'ground' && studio.brush !== 'Grow') return { point: ground, shape: null }
    const [shape] = studio.ray.intersectObjects(
      lands()
        .map((o) => models.get(o.id))
        .filter(Boolean),
      true,
    )
    if (!shape || (ground && studio.ray.ray.origin.distanceTo(ground) <= shape.distance + 0.02))
      return { point: ground, shape: null }
    let root = shape.object
    while (root.parent !== layer) root = root.parent
    return { point: shape.point, shape: root.userData.id }
  }
  const ball = () => studio.brush === 'Dig' || studio.brush === 'Grow'
  // The shapes this brush reaches. One in the air only counts when it is the
  // one you point at, and then the ground below it is left alone.
  function under(p, shape, op) {
    if (target === 'ground') return []
    const { reach } = tipOf(op),
      own = shape && studio.volume.terrain.find(shape)
    if (own?.floating) return [own]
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
  function paint(p, shape) {
    const radius = number('worldRadius', ...(ball() ? brushLimits.dig : brushLimits.radius)),
      settings = tipSettings()
    const now = performance.now()
    if (
      !p ||
      (ball() ? studio.draft.volumes.length >= 800 : studio.draft.brushes.length >= 4000) ||
      (studio.lastStamp &&
        now < studio.nextStamp &&
        (ball() || Math.hypot(p.x - studio.lastStamp.x, p.z - studio.lastStamp.z) < radius * 0.32))
    )
      return
    const parts = ball() ? [] : under(p, shape, { ...settings, radius })
    if (target === 'shapes' && !parts.length && !ball()) return
    if (!studio.lastStamp) change(true)
    studio.lastStamp = p
    if (ball()) {
      const op = { ...vec(p), radius, mode: studio.brush, ...settings }
      if (studio.brush === 'Dig' && target !== 'both') op.target = target
      studio.draft.volumes.push(op)
      studio.volume.update(op)
      studio.volume.land()
      grass.touch(p.x, p.z, radius)
      refitLand(
        lands().filter((o) =>
          studio.volume.terrain.holes(studio.volume.terrain.find(o.id)).includes(op),
        ),
      )
      motion()
      // Big holes take longer to draw, so leave the page room to breathe.
      const spent = performance.now() - now
      studio.nextStamp = now + Math.max(230, spent * 2.5)
      return
    }
    studio.flat ??= p.y
    const stamp = {
      ...vec(p),
      y: studio.flat,
      radius,
      strength: number('strength', ...brushLimits.strength),
      mode: studio.brush,
      hardness: number('hardness', 0, 0.95),
      ...settings,
    }
    if (target !== 'shapes' && !parts[0]?.floating) {
      cover(stamp)
      studio.draft.brushes.push(stamp)
      studio.shorelineDirty =
        sculpt(surface, landscapeSource.ground, studio.original, [stamp], true) ||
        studio.shorelineDirty
    }
    paintShapes(p, parts, stamp)
    grass.touch(p.x, p.z, radius)
    studio.nextStamp = now + Math.max(115, (performance.now() - now) * 2)
    motion()
  }
  // Grow the box around this stroke. The slope changes a little past the brush too.
  function cover(stamp) {
    const { x, z } = stamp,
      r = tipOf(stamp).reach + 5,
      b = studio.stroke
    studio.stroke = {
      x0: Math.min(x - r, b?.x0 ?? Infinity),
      x1: Math.max(x + r, b?.x1 ?? -Infinity),
      z0: Math.min(z - r, b?.z0 ?? Infinity),
      z1: Math.max(z + r, b?.z1 ?? -Infinity),
    }
  }
  // Brush edits on a shape belong to it, so they follow it around.
  function paintShapes(p, parts, stamp) {
    const touched = []
    for (const part of parts) {
      const o = studio.draft.objects.find((item) => item.id === part.o.id),
        [x, z] = part.local(p.x, p.z)
      if ((o.strokes?.length ?? 0) >= 600) {
        notify(o.name + ' has as many strokes as it can hold')
        continue
      }
      const stroke = { ...stamp, x: x / o.w, z: z / o.d, y: studio.flat - o.y }
      if (stroke.tip || stroke.stretch)
        stroke.turn = ((((stroke.turn ?? 0) - o.yaw) % 360) + 360) % 360 || undefined
      o.strokes = [...(o.strokes ?? []), stroke]
      touched.push(o)
    }
    if (!touched.length) return
    studio.volume.land()
    for (const o of touched) fitTerrain(models.get(o.id), o)
    studio.shorelineDirty = true
  }
  Object.assign(studio, { landTool, tipSettings, openTool, landHit, ball, paint })
}
