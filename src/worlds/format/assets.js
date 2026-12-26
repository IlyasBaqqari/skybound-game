import * as T from 'three'
import { angles } from '../shared/pieces.js'
import { clear, finish, own } from './materials.js'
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
import { markers, plainTint } from './format.js'
import { surfaces } from './surfaces.js'
import { buildTerrain, shapes } from './terrain.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Asset origins are on the ground. Dimensions double as the collision contract.
export const catalog = {}
function asset(group, name, color, w, h, d, solid = false) {
  catalog[name] = { group, color, w, h, d, solid }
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
// Early drafts used simplified stand-ins. They still load and look the same,
// but new pieces come from the game's builders in styles.js.
const old = (...a) => asset('Earlier draft', ...a)
old('Deck', '#e5ae67', 5, 0.6, 5, true)
old('Bridge', '#b96a38', 4, 0.7, 12, true)
old('Beam', '#ca8449', 1, 0.5, 9, true)
old('Wall', '#9caabd', 2, 7, 10, true)
old('Crate', '#b37339', 2, 2, 2, true)
old('Pillar', '#c1b9aa', 3, 8, 3, true)
old('Island', '#78b555', 7, 3, 7, true)
old('Pine', '#258365', 4, 9, 4)
old('Fir', '#79a8a3', 3, 7, 3)
old('Oak', '#75af43', 6, 8, 6)
old('Palm', '#49b783', 6, 8, 6)
old('Boulder', '#89939f', 4, 3, 4)
old('Bush', '#75ab3e', 2, 1.5, 2)
old('Flower', '#ff9aab', 0.8, 1, 0.8)
old('Crystal', '#72daef', 2, 4, 2)
old('Cabin', '#f0c890', 7, 6, 6)
old('Tower', '#eae0c6', 5, 12, 5)
old('Bench', '#b17744', 3, 1.4, 1)
old('Fence', '#bf8049', 4, 1.5, 0.35)
old('Lamp', '#455068', 1, 5, 1)
old('Flag', '#ff6839', 2, 4, 0.4)
old('Checkpoint', '#50efe1', 2, 3, 1)
old('Finish', '#ff773c', 5, 4, 0.6)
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
  return { ...catalog[kind], kind, name: kind }
}
// What a piece does during a playtest.
export function role(o) {
  if (o.kind === 'Platform') return { check: 'Checkpoint', finish: 'Finish' }[o.style]
  return o.kind
}

