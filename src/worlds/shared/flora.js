import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { matter as kinds, of, randomFrom } from '../../core/art.js'
import { crown as crownFull, crownFar, crownBlock, bead, boulder, limb } from '../../core/shapes.js'

// Plant models, one unit tall. Level 0 is the full plant, level 1 drops what
// can't be seen across a field and level 2 keeps only the outline and tones.

const { sin, cos, PI } = Math

// Give a canopy one broad, soft light instead of a separate one for every clump,
// and let the inside and underside fall into shade.
function soften(geometry, [x, y, z], from, blend = 0.6) {
  const { position, normal, color, matter } = geometry.attributes,
    n = new T.Vector3(),
    out = new T.Vector3()
  let low = Infinity,
    high = -Infinity
  for (let i = 0; i < position.count; i++) {
    if (matter.getX(i) !== kinds.leaf) continue
    low = Math.min(low, position.getY(i))
    high = Math.max(high, position.getY(i))
  }
  for (let i = 0; i < position.count; i++) {
    if (matter.getX(i) !== kinds.leaf) continue
    n.fromBufferAttribute(normal, i)
    out.set(position.getX(i) - x, position.getY(i) - y, position.getZ(i) - z)
    const reach = out.length()
    n.lerp(out.normalize(), blend).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
    const t = (position.getY(i) - low) / (high - low)
    const tone = 0.62 + 0.42 * t + 0.12 * Math.min(1, reach / from)
    color.setXYZ(i, color.getX(i) * tone, color.getY(i) * tone, color.getZ(i) * (tone * 0.9 + 0.1))
  }
  return geometry
}

// Loose leaves standing proud of a canopy, so its outline is ragged from every
// side. Points buried inside another clump are skipped.
function fringe(geometry, clumps, count, size) {
  if (!count) return geometry
  const random = randomFrom(count + clumps.length * 7)
  const { position, normal, color, matter } = geometry.attributes,
    { index } = geometry
  const corners = index ? index.count : position.count,
    at = (i) => (index ? index.getX(i) : i)
  const faces = [],
    sums = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  let total = 0
  for (let i = 0; i < corners; i += 3) {
    if (matter.getX(at(i)) !== kinds.leaf) continue
    a.fromBufferAttribute(position, at(i))
    b.fromBufferAttribute(position, at(i + 1)).sub(a)
    c.fromBufferAttribute(position, at(i + 2)).sub(a)
    total += b.cross(c).length()
    faces.push(i)
    sums.push(total)
  }
  const points = [],
    normals = [],
    colors = []
  const n = new T.Vector3(),
    out = new T.Vector3(),
    side = new T.Vector3(),
    tip = new T.Vector3()
  const blend = (attribute, i, u, v, target) =>
    target
      .fromBufferAttribute(attribute, at(i))
      .multiplyScalar(1 - u - v)
      .addScaledVector(a.fromBufferAttribute(attribute, at(i + 1)), u)
      .addScaledVector(a.fromBufferAttribute(attribute, at(i + 2)), v)
  for (let made = 0, tries = 0; made < count && tries < count * 6; tries++) {
    const pick = random() * total
    const i = faces[sums.findIndex((sum) => sum >= pick)]
    let u = random(),
      v = random()
    if (u + v > 1) {
      u = 1 - u
      v = 1 - v
    }
    blend(position, i, u, v, b)
    if (
      clumps.some(
        ([x, y, z, w, h, d]) =>
          ((b.x - x) / w) ** 2 + ((b.y - y) / h) ** 2 + ((b.z - z) / d) ** 2 < 0.72,
      )
    )
      continue
    made++
    blend(normal, i, u, v, n).normalize()
    blend(color, i, u, v, c)
    // Lie along the canopy and lift at the tip.
    out.set(random() - 0.5, random() - 0.62, random() - 0.5)
    out.addScaledVector(n, -out.dot(n)).normalize()
    side.crossVectors(out, n).normalize()
    out.addScaledVector(n, 0.35 + random() * 0.75).normalize()
    const long = size * (0.75 + random() * 0.6),
      wide = long * (0.26 + random() * 0.1),
      shade = 0.86 + random() * 0.42
    b.addScaledVector(n, -size * 0.12)
    tip.copy(b).addScaledVector(out, long)
    const middle = b.clone().addScaledVector(out, long * 0.45)
    const left = middle.clone().addScaledVector(side, wide),
      right = middle.clone().addScaledVector(side, -wide)
    for (const p of [b, left, tip, b, tip, right]) {
      points.push(p.x, p.y, p.z)
      normals.push(n.x, n.y, n.z)
      colors.push(c.x * shade, c.y * shade, c.z * shade * 0.94)
    }
  }
  const length = points.length / 3
  const leaves = new T.BufferGeometry()
  const base = index ? geometry.toNonIndexed() : geometry
  for (const [name, attribute] of Object.entries(base.attributes)) {
    const each = attribute.itemSize
    const data = { position: points, normal: normals, color: colors }[name]
    const array = data
      ? new Float32Array(data)
      : new Float32Array(length * each).fill(name === 'matter' ? kinds.blade : 0)
    leaves.setAttribute(name, new T.BufferAttribute(array, each))
  }
  return mergeGeometries([base, leaves])
}

