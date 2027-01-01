import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { bent } from './deform.js'
import { placeShape, prism, shapesOf } from './hitboxes.js'
import { footprint, formOf, slices, types } from './generic.js'
import { copyGeometry } from './shading.js'
import { buildPlatform, copies, platformStyles, propModel, settingsType } from './styles.js'

// What the runner can touch on a placed piece. The box around the whole of it comes first, then
// the shapes inside that box.
export function collider(o) {
  const box = new T.Box3(new T.Vector3(-o.w / 2, 0, -o.d / 2), new T.Vector3(o.w / 2, o.h, o.d / 2))
  box.applyMatrix4(new T.Matrix4().makeRotationFromEuler(angles(o)))
  const centre = box.getCenter(new T.Vector3()),
    style = o.kind === 'Platform' ? platformStyles[o.style] : null
  const level = !o.pitch && !o.roll
  return {
    x: o.x + centre.x,
    y: o.y + box.max.y,
    z: o.z + centre.z,
    w: box.max.x - box.min.x,
    d: box.max.z - box.min.z,
    // Bridges and piers can be walked or swum beneath.
    bottom: style?.open && level ? o.y + o.h - Math.min(o.h, style.open) : o.y + box.min.y,
    kind: style?.kind ?? 'deck',
    striped: style?.striped || o.guides === 'Wall run' || undefined,
    radius:
      (style?.round || circular(o)) && o.w === o.d && level && !bent(o.form) ? o.w / 2 : undefined,
    // Placed from a world file or a draft, and not built by the game's own worlds.
    placed: true,
  }
}
// A blank round shape stands on a true circle, like the round decks.
function circular(o) {
  const type = settingsType(o)
  if (type !== 'platform' && type !== 'solid') return false
  const f = formOf(type, o.form)
  return f.sides > 16 && !f.hollow && f.arc >= 360 && !(f.dome && type === 'solid')
}

// The shapes that make up a piece, before it is turned and put in its place. Plain ones come
// from their settings. Anything bent, hollow or uneven is worked out from its model.
const known = new Map()
// A copy of an original piece is known by its triangles, which never change.
const copied = new WeakMap()
let count = 0
function solids(o) {
  const { w, h, d, kind, style, form, model } = o
  if (model && !copied.has(model)) copied.set(model, ++count)
  const key = JSON.stringify([kind, style, w, h, d, form, copied.get(model)])
  if (!known.has(key)) known.set(key, plainSolids(o) ?? shapesOf(...modelOf(o)))
  if (known.size > 600) known.delete(known.keys().next().value)
  return known.get(key)
}
function modelOf(o) {
  if (o.kind === 'Replica') return [copyGeometry(o.model), [o.w, o.h, o.d]]
  const plain = { ...o, material: null, materials: undefined, effect: null, arrows: [] }
  // Leaves stay leaves whatever they are made of.
  return o.kind === 'Platform'
    ? [buildPlatform({ ...plain, guides: 'None' }).geometry, [1, 1, 1]]
    : [propModel(plain).geometry, [o.w, o.h, o.d]]
}
function plainSolids(o) {
  const { w, h, d } = o,
    type = settingsType(o)
  if (bent(o.form)) return null
  const block = (x0, y0, z0, x1, y1, z1) =>
    prism(
      [
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ],
      y0,
      y1,
    )
  if (!type) {
    if (o.kind !== 'Platform') return null
    const { open, round } = platformStyles[o.style] ?? {},
      bottom = open ? h - Math.min(h, open) : 0
    if (!round) return [block(-w / 2, bottom, -d / 2, w / 2, h, d / 2)]
    return [prism(ring(w, d), bottom, h)]
  }
  const f = formOf(type, o.form)
  if (type === 'platform' || type === 'solid') {
    if (f.notch || f.hollow || f.arc < 360 || (f.dome && type === 'solid')) return null
    const [loop] = footprint(f),
      outline = loop.filter((_, i) => loop.length <= 24 || i % 2 === 0)
    return slices(f, type === 'platform').map(([low, high, s]) =>
      prism(
        outline.map(([x, z]) => [x * w * s, z * d * s]),
        low * h,
        high * h,
      ),
    )
  }
  const { boxes } = types[type]
  // A pitched roof is a slope, so it comes from the model.
  if (!boxes || (f.roof && f.roof !== 'flat')) return null
  return boxes(f, o).map((box) => block(...box))
}
const ring = (w, d) =>
  Array.from({ length: 24 }, (_, i) => [
    (w / 2) * Math.sin((i * Math.PI) / 12),
    (d / 2) * Math.cos((i * Math.PI) / 12),
  ])
// Everything the runner can touch on a piece. Most need one box, or a few along their
// outline. Anything bent, tilted or uneven follows its model.
export function colliders(o) {
  const list = o.repeat ? copies(o) : []
  if (list.length > 1) {
    const [c, s] = [Math.cos(T.MathUtils.degToRad(o.yaw)), Math.sin(T.MathUtils.degToRad(o.yaw))]
    return list.flatMap(({ x, z, w, d }) => {
      const [px, pz] = [x * o.w, z * o.d]
      return colliders({
        ...o,
        repeat: false,
        x: o.x + px * c + pz * s,
        z: o.z - px * s + pz * c,
        w: o.w * w,
        d: o.d * d,
      })
    })
  }
  const whole = collider(o)
  // A round deck that stands level is a true circle.
  if (whole.radius) return rounds(o, whole)
  const turn = new T.Matrix4().makeRotationFromEuler(angles(o)).elements,
    rows = [0, 4, 8, 1, 5, 9, 2, 6, 10].map((n) => turn[n]),
    shapes = solids(o).map((shape) => placeShape(shape, rows, o)),
    top = shapes.reduce((high, s) => Math.max(high, s.y), -Infinity),
    level = shapes.filter((s) => !s.sloped && s.y > top - 0.01)
  if (!shapes.length) return [whole]
  // A route can start its step from a top that is one shape.
  if (o.kind === 'Platform' && level.length === 1) {
    level[0].deck = true
    shapes.sort((a, b) => !!b.deck - !!a.deck)
  }
  // The map draws the whole piece once.
  return shapes.map((shape, i) => ({
    ...whole,
    ...shape,
    ...(shapes.length > 1 && { piece: whole, plan: i ? null : whole }),
  }))
}
function rounds(o, whole) {
  const type = settingsType(o)
  if (!type) return [whole]
  const list = slices(formOf(type, o.form), type === 'platform')
  return list.map(([a, b, s], i) => ({
    ...whole,
    y: o.y + b * o.h,
    bottom: o.y + a * o.h,
    w: o.w * s,
    d: o.d * s,
    radius: (o.w * s) / 2,
    ...(list.length > 1 && { piece: whole, plan: i ? null : whole }),
  }))
}
