import * as T from 'three'
import { fitProp, fitTerrain, positionAsset, fitPlatform } from '../../worlds/format/assets.js'
import { extrusion } from '../extrude.js'

const clamp = T.MathUtils.clamp
const vec = (v) => ({ x: v.x, y: v.y, z: v.z })

// The arrows, rings and face handles in the view.
export function createHandles(studio) {
  const {
    $,
    camera,
    change,
    commitSource,
    current,
    dim,
    fields,
    gizmo,
    isArea,
    isGroup,
    models,
    motion,
    moveGroup,
    native,
    orbit,
    past,
    setDirty,
    snap,
    updateModel,
  } = studio
  const drawFaces = extrusion(
    $,
    camera,
    current,
    change,
    (s) => {
      if (s.kind === 'Terrain') studio.volume.land()
      if (s.kind === 'Land') studio.sketchLandPieces()
      positionAsset(models.get(s.id), s)
      if (isArea()) studio.areas.follow(s)
      else commitSource()
      fields()
      motion()
    },
    snap,
    () => updateModel(current()),
  )
  $('snap').onchange = () => gizmo.setTranslationSnap(snap() || null)
  let moved = false
  gizmo.addEventListener('dragging-changed', (e) => {
    studio.dragging = e.value
    orbit.enabled = !studio.dragging
    if (studio.dragging) {
      moved = false
      change()
      dim()
    } else {
      // A click on a handle that moved nothing leaves no undo step.
      if (!moved) {
        past.pop()
        setDirty(studio.dirty)
      }
      if (current()) updateModel(current())
    }
  })
  gizmo.addEventListener('objectChange', () => {
    const m = gizmo.object,
      o = current()
    if (!m || !o) return
    moved = true
    const most = isArea() || isGroup() ? 1200 : o.kind === 'Terrain' ? 900 : 400
    Object.assign(o, vec(m.position), {
      w: clamp(m.scale.x, 0.1, most),
      h: clamp(m.scale.y, 0.1, most),
      d: clamp(m.scale.z, 0.1, most),
    })
    const rot = m.rotation.clone().reorder('YXZ')
    o.pitch = T.MathUtils.radToDeg(rot.x)
    o.yaw = T.MathUtils.radToDeg(rot.y)
    o.roll = T.MathUtils.radToDeg(rot.z)
    if (o.native) native.apply(o)
    if (isArea()) studio.areas.follow(o)
    if (isGroup()) moveGroup()
    if (o.kind === 'Platform') fitPlatform(m, o)
    if (o.kind === 'Prop') fitProp(m, o)
    if (o.kind === 'Land') {
      positionAsset(m, o)
      studio.sketchLandPieces()
    }
    if (o.kind === 'Terrain') {
      studio.volume.land()
      fitTerrain(m, o)
    }
    fields()
  })
  Object.assign(studio, { drawFaces })
}
