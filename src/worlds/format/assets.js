import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { own } from './materials.js'
import { crease, dress, paintFor } from './shading.js'
import { bent } from './deform.js'
import { placeShape, prism, shapesOf } from './hitboxes.js'
import { footprint, formOf, slices, types } from './generic.js'
import {
  buildPlatform,
  copies,
  platformStyles,
  propKey,
  propModel,
  propStyles,
  settingsType,
} from './styles.js'
import { markers, pickupName, plainTint } from './format.js'
import { surfaces } from './surfaces.js'
import { pieceDefaults, pieceModel, pieceShapes, startOf } from './land-pieces.js'
import { buildTerrain, faceOf, shapes } from './terrain.js'

// Asset origins are on the ground. Dimensions double as the collision contract.
export const catalog = {}
// `group` on a piece means pieces that are edited together, so this is not called that.
function asset(section, name, color, w, h, d, solid = false) {
  catalog[name] = { section, color, w, h, d, solid }
}
asset('Platforms', 'Platform', '#ffffff', 5, 1.4, 5, true)
asset('Props', 'Prop', '#ffffff', 4, 8, 4)
asset('Gameplay', 'Collectible', '#ffc446', 1, 1, 1)
asset('Gameplay', 'Jump', '#51caff', 1, 1, 1)
asset('Gameplay', 'Dash', '#c899ff', 1, 1, 1)
asset('Gameplay', 'Run', '#ffd457', 1, 1, 1)
asset('Gameplay', 'Flow bolt', '#9dff45', 1, 1, 1)
asset('Terrain', 'Terrain', '#ffffff', 20, 6, 20)
asset('Terrain', 'Land', '#ffffff', 40, 10, 40)
asset('Terrain', 'Replica', '#ffffff', 1, 1, 1)
for (const [name, { w, h, d }] of Object.entries(markers)) asset('World', name, '#ffffff', w, h, d)
export const gameplay = ['Collectible', 'Jump', 'Dash', 'Run', 'Flow bolt']
export const guideStyles = ['None', 'Sides', 'Border', 'Launch', 'Wall run']
export const newArrow = () => ({ x: 0, z: 0, angle: 0, size: 1, count: 1, color: '#ffba34' })
// A ready-to-place piece in one of the game's own styles.
export function variant(kind, id, material = null) {
  if (kind === 'Platform') {
    const { name, w, h, d, paint, tint } = platformStyles[id]
    return {
      ...catalog.Platform,
      kind,
      style: id,
      material,
      name: material ? surfaces[material].name + ' ' + name.toLowerCase() : name,
      w,
      h,
      d,
      paint,
      color: tint ? plainTint(material) : '#ffffff',
      guides: 'None',
      ink: '#fff3cd',
      arrows: [],
    }
  }
  if (kind === 'Prop') {
    const { name, solid } = propStyles[id],
      size = propModel(id).size
    const [w, h, d] = size.toArray().map((n) => Math.max(0.1, Math.round(n * 100) / 100))
    return { ...catalog.Prop, kind, style: id, name, w, h, d, solid }
  }
  if (kind === 'Terrain') {
    const { name, size, options } = shapes[id],
      [w, h, d] = size
    return { ...catalog.Terrain, kind, shape: id, name, w, h, d, ...options }
  }
  if (kind === 'Land') {
    const { name } = pieceShapes[id],
      { size, options } = startOf(id),
      [w, h, d] = size
    return {
      ...catalog.Land,
      kind,
      shape: id,
      name,
      w,
      h,
      d,
      ...pieceDefaults,
      ...options,
      surface: 'ground',
      sides: 'auto',
    }
  }
  return { ...catalog[kind], kind, name: pickupName(kind) }
}
// What a piece does during a playtest.
export function role(o) {
  if (o.kind === 'Platform') return { check: 'Checkpoint', finish: 'Finish' }[o.style]
  return o.kind
}

