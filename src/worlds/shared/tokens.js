import * as T from 'three'
import {
  mergeGeometries,
  mergeVertices,
  toCreasedNormals,
} from 'three/addons/utils/BufferGeometryUtils.js'
import { rounded } from '../../core/shapes.js'

// Everything the runner collects belongs to one family: cushioned enamel in a
// raised rim, with a rounded emblem standing proud of both faces.
const { PI, sin, cos } = Math
// A ring outside any named area, and every Flow bolt.
export const ringColor = '#ffbb00',
  boltColor = 0x9dff45

// Give a shape one vertex shade, ready to merge. Shades multiply the material.
function shaded(geometry, shade = 1) {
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

// Spin a closed profile of [radius, z] points round the z axis.
const spun = (profile, sides, shade) => turned([...profile, profile[0]], sides, shade)
function turned(profile, sides, shade) {
  const points = profile.map(([r, z]) => new T.Vector2(r, z))
  const geometry = new T.LatheGeometry(points, sides).rotateX(PI / 2)
  return shaded(toCreasedNormals(geometry, 0.7), shade)
}

// Past each of these distances a collectible is too small to show its finer curves, so a
// simpler copy stands in.
const steps = [45, 150]
export function inSteps(near, ...simpler) {
  return (tint) => {
    const full = near(tint)
    full.userData.simpler = simpler.map((make) => {
      const shape = make(tint)
      shape.userData.full = full
      return shape
    })
    return full
  }
}
export const fullShape = (geometry) => geometry.userData.full ?? geometry
export function showDetail(mesh, eye) {
  const full = fullShape(mesh.geometry),
    { simpler } = full.userData
  if (!simpler) return
  const square = mesh.position.distanceToSquared(eye)
  mesh.geometry = square < steps[0] ** 2 ? full : square < steps[1] ** 2 ? simpler[0] : simpler[1]
}

const gilt = new T.Color(0xffc23d),
  ivory = new T.Color(0xfff3d6)

// Merge parts into one shape that can be dyed again and again. `ink` gives the colour of
// each part for a tint, and every dye shares the same positions and normals. Matching
// corners are stored once, so the graphics card works each one out once.
export function dyed(parts, ink) {
  parts.forEach((part, i) => {
    for (const name in part.attributes)
      if (name !== 'position' && name !== 'normal') part.deleteAttribute(name)
    const { count } = part.attributes.position
    part.setAttribute('part', new T.BufferAttribute(new Float32Array(count).fill(i), 1))
  })
  const body = mergeVertices(mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))))
  const { position, normal, part } = body.attributes
  return (tint) => {
    const inks = parts.map((_, i) => ink(i, new T.Color(tint))),
      colours = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) inks[part.getX(i)].toArray(colours, i * 3)
    return new T.BufferGeometry()
      .setIndex(body.index)
      .setAttribute('position', position)
      .setAttribute('normal', normal)
      .setAttribute('color', new T.BufferAttribute(colours, 3))
  }
}
// Each part is [geometry, role, shade].
const dyeable = (parts) =>
  dyed(
    parts.map(([part]) => part),
    (i, tint) => {
      const [, role, shade = 1] = parts[i]
      return new T.Color().copy({ tint, gilt, ivory }[role]).multiplyScalar(shade)
    },
  )

// The Highland ring: a round band in its trail's colour, lined with gold on the inside.
const ring = { radius: 0.46, thick: 0.088, lining: PI * 0.74 }
export const ringMaker = () =>
  inSteps(ringShape(40, 9, 6), ringShape(24, 5, 3), ringShape(12, 3, 2))
function ringShape(sides, face, inside) {
  const arc = (from, to, steps) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + ((to - from) * i) / steps
      return [ring.radius + ring.thick * cos(a), ring.thick * sin(a)]
    })
  const edge = PI - ring.lining / 2
  return dyeable([
    [turned(arc(-edge, edge, face), sides), 'tint'],
    [turned(arc(edge, 2 * PI - edge, inside), sides), 'gilt'],
  ])
}

// The Rift coin: a dished enamel face, a rolled gilt rim and a desert star.
export const coinMaker = () =>
  inSteps(coinShape(32, 10, 3, 3, 1), coinShape(24, 5, 1, 1, 0), coinShape(14, 5, 1, 1, 0))
function coinShape(sides, tube, curves, layers, stud) {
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
        sides,
        1,
      ),
      'tint',
      0.9,
    ],
    [shaded(new T.TorusGeometry(0.468, 0.062, tube, sides).scale(1, 1, 1.35)), 'gilt'],
  ]
  const star = Array.from({ length: 8 }, (_, i) => {
    const r = i % 2 ? 0.115 : i % 4 ? 0.23 : 0.31,
      a = (i * PI) / 4
    return [r * sin(a), r * cos(a)]
  })
  parts.push([cushion(rounded(star, 0.03), 0.2, 0.035, 1, { curves, layers }), 'ivory'])
  for (let i = 0; i < 4; i++) {
    const a = PI / 4 + (i * PI) / 2
    const bead = new T.IcosahedronGeometry(0.034, stud).scale(1, 1, 2.3)
    parts.push([shaded(bead.translate(0.27 * sin(a), 0.27 * cos(a), 0)), 'gilt'])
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
