import * as T from 'three'

// Asset origins are on the ground. Dimensions double as the collision contract.
export const catalog = {}
function asset(group, name, color, w, h, d, solid = false) {
  catalog[name] = { group, color, w, h, d, solid }
}
asset('Traversal', 'Deck', '#e5ae67', 5, 0.6, 5, true)
asset('Traversal', 'Bridge', '#b96a38', 4, 0.7, 12, true)
asset('Traversal', 'Beam', '#ca8449', 1, 0.5, 9, true)
asset('Traversal', 'Wall', '#9caabd', 2, 7, 10, true)
asset('Traversal', 'Crate', '#b37339', 2, 2, 2, true)
asset('Traversal', 'Pillar', '#c1b9aa', 3, 8, 3, true)
asset('Traversal', 'Island', '#78b555', 7, 3, 7, true)
asset('Nature', 'Pine', '#258365', 4, 9, 4)
asset('Nature', 'Fir', '#79a8a3', 3, 7, 3)
asset('Nature', 'Oak', '#75af43', 6, 8, 6)
asset('Nature', 'Palm', '#49b783', 6, 8, 6)
asset('Nature', 'Boulder', '#89939f', 4, 3, 4)
asset('Nature', 'Bush', '#75ab3e', 2, 1.5, 2)
asset('Nature', 'Flower', '#ff9aab', 0.8, 1, 0.8)
asset('Nature', 'Crystal', '#72daef', 2, 4, 2)
asset('Town', 'Cabin', '#f0c890', 7, 6, 6)
asset('Town', 'Tower', '#eae0c6', 5, 12, 5)
asset('Town', 'Bench', '#b17744', 3, 1.4, 1)
asset('Town', 'Fence', '#bf8049', 4, 1.5, 0.35)
asset('Town', 'Lamp', '#455068', 1, 5, 1)
asset('Town', 'Flag', '#ff6839', 2, 4, 0.4)
asset('Course', 'Checkpoint', '#50efe1', 2, 3, 1)
asset('Course', 'Collectible', '#ffc446', 1, 1, 1)
asset('Course', 'Finish', '#ff773c', 5, 4, 0.6)
asset('Course', 'Jump', '#51caff', 1, 1, 1)
asset('Course', 'Dash', '#c899ff', 1, 1, 1)
asset('Course', 'Run', '#ffd457', 1, 1, 1)
asset('Terrain', 'Water', '#35c2dc', 14, 1, 14)
asset('Terrain', 'Lava', '#ff5b19', 14, 1, 14)

export function makeAsset(o, kit) {
  const root = new T.Group(),
    c = o.color,
    k = o.kind,
    wood = '#82482b',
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
    case 'Pine':
    case 'Fir':
      box(wood, 0, 0.2, 0, 0.11, 0.4, 0.11)
      for (let i = 0; i < 3; i++)
        cone(tint(0.75 + i * 0.2), 0, 0.4 + i * 0.2, 0, 1 - i * 0.19, 0.4, 1 - i * 0.19)
      if (k === 'Fir') cone('#f5ffff', 0, 0.9, 0, 0.34, 0.24, 0.34)
      break
    case 'Palm':
      box(wood, 0, 0.39, 0, 0.08, 0.78, 0.08)
      for (let i = 0; i < 7; i++) {
        const a = (i * 2 * Math.PI) / 7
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
        k === 'Tower' ? dark : '#b54d34',
        0,
        0.85,
        0,
        1,
        0.3,
        1,
      ).rotation.y = Math.PI / 4
      box(wood, 0, 0.2, 0.45, 0.2, 0.4, 0.04)
      for (const x of [-0.29, 0.29]) box('#ffe2a1', x, 0.42, 0.45, 0.16, 0.19, 0.035)
      break
    case 'Lamp':
      box(c, 0, 0.4, 0, 0.15, 0.8, 0.15)
      box(c, 0, 0.05, 0, 0.48, 0.1, 0.48)
      box('#ffe49c', 0, 0.84, 0, 0.61, 0.18, 0.61).material.emissive.setHex(0x99772a)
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
    case 'Water':
    case 'Lava': {
      const tile = part(new T.CircleGeometry(0.5, 64), c, 0, 1, 0, 1, 1, 1)
      tile.rotation.x = -Math.PI / 2
      tile.material.side = T.DoubleSide
      tile.castShadow = false
      if (k === 'Water')
        Object.assign(tile.material, {
          transparent: true,
          opacity: 0.68,
          depthWrite: false,
          roughness: 0.15,
        })
      else tile.material.emissive.set(c).multiplyScalar(0.75)
      break
    }
    case 'Collectible':
    case 'Jump':
    case 'Dash':
    case 'Run': {
      const pickup = kit.model(k)
      pickup.position.y = k === 'Collectible' ? 1.13 : 1.55
      root.add(pickup)
      break
    }
    case 'Bridge':
    case 'Deck':
    case 'Beam':
      for (let i = 0; i < o.parts; i++)
        box(tint(i % 2 ? 0.91 : 1), 0, 0.75, (i + 0.5) / o.parts - 0.5, 1, 0.5, 0.96 / o.parts)
      for (const x of [-0.36, 0.36]) box(wood, x, 0.25, 0, 0.12, 0.5, 1)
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
  root.userData.id = o.id
  positionAsset(root, o)
  return root
}
export function positionAsset(root, o) {
  root.position.set(o.x, o.y, o.z)
  root.scale.set(o.w, o.h, o.d)
  root.rotation.y = T.MathUtils.degToRad(o.yaw)
}
export function dispose(root) {
  root.traverse((n) => {
    n.geometry?.dispose()
    n.material?.dispose()
  })
  root.removeFromParent()
}
export function collider(o) {
  const swap = Math.abs(o.yaw % 180) === 90
  return {
    x: o.x,
    y: o.y + o.h,
    z: o.z,
    w: swap ? o.d : o.w,
    d: swap ? o.w : o.d,
    bottom: o.y,
    kind: 'deck',
    studio: true,
  }
}
