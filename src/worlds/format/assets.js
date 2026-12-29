import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { own } from './materials.js'
import { crease, dress, paintFor } from './shading.js'
import { bends, bent } from './deform.js'
import { hitboxes } from './hitboxes.js'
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
import { buildTerrain, shapes } from './terrain.js'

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
export function positionAsset(root, o) {
  root.position.set(o.x, o.y, o.z)
  root.scale.set(o.w, o.h, o.d)
  root.rotation.copy(angles(o))
  if (o.kind === 'Platform' && platformStyles[o.style]) fitPlatform(root, o)
  if (o.kind === 'Terrain') fitTerrain(root, o)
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
    radius: (style?.round || circular(o)) && o.w === o.d && level ? o.w / 2 : undefined,
    studio: true,
  }
}
// A blank round shape stands on a true circle, like the round decks.
function circular(o) {
  const type = settingsType(o)
  if (type !== 'platform' && type !== 'solid') return false
  const f = formOf(type, o.form)
  return f.sides > 16 && !f.hollow && f.arc >= 360
}

// Cut a flat outline into straight strips that run along the world, which is
// all the runner can collide with. Finer strips follow the shape more closely.
function strips(loops, o, scale, bottom, top) {
  const a = T.MathUtils.degToRad(o.yaw),
    [c, s] = [Math.cos(a), Math.sin(a)],
    placed = loops.map((loop) =>
      loop.map(([x, z]) => [
        o.x + x * scale[0] * c + z * scale[1] * s,
        o.z - x * scale[0] * s + z * scale[1] * c,
      ]),
    ),
    zs = placed.flat().map((p) => p[1]),
    [from, to] = [Math.min(...zs), Math.max(...zs)],
    n = T.MathUtils.clamp(Math.ceil((to - from) / 0.75), 3, 28),
    each = (to - from) / n,
    list = []
  for (let i = 0; i < n; i++) {
    const z = from + (i + 0.5) * each,
      hits = []
    for (const loop of placed)
      loop.forEach((p, k) => {
        const q = loop[(k + 1) % loop.length]
        if (p[1] <= z !== q[1] <= z) hits.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]))
      })
    hits.sort((a, b) => a - b)
    for (let k = 0; k + 1 < hits.length; k += 2)
      if (hits[k + 1] - hits[k] > 0.05)
        list.push({
          x: (hits[k] + hits[k + 1]) / 2,
          y: top,
          z,
          w: hits[k + 1] - hits[k],
          d: each,
          bottom,
        })
  }
  return list
}
// A piece's own shape in the world, without the look it was given: leaves stay leaves
// whatever they are made of.
function followed(o) {
  const plain = { ...o, material: null, materials: undefined, effect: null, arrows: [] },
    { geometry } =
      o.kind === 'Platform' ? buildPlatform({ ...plain, guides: 'None' }) : propModel(plain),
    size = o.kind === 'Platform' ? [1, 1, 1] : [o.w, o.h, o.d],
    list = hitboxes(
      geometry,
      new T.Matrix4().compose(
        new T.Vector3(o.x, o.y, o.z),
        new T.Quaternion().setFromEuler(angles(o)),
        new T.Vector3(...size),
      ),
    )
  if (o.kind === 'Platform') geometry.dispose()
  return list
}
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
  const whole = collider(o),
    type = settingsType(o)
  // The map draws the whole piece once.
  const parts = (list) =>
    list.length
      ? list.map((p, i) => ({
          ...whole,
          radius: undefined,
          ...p,
          ...(list.length > 1 && { piece: whole, plan: i ? null : whole }),
        }))
      : [whole]
  const tilted = o.pitch || o.roll
  if (o.kind === 'Platform' && bent(o.form) && !tilted) {
    // Its top stays exactly as it was, and everything below follows the bend.
    const flat = Object.fromEntries(Object.entries(o.form).filter(([key]) => !(key in bends))),
      under = o.y + o.h - Math.min(0.5, o.h / 2),
      deck = colliders({ ...o, repeat: false, form: flat })
        .filter((p) => p.y > o.y + o.h - 0.01)
        .map(({ x, y, z, w, d, radius }) => ({ x, y, z, w, d, radius, bottom: under }))
    // A route can start its step from a top that is one box.
    if (deck.length === 1) deck[0].deck = true
    return parts([
      ...deck,
      ...followed(o)
        .filter((p) => p.bottom < under - 0.05)
        .map((p) => ({ ...p, y: Math.min(p.y, under) })),
    ])
  }
  const exact = o.kind === 'Platform' ? 1 : type === 'solid' || types[type]?.boxes
  if (tilted || bent(o.form) || !exact) return parts(followed(o))
  if (!type) return [whole]
  const f = formOf(type, o.form),
    square = !(o.yaw % 90),
    { boxes } = types[type]
  if (boxes)
    return parts(
      boxes(f, o).flatMap(([x0, y0, z0, x1, y1, z1]) =>
        strips(
          [
            [
              [x0, z0],
              [x1, z0],
              [x1, z1],
              [x0, z1],
            ],
          ],
          o,
          [1, 1],
          o.y + y0,
          o.y + y1,
        ).reduce(square ? joined : (list, p) => [...list, p], []),
      ),
    )
  const levels = slices(f, type === 'platform')
  if (circular(o) && o.w === o.d)
    return parts(
      levels.map(([a, b, s]) => ({
        y: o.y + b * o.h,
        bottom: o.y + a * o.h,
        w: o.w * s,
        d: o.d * s,
        radius: (o.w * s) / 2,
      })),
    )
  const box = f.sides === 4 && !f.notch && !f.hollow && f.arc >= 360 && f.corner < 0.35,
    loops = footprint(f)
  return parts(
    levels.flatMap(([a, b, s]) => {
      const list = strips(loops, o, [o.w * s, o.d * s], o.y + a * o.h, o.y + b * o.h)
      return box && square ? list.reduce(joined, []) : list
    }),
  )
}
// Strips that line up are one box.
function joined(list, p) {
  const last = list.at(-1)
  if (last && Math.abs(last.w - p.w) < 1e-6 && Math.abs(last.x - p.x) < 1e-6 && last.y === p.y) {
    const from = last.z - last.d / 2,
      to = p.z + p.d / 2
    last.z = (from + to) / 2
    last.d = to - from
    return list
  }
  return [...list, { ...p }]
}