export function makeAsset(o, kit) {
  const root = new T.Group(),
    c = o.color,
    k = o.kind,
    wood = o.bark ?? '#82482b',
    dark = '#304558'
  const tint = (n) => new T.Color(c).multiplyScalar(n)
  function part(geo, col, x, y, z, w, h, d) {
    const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: col, flatShading: true }))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.castShadow = m.receiveShadow = true
    root.add(m)
    return m
  }
  const box = (...a) => part(new T.BoxGeometry(), ...a)
  const stone = (...a) => part(new T.DodecahedronGeometry(0.5), ...a)
  const cone = (...a) => part(new T.ConeGeometry(0.5, 1, 8), ...a)
  switch (k) {
    case 'Replica': {
      const geo = new T.BufferGeometry()
      for (const attr of ['position', 'color'])
        geo.setAttribute(attr, new T.Float32BufferAttribute(o.model[attr], 3))
      geo.computeVertexNormals()
      part(geo, c, 0, 0, 0, 1, 1, 1).material.vertexColors = true
      break
    }
    case 'Terrain':
      root.userData.land = kit.land
      root.add(new T.Mesh())
      break
    case 'Platform':
      root.add(new T.Mesh())
      break
    case 'Prop': {
      const { geometry, material } = propModel(o)
      root.userData.built = propKey(o)
      const m = new T.Mesh(geometry.clone(), material.clone())
      if (own(o.color)) m.material.color.set(o.color)
      if (o.effect || o.material)
        clear(finish(m.material, { effect: o.effect }), o.effect === 'glass')
      m.castShadow = m.receiveShadow = true
      root.add(m)
      break
    }
    case 'Pine':
    case 'Fir':
      box(wood, 0, 0.2, 0, 0.11, 0.4, 0.11)
      for (let i = 0; i < (o.layers ?? 3); i++) {
        const t = i / ((o.layers ?? 3) - 1)
        cone(tint(0.75 + t * 0.4), 0, 0.4 + t * 0.4, 0, 1 - t * 0.38, 0.4, 1 - t * 0.38)
      }
      if (k === 'Fir') cone('#f5ffff', 0, 0.9, 0, 0.34, 0.24, 0.34)
      break
    case 'Palm':
      box(wood, 0, 0.39, 0, 0.08, 0.78, 0.08)
      for (let i = 0; i < (o.fronds ?? 7); i++) {
        const a = (i * 2 * Math.PI) / (o.fronds ?? 7)
        stone(
          tint(0.75 + i * 0.08),
          Math.cos(a) * 0.22,
          0.81,
          Math.sin(a) * 0.22,
          0.61,
          0.12,
          0.2,
        ).rotation.set(0, -a, 0.21)
      }
      break
    case 'Oak':
    case 'Flower':
      box(k === 'Oak' ? wood : '#388655', 0, 0.34, 0, 0.11, 0.68, 0.11)
      stone(c, 0, 0.73, 0, 1, 0.62, 1)
      stone(tint(0.77), 0.26, 0.62, 0.15, 0.6, 0.4, 0.55)
      stone(tint(1.2), -0.2, 0.79, 0.1, 0.56, 0.49, 0.58)
      break
    case 'Boulder':
    case 'Bush':
      stone(c, 0, 0.4, 0, 1.06, 1.2, 1.05)
      stone(tint(0.8), 0.32, 0.19, 0.19, 0.52, 0.56, 0.62)
      break
    case 'Crystal':
      for (const s of [-1, 0, 1])
        part(
          new T.OctahedronGeometry(0.5),
          tint(1 + s * 0.25),
          s * 0.26,
          0.42 - Math.abs(s) * 0.17,
          0,
          0.53,
          s ? 0.63 : 1.18,
          0.65,
        ).rotation.z = -s * 0.3
      break
    case 'Tower':
    case 'Cabin':
      box(c, 0, 0.36, 0, 0.87, 0.72, 0.87)
      part(
        new T.ConeGeometry(0.71, 1, 4),
        o.roof ?? (k === 'Tower' ? dark : '#b54d34'),
        0,
        0.85,
        0,
        1,
        0.3,
        1,
      ).rotation.y = Math.PI / 4
      box(wood, 0, 0.2, 0.45, 0.2, 0.4, 0.04)
      for (const x of [-0.29, 0.29]) box(o.glass ?? '#ffe2a1', x, 0.42, 0.45, 0.16, 0.19, 0.035)
      break
    case 'Lamp':
      box(c, 0, 0.4, 0, 0.15, 0.8, 0.15)
      box(c, 0, 0.05, 0, 0.48, 0.1, 0.48)
      box(o.glass ?? '#ffe49c', 0, 0.84, 0, 0.61, 0.18, 0.61)
        .material.emissive.set(o.glass ?? '#ffe49c')
        .multiplyScalar(o.glow ?? 0.5)
      cone(c, 0, 0.965, 0, 1, 0.07, 1)
      break
    case 'Bench':
    case 'Fence':
      for (const x of [-0.4, 0.4]) box(wood, x, 0.5, -0.34, 0.08, 1, 0.27)
      for (const y of [0.53, 0.88]) box(c, 0, y, -0.38, 1, 0.2, 0.22)
      if (k === 'Bench') box(c, 0, 0.43, 0, 1, 0.12, 1)
      break
    case 'Flag':
    case 'Checkpoint':
      box(dark, -0.38, 0.5, 0, 0.06, 1, 0.2)
      box(c, 0.055, 0.82, 0, 0.87, 0.32, 0.2)
      break
    case 'Finish':
      for (const x of [-0.46, 0.46]) box(c, x, 0.5, 0, 0.08, 1, 1)
      box(c, 0, 0.94, 0, 1, 0.12, 1)
      for (let i = 0; i < 10; i++)
        box(i % 2 ? dark : '#ffffff', i * 0.09 - 0.405, 0.94, 0.52, 0.09, 0.08, 0.05)
      break
    case 'Start':
    case 'Portal':
    case 'Route step':
    case 'Puzzle piece':
      root.add(kit.marker(k))
      break
    case 'Collectible':
    case 'Flow bolt':
    case 'Jump':
    case 'Dash':
    case 'Run': {
      const pickup = kit.model(k, o)
      pickup.position.y = k === 'Collectible' ? 1.13 : k === 'Flow bolt' ? 1.15 : 1.55
      root.add(pickup)
      break
    }
    case 'Bridge':
    case 'Deck':
    case 'Beam':
      for (let i = 0; i < o.parts; i++)
        box(tint(i % 2 ? 0.91 : 1), 0, 0.75, (i + 0.5) / o.parts - 0.5, 1, 0.5, 0.96 / o.parts)
      for (const x of [-0.36, 0.36]) box(wood, x, 0.25, 0, 0.12, 0.5, 1)
      if (o.rails)
        for (const x of [-0.46, 0.46]) {
          box(wood, x, 2.2, 0, 0.075, 0.16, 1)
          for (const z of [-0.46, 0, 0.46]) box(wood, x, 1.6, z, 0.065, 1.2, 0.04)
        }
      break
    case 'Island':
      box('#836456', 0, 0.42, 0, 0.96, 0.84, 0.96)
      box(c, 0, 0.91, 0, 1, 0.18, 1)
      break
    case 'Crate':
      box(c, 0, 0.5, 0, 1, 1, 1)
      for (const y of [0.1, 0.9]) box(wood, 0, y, 0, 1.02, 0.1, 1.02)
      break
    default:
      box(c, 0, 0.5, 0, 1, 1, 1)
      box(tint(0.77), 0, 0.92, 0, 1.01, 0.06, 1.01)
  }
  // The kit pieces share a finish. Bake boards, stripes and arrows into a
  // single vertex-coloured mesh, not a draw per plank or marking.
  if (['Deck', 'Beam', 'Bridge'].includes(k)) {
    const pieces = root.children.map((m) => {
      m.updateMatrix()
      const geom = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      geom.applyMatrix4(m.matrix)
      geom.deleteAttribute('uv')
      const colors = new Float32Array(geom.attributes.position.count * 3)
      for (let i = 0; i < colors.length; i += 3) m.material.color.toArray(colors, i)
      geom.setAttribute('color', new T.BufferAttribute(colors, 3))
      return geom
    })
    const usual = root.children[0].material
    const mesh = mergeGeometries(pieces)
    while (root.children.length) dispose(root.children[0])
    const surface = part(mesh, '#ffffff', 0, 0, 0, 1, 1, 1)
    surface.material.vertexColors = true
    surface.material.metalness = usual.metalness
    surface.material.roughness = usual.roughness
  }
  root.userData.id = o.id
  positionAsset(root, o)
  return root
}
// Real pieces keep their board, brick and arrow sizes at any deck size. Rebuild
// them in metres and cancel the scale that the move and resize handles use.
export function fitPlatform(root, o, scale = root.scale) {
  const { x: w, y: h, z: d } = scale,
    key = JSON.stringify([
      o.style,
      o.material,
      w,
      h,
      d,
      o.paint,
      o.color,
      o.sideColor,
      o.effect,
      o.guides,
      o.ink,
      o.arrows,
      o.form,
    ])
  const [old] = root.children
  if (root.userData.built !== key) {
    const next = buildPlatform({ ...o, w, h, d })
    next.material.flatShading = true
    old.geometry.dispose()
    old.material.dispose()
    root.remove(old)
    root.add(next)
    root.userData.built = key
  }
  root.children[0].scale.set(1 / w, 1 / h, 1 / d)
}
// Draw as many copies of a repeated prop as its size has room for.
export function fitProp(root, o, { x: w, y: h, z: d } = root.scale) {
  const now = { ...o, w: Math.abs(w), h: Math.abs(h), d: Math.abs(d) },
    list = copies(now),
    key = propKey(now),
    [mesh] = root.children
  if ((root.userData.copies ?? 1) === list.length && root.userData.built === key) return
  root.userData.copies = list.length
  root.userData.built = key
  const { geometry } = propModel(now)
  mesh.geometry.dispose()
  mesh.geometry = mergeGeometries(
    list.map(({ x, z, w, d }) =>
      geometry.clone().applyMatrix4(new T.Matrix4().makeScale(w, 1, d).setPosition(x, 0, z)),
    ),
  )
}
// Land depends on the ground and on its neighbours, so it is drawn again when
// either changes. Studio says how through kit.land.
export function fitTerrain(root, o, scale = root.scale) {
  const { material, key, options } = root.userData.land(o),
    [old] = root.children
  if (root.userData.built !== key) {
    const next = buildTerrain(o, material, options)
    next.userData.land = true
    old.geometry.dispose()
    root.remove(old)
    root.add(next)
    root.userData.built = key
  }
  root.children[0].scale.set(1 / scale.x, 1 / scale.y, 1 / scale.z)
}
export function positionAsset(root, o) {
  root.position.set(o.x, o.y, o.z)
  root.scale.set(o.w, o.h, o.d)
  root.rotation.copy(angles(o))
  if (o.kind === 'Platform' && platformStyles[o.style]) fitPlatform(root, o)
  if (o.kind === 'Terrain') fitTerrain(root, o)
  if (o.kind === 'Prop') fitProp(root, o)
}
export function dispose(root) {
  root.traverse((n) => {
    n.geometry?.dispose()
    // Land borrows the ground's material.
    if (!n.userData.land) n.material?.dispose()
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
// Everything the runner can touch on a piece. Most need one box. Blank shapes
// with holes, slices, corners, arches or steps are made of several.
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
  if (!type || o.pitch || o.roll) return [whole]
  const f = formOf(type, o.form),
    square = !(o.yaw % 90),
    { boxes } = types[type]
  const parts = (list) =>
    list.length ? list.map((p) => ({ ...whole, radius: undefined, ...p })) : [whole]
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
  if (type !== 'platform' && type !== 'solid') return [whole]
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