// A long leaf that arcs up and out, folded along its middle.
function blade(angle, length, width, rise, droop, steps = 5) {
  const position = [],
    index = [],
    c = cos(angle),
    s = sin(angle)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      out = length * t * (1 - 0.12 * t),
      y = rise * sin(t * PI * 0.62) - droop * t * t
    const w = width * sin(PI * (0.12 + 0.88 * t)) * (1 - 0.25 * t)
    for (const k of [-1, 0, 1])
      position.push(c * out - s * k * w, y + Math.abs(k) * w * 0.45, s * out + c * k * w)
    if (i < steps) {
      const a = i * 3
      index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// A palm frond: a drooping rib with separate leaflets down both sides.
function frond(angle, length, rise, droop, count) {
  const position = [],
    c = cos(angle),
    s = sin(angle)
  const rib = (t) => [length * t * (1 - 0.1 * t), rise * sin(t * PI * 0.7) - droop * t * t]
  for (let i = 0; i < count; i++) {
    const t = 0.06 + (0.9 * i) / count,
      [r, y] = rib(t),
      [r2, y2] = rib(Math.min(1, t + 1.25 / count))
    const reach = length * 0.34 * sin(PI * (0.16 + 0.8 * t))
    for (const k of [-1, 1]) {
      const tip = [r + reach * 0.62, y - reach * 0.42, k * reach]
      const points = [[r, y, 0], [r2, y2, 0], tip]
      if (k < 0) points.reverse()
      for (const [u, v, w] of points) position.push(c * u - s * w, v, s * u + c * w)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.computeVertexNormals()
  // Lift the normals so the crown reads as one lit shape.
  const { normal } = g.attributes
  for (let i = 0; i < normal.count; i++) {
    const n = new T.Vector3().fromBufferAttribute(normal, i)
    if (n.y < 0) n.negate()
    n.y += 0.7
    n.normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
  }
  return g
}

function crystal(sides = 6) {
  const g = new T.LatheGeometry(
    [
      [0, 0],
      [0.8, 0.05],
      [1, 0.62],
      [0, 1],
    ].map((p) => new T.Vector2(...p)),
    sides,
  ).toNonIndexed()
  g.deleteAttribute('normal')
  g.computeVertexNormals()
  return g
}

export function createFlora({ mesh, group, leaves, shape }) {
  const crown = (g, level, c, x, y, z, w, h, d) => {
    const o = leaves(g, c, x, y, z, w, h, d)
    o.geometry = [crownFull, crownFar, crownBlock][level]()
    o.rotation.y = x * 9 + z * 4
    return o
  }
  const trunk = (g, level, c, points, radii) =>
    of('wood', mesh(g, limb(points, radii, level > 1 ? 4 : 7, level > 1 ? 2 : 7), c, 0, 0, 0))

  function broadleaf(level, bark, tones, o = {}) {
    const g = group(new T.Group())
    const { wide = 1, tall = 1, lift = 0, fruit } = o
    trunk(
      g,
      level,
      bark,
      [
        [0, -0.06, 0],
        [0.012, 0.16, 0.008],
        [-0.014, 0.36, 0.01],
        [0.01, 0.62 + lift, 0],
      ],
      [0.062, 0.04, 0.031, 0.02],
    )
    if (level < 2)
      for (const [x, z] of [
        [0.19, 0.06],
        [-0.17, -0.09],
        [-0.02, 0.18],
      ])
        trunk(
          g,
          level,
          bark,
          [
            [0, 0.33 + lift * 0.6, 0],
            [x * 0.45, 0.47 + lift, z * 0.45],
            [x, 0.62 + lift, z],
          ],
          [0.024, 0.017, 0.009],
        )
    const clumps = [
      [0, 0.79, 0, 0.27, 0.22],
      [0.2, 0.67, 0.07, 0.22, 0.175],
      [-0.19, 0.69, -0.09, 0.225, 0.18],
      [-0.05, 0.63, 0.21, 0.205, 0.16],
      [0.08, 0.65, -0.21, 0.2, 0.165],
      [0.1, 0.9, 0.03, 0.17, 0.13],
      [-0.12, 0.86, 0.09, 0.16, 0.13],
    ]
      .slice(0, level > 1 ? 5 : 7)
      .map(([x, y, z, r, h]) => [
        x * wide,
        lift + 0.7 + (y - 0.7) * tall,
        z * wide,
        r * wide,
        h * tall,
        r * wide,
      ])
    clumps.forEach((clump, i) => crown(g, level, tones[i % tones.length], ...clump))
    if (fruit && level < 2)
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          r = 0.33 * wide
        const o = mesh(g, bead(), fruit, sin(a) * r, 0.6 + lift + 0.05 * (i % 4), cos(a) * r)
        o.scale.setScalar(0.034)
      }
    return fringe(
      soften(shape(g), [0, 0.66 + lift, 0], 0.4),
      clumps,
      [420, 110, 0][level],
      [0.05, 0.085, 0][level],
    )
  }

  // Ragged skirts of needles, longest at the bottom and drooping at the tips.
  function pine(level, bark, tones, slim) {
    const g = group(new T.Group())
    trunk(
      g,
      level,
      bark,
      [
        [0, -0.05, 0],
        [0.006, 0.4, 0],
        [0, 0.88, 0],
      ],
      [0.045, 0.03, 0.008],
    )
    const tiers = [9, 7, 4][level],
      sides = [15, 11, 7][level]
    for (let j = 0; j < tiers; j++) {
      const t = j / (tiers - 1),
        r = (0.275 * (1 - t) ** 0.85 + 0.045) * slim,
        y = 0.2 + 0.64 * t,
        h = [0.2, 0.235, 0.3][level] * (1 - 0.35 * t)
      const skirt = new T.LatheGeometry(
        [
          [r * 0.12, y + h * 0.12],
          [r, y - 0.028],
          [r * 0.52, y + h * 0.42],
          [0, y + h],
        ].map((p) => new T.Vector2(...p)),
        sides,
      )
      const { position } = skirt.attributes
      for (let i = 0; i < position.count; i++) {
        if (i % 4 !== 1) continue
        const s = Math.floor(i / 4) % sides,
          k = s % 2 ? 0.8 : 1.12
        position.setX(i, position.getX(i) * k)
        position.setZ(i, position.getZ(i) * k)
        position.setY(i, position.getY(i) + (s % 2 ? 0.02 : -0.012))
      }
      skirt.computeVertexNormals()
      const o = of(
        'leaf',
        mesh(g, skirt, tones[Math.min(tones.length - 1, Math.floor(t * tones.length))], 0, 0, 0),
      )
      o.rotation.y = j * 1.3
    }
    return soften(shape(g), [0, 0.35, 0], 0.4, 0.35)
  }

  function palm(level, bark, tones, h, nut) {
    const g = group(new T.Group())
    const lean = 0.085
    trunk(
      g,
      level,
      bark,
      [
        [0, -0.05, 0],
        [0.012, h * 0.35, 0],
        [0.045, h * 0.72, 0.005],
        [lean, h, 0.01],
      ],
      [0.037, 0.021, 0.017, 0.0155],
    )
    const count = level > 1 ? 7 : 11
    for (let j = 0; j < count; j++) {
      const a = (j / count) * PI * 2 + 0.3 * sin(j * 5),
        up = j % 3
      of(
        'blade',
        mesh(
          g,
          frond(a, 0.35 - 0.03 * up, 0.075 + 0.055 * up, 0.21 - 0.055 * up, level > 1 ? 4 : 10),
          tones[j % tones.length],
          lean,
          h,
          0.01,
        ),
      )
    }
    if (level < 2)
      for (let j = 0; j < 4; j++) {
        const o = mesh(
          g,
          bead(),
          nut,
          lean + 0.035 * sin(j * 1.7),
          h - 0.03,
          0.01 + 0.035 * cos(j * 1.7),
        )
        o.scale.setScalar(0.026)
      }
    return shape(g)
  }

  function acacia(level, bark, tones) {
    const g = group(new T.Group())
    for (const [x, z] of [
      [0.26, 0.08],
      [-0.25, 0.1],
      [0.02, -0.24],
    ])
      trunk(
        g,
        level,
        bark,
        [
          [0, -0.05, 0],
          [x * 0.12, 0.26, z * 0.12],
          [x * 0.6, 0.52, z * 0.6],
          [x, 0.72, z],
        ],
        [0.05, 0.036, 0.024, 0.012],
      )
    const clumps = [
      [0.26, 0.76, 0.08, 0.27],
      [-0.25, 0.71, 0.1, 0.26],
      [0.02, 0.8, -0.22, 0.27],
      [0, 0.86, 0.02, 0.25],
    ].map(([x, y, z, r]) => [x, y, z, r, 0.085, r])
    for (const clump of clumps) crown(g, level, tones[(clump[0] > 0) + (clump[2] > 0)], ...clump)
    return fringe(
      soften(shape(g), [0, 0.6, 0], 0.4),
      clumps,
      [300, 90, 0][level],
      [0.045, 0.075, 0][level],
    )
  }

  function cactus(level, tone, bloom) {
    const g = group(new T.Group())
    const sides = level > 1 ? 5 : 9
    const stem = (points, radii) =>
      of('paint', mesh(g, limb(points, radii, sides, level > 1 ? 3 : 8), tone, 0, 0, 0))
    stem(
      [
        [0, -0.05, 0],
        [0.01, 0.4, 0],
        [0, 0.8, 0],
        [0, 0.9, 0],
      ],
      [0.085, 0.1, 0.095, 0.02],
    )
    for (const [k, y] of [
      [-1, 0.3],
      [1, 0.42],
    ])
      stem(
        [
          [k * 0.05, y, 0],
          [k * 0.21, y + 0.02, 0],
          [k * 0.25, y + 0.14, 0],
          [k * 0.245, y + 0.29, 0],
          [k * 0.245, y + 0.33, 0],
        ],
        [0.055, 0.058, 0.06, 0.055, 0.012],
      )
    if (level < 2)
      for (const [x, y] of [
        [0, 0.91],
        [-0.245, 0.64],
        [0.245, 0.76],
      ])
        mesh(g, bead(), bloom, x, y, 0).scale.set(0.04, 0.03, 0.04)
    return shape(g)
  }

  function shrub(level, tones) {
    const g = group(new T.Group())
    const clumps = [
      [0, 0.24, 0, 0.46, 0.34, 0.42],
      [0.34, 0.17, 0.1, 0.3, 0.24, 0.3],
      [-0.3, 0.19, -0.12, 0.33, 0.25, 0.3],
      [-0.05, 0.16, 0.33, 0.31, 0.22, 0.27],
    ].slice(0, level > 1 ? 2 : 4)
    clumps.forEach((clump, i) => crown(g, Math.max(1, level), tones[(i + (i > 1)) % 2], ...clump))
    return fringe(soften(shape(g), [0, 0.02, 0], 0.5), clumps, level > 1 ? 14 : 170, 0.15)
  }

  function flowers(level, green, petal, heart) {
    const g = group(new T.Group())
    const stems = level > 1 ? 3 : 7
    for (let i = 0; i < (level > 1 ? 4 : 9); i++) {
      const a = i * 2.4 + 0.4
      of('blade', mesh(g, blade(a, 0.34, 0.034, 0.32, 0.04, level > 1 ? 2 : 3), green, 0, 0, 0))
    }
    for (let i = 0; i < stems; i++) {
      const a = i * 2.4,
        r = 0.08 + 0.3 * Math.sqrt(i / 7),
        y = 0.5 + 0.13 * sin(i * 5)
      const bloom = new T.CircleGeometry(0.115, 5)
      const { position, normal } = bloom.attributes
      for (let j = 0; j < position.count; j++) {
        normal.setXYZ(j, 0, 0.25, 1)
        if (j) position.setZ(j, 0.05)
      }
      const o = of('blade', mesh(g, bloom, petal, cos(a) * r, y, sin(a) * r))
      o.rotation.set(-1.05 + 0.5 * sin(i * 3), a, 0)
      if (level > 1) continue
      const eye = of('blade', mesh(g, bead(), heart, cos(a) * r, y + 0.02, sin(a) * r))
      eye.scale.setScalar(0.034)
    }
    return shape(g)
  }

  function agave(level, tones, bloom) {
    const g = group(new T.Group())
    const count = level > 1 ? 6 : 13
    for (let i = 0; i < count; i++) {
      const a = i * 2.4,
        k = i / count
      of(
        'blade',
        mesh(
          g,
          blade(a, 0.52 - 0.22 * k, 0.075, 0.18 + 0.42 * k, 0.05, level > 1 ? 2 : 4),
          tones[i % tones.length],
          0,
          0,
          0,
        ),
      )
    }
    if (bloom)
      for (let i = 0; i < (level > 1 ? 2 : 4); i++) {
        const a = i * 2.4 + 1
        const o = mesh(g, bead(), bloom, 0.2 * cos(a), 0.52 + 0.06 * (i % 2), 0.2 * sin(a))
        o.scale.set(0.09, 0.075, 0.09)
      }
    return shape(g)
  }

  function stones(level, tone) {
    const g = group(new T.Group())
    for (const [x, y, z, r] of level > 1
      ? [[0, 0.16, 0, 0.55]]
      : [
          [0, 0.17, 0, 0.55],
          [0.5, 0.08, 0.2, 0.26],
          [-0.42, 0.06, 0.32, 0.2],
        ]) {
      const o = of('stone', mesh(g, level > 1 ? crownBlock() : boulder(), tone, x, y, z))
      o.scale.set(r, r * 0.72, r * 0.86)
      o.rotation.y = x * 7
    }
    return shape(g)
  }

  function shards(level, tones) {
    const g = group(new T.Group())
    for (let j = 0; j < (level > 1 ? 3 : 6); j++) {
      const a = j * 2.4,
        k = j ? 0.62 - 0.05 * j : 1
      const o = of(
        'crystal',
        mesh(
          g,
          crystal(level > 1 ? 4 : 6),
          tones[j % tones.length],
          0.13 * cos(a) * !!j,
          -0.03,
          0.13 * sin(a) * !!j,
        ),
      )
      o.scale.set(0.12 * k + 0.02, 0.86 * k, 0.12 * k + 0.02)
      o.rotation.set(0.42 * sin(a) * !!j, 0, -0.42 * cos(a) * !!j)
    }
    return shape(g)
  }

  const bark = 0x6b4a37,
    birch = 0xe9dfcd
  const highlands = [
    (f) => pine(f, bark, [0x24594b, 0x2f7050, 0x4a8d55], 1),
    (f) => pine(f, bark, [0x1f5550, 0x2b6e5c, 0x3f8a66], 0.74),
    (f) => broadleaf(f, bark, [0x6fa53c, 0x86bb48, 0x5b9440]),
    (f) => broadleaf(f, 0x5d4034, [0xdd7a34, 0xeaa03f, 0xc95f35], { tall: 1.06 }),
    (f) =>
      broadleaf(f, birch, [0xb0bf4a, 0xc9cf5a, 0x96ad45], { wide: 0.78, tall: 1.2, lift: 0.03 }),
    (f) => broadleaf(f, bark, [0x3c8056, 0x56996a, 0x2f7054], { wide: 1.1, tall: 0.92 }),
    (f) => shrub(f, [0x5f9a45, 0x7db04b]),
    (f) => flowers(f, 0x6da047, 0xf6c343, 0xb5652a),
    (f) => flowers(f, 0x649a4c, 0xf5dcec, 0xf2b63c),
    (f) => cactus(f, 0x4f8d5e, 0xe8628a),
  ]
  const rift = [
    (f) => palm(f, 0xa06a45, [0x3f8a4b, 0x5fa24a, 0x2f7a55, 0x86b04c], 0.8, 0xc7702f),
    (f) => palm(f, 0xa06a45, [0x3f8a4b, 0x5fa24a, 0x2f7a55, 0x86b04c], 0.7, 0xc7702f),
    (f) => cactus(f, 0x3f8a6c, 0xee5272),
    (f) => acacia(f, 0x6f4437, [0x7f9e46, 0x9cb14c, 0x648a45]),
    null,
    null,
    (f) => agave(f, [0x5fa08a, 0x82b08c, 0x4b8f82]),
    (f) => agave(f, [0x8da552, 0xa9b45a, 0x7a9650], 0xee7a3d),
    (f) => stones(f, 0xb8694a),
    (f) => shards(f, [0x8f6fd0, 0x5cc9dc, 0xb58be0]),
  ]
  const isles = [
    rift[0],
    rift[1],
    (f) => broadleaf(f, 0x7a4c3a, [0x4a9d4c, 0x6bb452, 0x35855a], { wide: 1.12 }),
    (f) => broadleaf(f, 0x7a4c3a, [0xe0587c, 0xef8096, 0xc9456f], { wide: 1.05 }),
    (f) => broadleaf(f, 0x7a4c3a, [0x5f9f3a, 0x7db444, 0x4c8c3e], { fruit: 0xff9a2a }),
    (f) => broadleaf(f, 0x6b4437, [0x26735a, 0x3a8a60, 0x1f6354], { wide: 0.86, tall: 1.18 }),
    (f) => agave(f, [0x4ba05a, 0x7dbb4d, 0x35875a]),
    (f) => agave(f, [0x4ba05a, 0x7dbb4d], 0xf2577a),
    (f) => stones(f, 0x7c6a72),
    (f) => agave(f, [0x55a552, 0x8cc04e], 0xffbe37),
  ]
  const made = new Map()
  // Every level of one species, built on first use and kept.
  return function plantModel(world, t) {
    const key = world * 10 + t
    if (!made.has(key)) {
      const make = [highlands, rift, isles][world][t]
      // Matching corners are stored once, so the graphics card works each one out once.
      made.set(
        key,
        [make(0), make(1), make(2)].map((g) => (g.index ? g : mergeVertices(g, 1e-5))),
      )
    }
    return made.get(key)
  }
}
