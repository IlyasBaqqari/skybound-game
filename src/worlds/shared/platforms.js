import * as T from 'three'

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
  const { group, box, white, mesh, rand, navy, orange, mint } = geometry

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
    blocks.userData.linkSurface?.(p, blocks.children.length - 1)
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
          box(g, j % 2 ? 0xb47944 : plank, 0, y - 0.13, ((j - 4.5) * d) / 10, w, 0.26, d * 0.097)
      }
      for (const k of [-1, 1]) {
        box(g, wood, k * (w / 2 - 0.4), y - 0.48, 0, 0.4, 0.5, d)
        for (const l of [-1, 1])
          box(
            g,
            0x633d23,
            k * (w / 2 - 0.36),
            y * 0.5 - 0.145,
            l * (d / 2 - 0.4),
            0.54,
            y - 0.29,
            0.54,
          )
      }
    } else if (kind === 'masonry') {
      box(g, 0x8b887d, 0, y / 2 - 0.15, 0, w, y - 0.3, d)
      for (let j = 1; j < y - 0.3; j += 1.35) {
        box(g, 0x706e68, 0, j, 0, w + 0.025, 0.062, d + 0.025)
        for (const k of [-1, 1]) {
          for (let u = -w / 2 + 1 + (j % 2); u < w / 2; u += 2.65)
            box(g, 0x77746b, u, j - 0.52, (k * d) / 2, 0.052, 1.03, 0.042)
        }
      }
      box(g, 0xc4b69e, 0, y - 0.17, 0, w + 0.14, 0.34, d + 0.14, 0.06)
    } else if (kind === 'ruin') {
      box(g, stone, 0, y - 0.35, 0, w, 0.7, d)
      for (const k of [-1, 1])
        for (const l of [-1, 1]) {
          const x = k * (w / 2 - 1.2),
            z = l * (d / 2 - 1.2)
          mesh(g, new T.CylinderGeometry(0.66, 0.82, y - 0.65, 10), cream, x, (y - 0.65) / 2, z)
          box(g, 0xbaad91, x, y - 1, z, 2, 0.6, 2)
        }
    } else if (kind === 'alpine') {
      box(g, 0x818da1, 0, (y - 0.43) / 2, 0, w, y - 0.43, d)
      box(g, 0xddeff5, 0, y - 0.24, 0, w + 0.04, 0.48, d + 0.04, 0.13)
      for (let h = 4; h < Math.min(y - 1, 32); h += 5) {
        const bevel = mesh(
          g,
          new T.CylinderGeometry(w * 0.66, w * 0.86, 7, 7),
          h % 2 ? 0x697888 : 0x798495,
          0,
          y - h - 3,
          0,
        )
        bevel.rotation.y = h
      }
    } else if (kind === 'rock') {
      box(g, stone, 0, y / 2 - 0.065, 0, w, y - 0.13, d, Math.min(y * 0.25, 0.36))
      box(
        g,
        session.mode === 3 ? 0xe9f8ff : session.mode === 2 ? 0xc59245 : 0x82b345,
        0,
        y - 0.105,
        0,
        w + 0.06,
        0.22,
        d + 0.06,
        0.104,
      )
    } else if (kind === 'house') {
      box(
        g,
        [0xe7af69, 0xe38153, 0xffe0a6, 0xd67556][Math.floor(rand() * 4)],
        0,
        y / 2 - 0.085,
        0,
        w,
        y - 0.17,
        d,
      )
      box(g, 0xad452b, 0, y - 0.22, 0, w + 0.32, 0.32, d + 0.32)
      box(g, session.mode === 3 ? 0x6386ab : 0xe87942, 0, y - 0.05, 0, w + 0.37, 0.12, d + 0.37)
      for (let i = 0; i < 4; i++) {
        const side = group(g)
        side.rotation.y = (i * Math.PI) / 2
        const a = i % 2 ? d : w,
          b = (i % 2 ? w : d) / 2
        for (let j = -1; j <= 1; j++)
          for (let h = 1.45; h < y - 1; h += 2.75) {
            const door = j === 0 && h === 1.45
            box(side, cream, j * a * 0.31, h, b, 1.42, door ? 2.9 : 1.64, 0.16)
            box(
              side,
              door ? 0x72391f : 0x285570,
              j * a * 0.31,
              h,
              b + 0.09,
              1.12,
              door ? 2.85 : 1.36,
              0.12,
            )
            if (!door) box(side, cream, j * a * 0.31, h, b + 0.17, 0.08, 1.4, 0.06)
          }
      }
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
            box(side, 0x643e28, k * (a / 2 - 0.2), y * 0.5 - 0.13, b - 0.15, 0.3, y - 0.26, 0.3)
          for (let h = 0.18; h < y - 0.35; h += 0.39)
            box(side, 0xb36b39, 0, h, b - 0.17, a - 0.65, 0.35, 0.07)
        }
      }
      box(g, pad ? navy : plank, 0, y - 0.13, 0, w, 0.26, d)
      for (let j = -d / 2 + 0.38; j < d / 2; j += 0.4)
        box(g, wood, 0, y + 0.003, j, w - 0.59, 0.018, 0.018)
      for (const k of [-1, 1]) {
        box(g, orange, k * (w / 2 - 0.13), y - 0.11, 0, 0.3, 0.27, d + 0.08)
        box(g, orange, 0, y - 0.13, (k * d) / 2, w - 0.54, 0.24, 0.04)
        box(g, white, k * (w / 2 - 0.47), y - 0.12, d / 2 + 0.026, 0.2, 0.24, 0.02)
      }
      if (pad)
        for (const k of [-1, 1])
          for (let i = 0; i < 2; i++)
            box(g, orange, k * 0.54, y + 0.038, -0.34 + i * 0.69, 1.32, 0.018, 0.35).rotation.y =
              -k * 0.52
    }
    if (kind === 'check' || kind === 'finish') {
      for (const k of [-1, 1]) {
        box(g, navy, k * 2, y + 1.8, 0, 0.19, 3.6, 0.19)
        box(g, kind === 'check' ? mint : orange, k * 2, y + 2.75, 0, 0.23, 1.65, 0.23)
      }
      if (kind === 'finish')
        for (let j = 0; j < 10; j++)
          box(g, j % 2 ? white : navy, -1.8 + j * 0.4, y + 3.45, 0, 0.4, 0.4, 0.12)
    }
    if (collect) collectible(x, y + base, z)
    return p
  }

  function flag(x, y, z) {
    box(blocks, navy, x, y + 2.5, z, 0.13, 5, 0.13)
    box(blocks, orange, x + 1.35, y + 4.3, z, 2.7, 1.35, 0.09)
    box(blocks, white, x + 0.55, y + 4.3, z, 0.32, 1.36, 0.1)
  }
  return { collectible, platform, flag }
}
