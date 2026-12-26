import * as T from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

// Everything the runner collects belongs to one family: cushioned enamel in a
// raised rim, with a rounded emblem standing proud of both faces.
const { PI, sin, cos } = Math

// A closed outline with every corner rounded off by up to `r` metres.
export function rounded(points, r) {
  const shape = new T.Shape()
  points.forEach(([x, y], i) => {
    const [px, py] = points.at(i - 1),
      [nx, ny] = points[(i + 1) % points.length]
    const back = Math.hypot(px - x, py - y),
      on = Math.hypot(nx - x, ny - y)
    const a = Math.min(0.45, r / back),
      b = Math.min(0.45, r / on)
    const start = [x + (px - x) * a, y + (py - y) * a]
    if (i) shape.lineTo(...start)
    else shape.moveTo(...start)
    shape.quadraticCurveTo(x, y, x + (nx - x) * b, y + (ny - y) * b)
  })
  shape.closePath()
  return shape
}

const polygon = (sides, r, turn = 0) =>
  Array.from({ length: sides }, (_, i) => {
    const a = turn + (i * 2 * PI) / sides
    return [r * sin(a), r * cos(a)]
  })

// Give a shape one vertex shade, ready to merge. Shades multiply the material.
export function shaded(geometry, shade = 1) {
  const part = geometry.index ? geometry.toNonIndexed() : geometry
  part.deleteAttribute('uv')
  const tone = new T.Color(shade.isColor || shade > 1 ? shade : 0xffffff)
  if (!shade.isColor && shade <= 1) tone.setScalar(shade)
  const colours = new Float32Array(part.attributes.position.count * 3)
  for (let i = 0; i < colours.length; i += 3) tone.toArray(colours, i)
  return part.setAttribute('color', new T.BufferAttribute(colours, 3))
}

// A flat outline raised into a soft cushion, centred on z.
export function cushion(
  shape,
  thick,
  round,
  shade = 1,
  { curves = 6, layers = 3, offset = -round } = {},
) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, thick - 2 * round),
    bevelSize: round,
    bevelOffset: offset,
    bevelThickness: round,
    bevelSegments: layers,
    curveSegments: curves,
  }).translate(0, 0, round - thick / 2)
  return shaded(toCreasedNormals(geometry, 0.75), shade)
}

// A bar with fully rounded ends, for chevrons and waves.
function bar(length, width, thick, shade = 1) {
  const l = length / 2,
    w = width / 2
  const shape = rounded(
    [
      [-l, -w],
      [l, -w],
      [l, w],
      [-l, w],
    ],
    w,
  )
  return cushion(shape, thick, 0.03, shade, { curves: 3, layers: 2 })
}

const hoop = (r, t, shade = 1, sides = 40) => shaded(new T.TorusGeometry(r, t, 10, sides), shade)

// A deep-coloured hexagon panel inside its own raised lip.
function medallion(r) {
  const lip = rounded(polygon(6, r), 0.16)
  lip.holes.push(rounded(polygon(6, r * 0.82), 0.12))
  return mergeGeometries([
    cushion(rounded(polygon(6, r * 0.9), 0.14), 0.2, 0.04, 0.72),
    cushion(lip, 0.3, 0.055, 1),
  ])
}

export const tokenShell = medallion(0.82)
export const tokenInk = Object.fromEntries(
  ['jump', 'dash'].map((kind) => {
    const up = kind === 'jump'
    const parts = [hoop(0.95, 0.062)]
    for (const offset of [-0.17, 0.17])
      for (const side of [-1, 1])
        parts.push(
          bar(0.5, 0.15, 0.32)
            .rotateZ(-side * (up ? 0.68 : 0.89))
            .translate(up ? side * 0.15 : offset, up ? offset : side * 0.15, 0),
        )
    return [kind, mergeGeometries(parts)]
  }),
)

export const runShell = medallion(0.88)
export function runInk(token, forEachWake) {
  const parts = [hoop(token.ring, 0.062)]
  forEachWake((x, y, angle) =>
    parts.push(
      bar(token.width * 0.96, 0.115, 0.32)
        .rotateZ(angle)
        .translate(x * 0.9, y * 0.9, 0),
    ),
  )
  return mergeGeometries(parts)
}

