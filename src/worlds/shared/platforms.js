import * as T from 'three'
import { arch, crag, hip } from '../../core/shapes.js'

export function createPlatforms({
  region,
  collections,
  session,
  world,
  rings,
  platforms,
  geometry,
  blocks,
  wood,
  plank,
  stone,
  cream,
}) {
  const { coinGeometry, ringGeometry, gold, areas } = collections
  const { group, box, white, mesh, rand, navy, orange, mint, of, leaves } = geometry

  function collectible(x, y, z) {
    const r = new T.Mesh(
      region.isles ? region.area.geometry : region.rift ? coinGeometry : ringGeometry,
      session.mode ? gold : region.area.material,
    )
    if (!session.mode) {
      r.area = region.area
      if (!region.worldIndex) region.area.total++
    }
    r.position.set(x, y + 1.13, z)
    world.add(r)
    rings.push(r)
  }

  // Limewashed walls under tiled eaves. The roof terrace stays level to run on.
  function house(g, y, w, d) {
    const wall = [0xf0cf98, 0xe8a884, 0xf6e6c6, 0xdf9a78][Math.floor(rand() * 4)]
    const shutter = wall === 0xe8a884 || wall === 0xdf9a78 ? 0x3f7f86 : 0x4f8f7a
    const tiles = session.mode === 3 ? 0x6f89a8 : 0xc4663f
    of('plaster', box(g, wall, 0, y / 2 - 0.085, 0, w, y - 0.17, d))
    box(g, 0xa89c8a, 0, 0.3, 0, w + 0.16, 0.6, d + 0.16)
    of('tiles', mesh(g, hip(w + 1.15, d + 1.15, w + 0.1, d + 0.1, 0.62), tiles, 0, y - 0.42, 0))
    box(g, 0x6b4a35, 0, y - 0.78, 0, w + 0.9, 0.1, d + 0.9)
    of('stone', box(g, 0xd9b98f, 0, y - 0.07, 0, w + 0.2, 0.14, d + 0.2))
    for (let i = 0; i < 4; i++) {
      const side = group(g)
      side.rotation.y = (i * Math.PI) / 2
      const a = i % 2 ? d : w,
        b = (i % 2 ? w : d) / 2
      for (const k of [-1, 1])
        box(side, 0xcdbda0, k * (a / 2 - 0.16), y / 2 - 0.4, b, 0.4, y - 0.9, 0.1)
      for (let j = -1; j <= 1; j++)
        for (let h = 1.45; h < y - 1; h += 2.75) {
          const door = j === 0 && h === 1.45,
            u = j * a * 0.31,
            low = door ? 0 : h - 0.78,
            tall = door ? 2.45 : 1.66
          of('stone', mesh(side, arch(1.3, tall + 0.14, 0.12), 0xe9dcc0, u, low, b))
          mesh(side, arch(1, tall, 0.14), door ? 0x6b4230 : 0x2f5260, u, low, b)
          if (door) {
            box(side, 0xb8a994, u, 0.09, b + 0.35, 1.7, 0.18, 0.7)
            for (const k of [-1, 0, 1])
              box(side, 0x573424, u + k * 0.3, 1, b + 0.15, 0.03, 1.9, 0.03)
            continue
          }
          box(side, cream, u, h, b + 0.15, 0.05, 1.5, 0.04)
          box(side, cream, u, h + 0.12, b + 0.15, 0.98, 0.05, 0.04)
          for (const k of [-1, 1])
            of('wood', box(side, shutter, u + k * 0.78, h - 0.1, b + 0.08, 0.42, 1.36, 0.07))
          box(side, 0xd8c8a8, u, h - 0.84, b + 0.14, 1.42, 0.12, 0.28)
          if ((i + j + Math.round(h)) % 3 === 0) {
            box(side, 0x8a5237, u, h - 0.68, b + 0.24, 1.1, 0.22, 0.22)
            for (const k of [-1, 0, 1])
              leaves(
                side,
                k ? 0xe86a7c : 0x6b9e4a,
                u + k * 0.34,
                h - 0.5,
                b + 0.26,
                0.24,
                0.17,
                0.16,
              )
          }
        }
    }
  }

  function platform(
    x,
    y,
    z,
    w = 4,
    d = 4,
    kind = 'deck',
    collect = true,
    base = !session.mode && region.area === areas[0] ? 14 : 0,
  ) {
    const p = { x, y: y + base, z, w, d, kind }
    platforms.push(p)
    const g = group(blocks, x, base, z)
    if (session.mode && session.mode < 4 && kind !== 'start') {
      // Extend piers below the riverbed, even on the deepest bend.
      for (const side of [-1, 1])
        box(g, 0x5f584e, side * (w * 0.5 - 0.65), -3.3, 0, 0.9, 7.1, d * 0.76)
    }
    if (kind === 'start') {
      for (const k of [-1, 1])
        for (let i = 0; i < 2; i++)
          box(g, white, k * 0.54, 0.029, -2 + i * 0.72, 1.32, 0.018, 0.34).rotation.y = -k * 0.52
    } else if (kind === 'bridge' || kind === 'log') {
      for (let j = 0; j < 10; j++) {
        if (kind === 'log') {
          const log = mesh(
            g,
            new T.CylinderGeometry(d / 20, d / 20, w, 9),
            j % 2 ? wood : plank,
            0,
            y - d / 20,
            ((j - 4.5) * d) / 10,
          )
          log.rotation.z = Math.PI / 2
        } else
          box(g, j % 2 ? 0xad8453 : plank, 0, y - 0.13, ((j - 4.5) * d) / 10, w, 0.26, d * 0.097)
      }
      for (const k of [-1, 1]) {
        box(g, wood, k * (w / 2 - 0.4), y - 0.48, 0, 0.4, 0.5, d)
        for (const l of [-1, 1])
          box(
            g,
            0x5d4130,
            k * (w / 2 - 0.36),
            y * 0.5 - 0.145,
            l * (d / 2 - 0.4),
            0.54,
            y - 0.29,
            0.54,
          )
      }
    } else if (kind === 'masonry') {
      box(g, 0xa39a89, 0, y / 2 - 0.15, 0, w, y - 0.3, d)
      box(g, 0x857c70, 0, 0.35, 0, w + 0.3, 0.7, d + 0.3)
      box(g, 0xcdbfa4, 0, y - 0.17, 0, w + 0.16, 0.34, d + 0.16)
    } else if (kind === 'ruin') {
      box(g, stone, 0, y - 0.35, 0, w, 0.7, d)
      for (const k of [-1, 1])
        for (const l of [-1, 1]) {
          const x = k * (w / 2 - 1.2),
            z = l * (d / 2 - 1.2)
          mesh(g, new T.CylinderGeometry(0.62, 0.76, y - 0.65, 16), 0xd9ccb2, x, (y - 0.65) / 2, z)
          mesh(g, new T.CylinderGeometry(0.98, 0.66, 0.42, 16), 0xc9b99b, x, y - 1.36, z)
          box(g, 0xbfae90, x, y - 0.95, z, 2.05, 0.5, 2.05)
          box(g, 0xbfae90, x, 0.2, z, 2, 0.5, 2)
        }
    } else if (kind === 'alpine') {
      const seed = x * 0.7 + z
      const tall = Math.min(y, 40)
      mesh(
        g,
        crag(w, tall - 0.3, d, { rough: 0.5, spread: 0.09, seed, step: 3 }),
        0x8a8794,
        0,
        y - 0.3 - (tall - 0.3) / 2,
        0,
      )
      of(
        'paint',
        mesh(g, crag(w, 0.5, d, { rough: 0.13, seed: seed + 1 }), 0xf3f6fb, 0, y - 0.25, 0),
      )
    } else if (kind === 'rock') {
      const seed = x * 1.3 + z * 0.7
      mesh(
        g,
        crag(w - 0.08, y + 0.5, d - 0.08, { rough: Math.min(0.3, y * 0.14), seed }),
        stone,
        0,
        y / 2 - 0.35,
        0,
      )
      const top = mesh(
        g,
        crag(w, 0.26, d, { rough: 0.09, spread: 0, lip: 0.1, seed: seed + 2 }),
        session.mode === 3 ? 0xf1f6fb : session.mode === 2 ? 0xd6a35c : 0x8fb04e,
        0,
        y - 0.13,
        0,
      )
      if (session.mode !== 3) of('turf', top)
    } else if (kind === 'house') {
      house(g, y, w, d)
    } else {
      const pad = kind === 'pad'
      if (kind === 'crate') {
        box(g, wood, 0, y / 2 - 0.125, 0, w - 0.04, y - 0.25, d - 0.04)
        for (let i = 0; i < 4; i++) {
          const side = group(g)
          side.rotation.y = (i * Math.PI) / 2
          const a = i % 2 ? d : w,
            b = (i % 2 ? w : d) / 2
          for (const k of [-1, 1])
            box(side, plank, k * (a / 2 - 0.11), y * 0.5 - 0.13, b, 0.21, y - 0.26, 0.1)
          box(side, plank, 0, y * 0.5, b, Math.hypot(a - 0.25, y - 0.23), 0.16, 0.095).rotation.z =
            Math.atan2(y - 0.23, a - 0.25)
        }
      } else {
        box(g, wood, 0, y / 2, 0, w - 0.35, y - 0.1, d - 0.35)
        for (let i = 0; i < 4; i++) {
          const side = group(g)
          side.rotation.y = (i * Math.PI) / 2
          const a = i % 2 ? d : w,
            b = (i % 2 ? w : d) / 2
          for (const k of [-1, 1])
            box(side, 0x5d4130, k * (a / 2 - 0.2), y * 0.5 - 0.13, b - 0.15, 0.3, y - 0.26, 0.3)
          for (let h = 0.18; h < y - 0.35; h += 0.39)
            box(side, 0x9c7148, 0, h, b - 0.17, a - 0.65, 0.35, 0.07)
        }
      }
      if (pad) box(g, navy, 0, y - 0.13, 0, w, 0.26, d)
      else of('wood', box(g, plank, 0, y - 0.13, 0, w, 0.26, d))
      // Dark banding frames the pale boards. Painted corners mark each landing.
      for (const k of [-1, 1]) {
        box(g, pad ? orange : 0x74503a, k * (w / 2 - 0.07), y - 0.115, 0, 0.2, 0.27, d + 0.08)
        box(g, pad ? orange : 0x74503a, 0, y - 0.115, k * (d / 2 - 0.05), w - 0.2, 0.27, 0.18)
        for (const l of [-1, 1]) {
          const reach = Math.min(0.85, Math.min(w, d) * 0.22)
          box(
            g,
            orange,
            k * (w / 2 - 0.05),
            y - 0.1,
            l * (d / 2 - reach / 2 + 0.05),
            0.24,
            0.28,
            reach,
          )
          box(
            g,
            orange,
            k * (w / 2 - reach / 2 + 0.06),
            y - 0.1,
            l * (d / 2 - 0.03),
            reach,
            0.28,
            0.24,
          )
        }
      }
      if (pad)
        for (const k of [-1, 1])
          for (let i = 0; i < 2; i++)
            box(g, orange, k * 0.54, y + 0.038, -0.34 + i * 0.69, 1.32, 0.018, 0.35).rotation.y =
              -k * 0.52
    }
    if (kind === 'check' || kind === 'finish') {
      for (const k of [-1, 1]) {
        mesh(g, new T.CylinderGeometry(0.09, 0.12, 3.7, 10), 0x6b4a35, k * 2, y + 1.85, 0)
        mesh(
          g,
          new T.CylinderGeometry(0.15, 0.15, 1.5, 12),
          kind === 'check' ? mint : orange,
          k * 2,
          y + 2.7,
          0,
        )
        mesh(g, new T.SphereGeometry(0.17, 12, 8), 0xf2c14e, k * 2, y + 3.78, 0)
      }
      if (kind === 'finish')
        for (let j = 0; j < 10; j++)
          box(g, j % 2 ? white : navy, -1.8 + j * 0.4, y + 3.45, 0, 0.4, 0.4, 0.12)
    }
    if (collect) collectible(x, y + base, z)
    return p
  }

  function flag(x, y, z) {
    mesh(blocks, new T.CylinderGeometry(0.055, 0.085, 5, 9), 0x6b4a35, x, y + 2.5, z)
    mesh(blocks, new T.SphereGeometry(0.13, 10, 8), 0xf2c14e, x, y + 5.05, z)
    // Cloth caught mid-flutter, with a swallow tail.
    const cloth = new T.PlaneGeometry(2.7, 1.3, 14, 3),
      { position } = cloth.attributes
    for (let i = 0; i < position.count; i++) {
      const t = position.getX(i) / 2.7 + 0.5
      const notch = Math.abs(position.getY(i)) < 0.3 && t > 0.99 ? 0.55 : 0
      position.setXYZ(
        i,
        t * 2.7 - notch,
        position.getY(i) * (1 - 0.18 * t) - 0.2 * t * t,
        0.24 * t * Math.sin(t * 7),
      )
    }
    cloth.computeVertexNormals()
    const back = cloth.clone()
    back.setIndex([...cloth.index.array].reverse())
    back.computeVertexNormals()
    for (const side of [cloth, back]) mesh(blocks, side, orange, x + 0.06, y + 4.3, z)
  }
  return { collectible, platform, flag }
}