// One piece on its own, for editing and thumbnails. `kit` draws the parts that
// belong to the world, such as its collectibles and its land.
export function makeAsset(o, kit) {
  const root = new T.Group()
  if (o.kind === 'Terrain') root.userData.land = kit.land
  else if (o.kind === 'Replica') root.add(copyOf(o))
  else if (o.kind === 'Group') for (const one of o.pieces) root.add(makeAsset(one, kit))
  else if (markers[o.kind]) root.add(kit.marker(o.kind))
  else if (gameplay.includes(o.kind)) {
    const pickup = kit.model(o.kind, o)
    pickup.position.y = { Collectible: 1.13, 'Flow bolt': 1.15, Run: 1.95 }[o.kind] ?? 1.55
    root.add(pickup)
  }
  root.userData.id = o.id
  positionAsset(root, o)
  return root
}
// A copy of an original piece, kept as loose triangles.
function copyOf({ model }) {
  const geometry = new T.BufferGeometry()
  for (const name of ['position', 'color'])
    geometry.setAttribute(name, new T.Float32BufferAttribute(model[name], 3))
  const mesh = new T.Mesh(crease(dress(geometry)), paintFor(geometry))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
// Swap in a newly drawn model, and cancel the scale that the handles use.
function wear(root, mesh, key) {
  for (const old of [...root.children]) dispose(old)
  root.add(mesh)
  root.userData.built = key
}
const unstretch = (root, { x, y, z }) => root.children[0].scale.set(1 / x, 1 / y, 1 / z)

// Real pieces keep their board, brick and arrow sizes at any deck size, so they
// are built again in metres.
const looks = ['style', 'material', 'materials', 'sides', 'paint', 'color', 'sideColor', 'effect']
export function fitPlatform(root, o, scale = root.scale) {
  const { x: w, y: h, z: d } = scale,
    key = JSON.stringify([w, h, d, looks.map((k) => o[k]), o.guides, o.ink, o.arrows, o.form])
  if (root.userData.built !== key) wear(root, buildPlatform({ ...o, w, h, d }), key)
  unstretch(root, scale)
}
// Draw as many copies of a repeated prop as its size has room for. Leaves are
// shaded by the size of each copy, so the copies carry it rather than the root.
export function fitProp(root, o, scale = root.scale) {
  const [w, h, d] = scale.toArray().map(Math.abs),
    now = { ...o, w, h, d },
    list = copies(now),
    key = JSON.stringify([o.style, o.color, list.length]) + propKey(now)
  if (root.userData.built !== key) {
    const { geometry } = propModel(now),
      mesh = new T.InstancedMesh(geometry, paintFor(geometry, o.effect), list.length),
      tint = own(o.color) && new T.Color(o.color)
    if (tint) for (let i = 0; i < list.length; i++) mesh.setColorAt(i, tint)
    mesh.castShadow = o.effect !== 'glass'
    mesh.receiveShadow = true
    wear(root, mesh, key)
  }
  const [mesh] = root.children,
    at = new T.Matrix4()
  list.forEach((copy, i) =>
    mesh.setMatrixAt(
      i,
      at.makeScale(copy.w * w, h, copy.d * d).setPosition(copy.x * w, 0, copy.z * d),
    ),
  )
  mesh.instanceMatrix.needsUpdate = true
  mesh.boundingBox = mesh.boundingSphere = null
  unstretch(root, scale)
}
// Land depends on the ground and on its neighbours, so it is drawn again when
// either changes. Studio says how through kit.land.
export function fitTerrain(root, o, scale = root.scale) {
  const { material, key, options } = root.userData.land(o)
  if (root.userData.built !== key) wear(root, buildTerrain(o, material, options), key)
  unstretch(root, scale)
}
// Land pieces are drawn as part of the land, so theirs is a model that only shows in pictures
// and while the pointer is over it.
const unseen = new T.MeshBasicMaterial({ visible: false })
unseen.userData.shared = true
function fitPiece(root, o) {
  const key = JSON.stringify([
    [o.shape, o.w, o.h, o.d, o.sharp, o.bumps, o.cliffs, o.seed],
    [o.leanX, o.leanZ, o.points],
  ])
  if (root.userData.built !== key) {
    const mesh = new T.Mesh(pieceModel(o), unseen)
    mesh.raycast = () => {}
    if (!root.userData.id) {
      const { position, normal } = mesh.geometry.attributes,
        colors = new Float32Array(position.count * 3),
        look = faceOf(o, 'grass'),
        // Bare rock shows where it is steep, as it does in the world.
        rock = o.surface === 'ground' && new T.Color(surfaces.grass.high[1]).toArray(),
        way = new T.Vector3()
      for (let i = 0; i < position.count; i++) {
        way.fromBufferAttribute(normal, i)
        colors.set(rock && way.y < 0.78 ? rock : look(way).color, i * 3)
      }
      mesh.geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
      mesh.material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })
    }
    wear(root, mesh, key)
  }
  unstretch(root, root.scale)
}
export function positionAsset(root, o) {
  root.position.set(o.x, o.y, o.z)
  root.scale.set(o.w, o.h, o.d)
  root.rotation.copy(angles(o))
  if (o.kind === 'Platform' && platformStyles[o.style]) fitPlatform(root, o)
  if (o.kind === 'Terrain') fitTerrain(root, o)
  if (o.kind === 'Land') fitPiece(root, o)
  if (o.kind === 'Prop') fitProp(root, o)
}
// Throw a piece away, but not the paints and models it shares with others.
export function dispose(root) {
  root.traverse((n) => {
    if (!n.geometry?.userData.shared) n.geometry?.dispose()
    if (n.isInstancedMesh) n.dispose()
    if (!n.material?.userData.shared) n.material?.dispose()
  })
  root.removeFromParent()
}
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
    studio: true,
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
function solids(o) {
  const { w, h, d, kind, style, form } = o,
    key = JSON.stringify([kind, style, w, h, d, form])
  if (!known.has(key)) known.set(key, plainSolids(o) ?? shapesOf(...modelOf(o)))
  if (known.size > 600) known.delete(known.keys().next().value)
  return known.get(key)
}
function modelOf(o) {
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