// Spin a closed profile of [radius, z] points round the z axis.
function spun(profile, sides, shade) {
  const points = [...profile, profile[0]].map(([r, z]) => new T.Vector2(r, z))
  const geometry = new T.LatheGeometry(points, sides).rotateX(PI / 2)
  return shaded(toCreasedNormals(geometry, 0.7), shade)
}

const gilt = new T.Color(0xffc23d),
  ivory = new T.Color(0xfff3d6)

// Merge parts into one shape that can be dyed again and again. Each part is
// [geometry, role, shade], and every dye shares the same positions and normals.
function dyeable(parts) {
  const body = mergeGeometries(parts.map(([part]) => part))
  const counts = parts.map(([part]) => part.attributes.position.count)
  return (tint) => {
    const inks = { tint: new T.Color(tint), gilt, ivory }
    const shape = new T.BufferGeometry()
    for (const name of ['position', 'normal']) shape.setAttribute(name, body.getAttribute(name))
    const colours = new Float32Array(body.attributes.position.count * 3),
      ink = new T.Color()
    let at = 0
    parts.forEach(([, role, shade = 1], i) => {
      ink.copy(inks[role]).multiplyScalar(shade)
      for (let n = counts[i]; n--; at += 3) ink.toArray(colours, at)
    })
    return shape.setAttribute('color', new T.BufferAttribute(colours, 3))
  }
}

// The Highland ring: a coloured enamel band between two gilt rims, set with
// eight ivory studs.
export function ringMaker() {
  const parts = [
    [
      spun(
        [
          [0.372, -0.045],
          [0.45, -0.07],
          [0.528, -0.045],
          [0.528, 0.045],
          [0.45, 0.07],
          [0.372, 0.045],
        ],
        36,
        1,
      ),
      'tint',
    ],
    [hoop(0.527, 0.04, 1, 36), 'gilt'],
    [hoop(0.374, 0.034, 1, 36), 'gilt'],
  ]
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    const stud = new T.IcosahedronGeometry(0.034, 1).scale(1, 1, 2.6)
    parts.push([shaded(stud.translate(0.45 * sin(a), 0.45 * cos(a), 0)), 'ivory'])
  }
  return dyeable(parts)
}

// The Rift coin: a dished enamel face, a rolled gilt rim and a desert star.
export function coinMaker() {
  const parts = [
    [
      spun(
        [
          [0.001, -0.055],
          [0.4, -0.05],
          [0.47, -0.07],
          [0.5, 0],
          [0.47, 0.07],
          [0.4, 0.05],
          [0.001, 0.055],
        ],
        32,
        1,
      ),
      'tint',
      0.9,
    ],
    [shaded(new T.TorusGeometry(0.468, 0.062, 10, 32).scale(1, 1, 1.35)), 'gilt'],
  ]
  const star = Array.from({ length: 8 }, (_, i) => {
    const r = i % 2 ? 0.115 : i % 4 ? 0.23 : 0.31,
      a = (i * PI) / 4
    return [r * sin(a), r * cos(a)]
  })
  parts.push([cushion(rounded(star, 0.03), 0.2, 0.035, 1, { curves: 3 }), 'ivory'])
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2
    const stud = new T.IcosahedronGeometry(0.034, 1).scale(1, 1, 2.3)
    parts.push([shaded(stud.translate(0.27 * sin(a), 0.27 * cos(a), 0)), 'gilt'])
  }
  return dyeable(parts)
}

export function boltShape() {
  const points = [
    [0.3, 0.87],
    [-0.52, -0.06],
    [-0.08, -0.06],
    [-0.3, -0.87],
    [0.54, 0.15],
    [0.12, 0.15],
  ]
  const inner = points.map(([x, y]) => [x * 0.66 + 0.01, y * 0.68 + 0.02])
  return mergeGeometries([
    cushion(rounded(points, 0.12), 0.26, 0.07, 0.42, { offset: -0.02, layers: 4 }),
    cushion(rounded(inner, 0.08), 0.34, 0.045, 1, { offset: -0.015 }),
  ])
}

// Coloured enamel. Some of the colour glows, so a pickup still reads in shade.
export function enamel(color, glow = 0.3) {
  const material = new T.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: glow,
    roughness: 0.34,
    metalness: 0.05,
    vertexColors: true,
  })
  // The glow follows the painted parts, so recesses stay deeper than rims.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb;',
    )
  }
  return material
}
