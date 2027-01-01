import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { boulder, crown, orb, rounded, turned } from './shapes.js'
import { quality } from './quality.js'
import { matter, matterOf, of, sceneryMaterial } from './art.js'

// Where each point of a box lies on its own face, in metres, and half the size of that
// face. Works before and after its triangles are split apart.
export function boxFacing({ attributes: { uv }, parameters }, scale, facing) {
  const w = parameters.width * Math.abs(scale.x),
    h = parameters.height * Math.abs(scale.y),
    d = parameters.depth * Math.abs(scale.z)
  for (let i = 0; i < uv.count; i++) {
    const side = Math.floor((i * 6) / uv.count),
      across = side < 2 ? d : w,
      up = side === 2 || side === 3 ? d : h
    facing[i * 4] = (uv.getX(i) - 0.5) * across
    facing[i * 4 + 1] = (uv.getY(i) - 0.5) * up
    facing[i * 4 + 2] = across / 2
    facing[i * 4 + 3] = up / 2
  }
}

export function createGeometry() {
  const random = { seed: 11 }
  // Gives back the seed it replaces.
  function resetSeed(seed = 233) {
    const before = random.seed
    random.seed = seed
    return before
  }
  const rand = () => (random.seed = (random.seed * 16807) % 2147483647) / 2147483647
  const orange = 0xec6438,
    navy = 0x1f3a4a,
    white = 0xf8f1e3,
    mint = 0x4fe0c0
  const materials = new Map()

  // Loose pieces keep a shared paint per colour. Batching turns them into one
  // surface that knows what each piece is made of.
  function mesh(parent, geo, c, x, y, z) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.82 }))
    const obj = new T.Mesh(geo, materials.get(c))
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }

  function group(parent, x = 0, y = 0, z = 0) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }

  function box(g, c, x, y, z, w, h, d, r = 0) {
    return mesh(
      g,
      r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
      c,
      x,
      y,
      z,
    )
  }

  // A painted arrowhead lying flat and pointing along -z. Its arms sit `u` out
  // from the middle, `w` long and `d` wide, swept back by `sweep` radians.
  function chevron(g, c, y, z, u, w, h, d, sweep = 0.52) {
    const apex = z - Math.tan(sweep) * u,
      x = u + (Math.cos(sweep) * w) / 2,
      end = z + (Math.sin(sweep) * w) / 2,
      half = d / 2 / Math.cos(sweep)
    // Shapes are drawn upright, so the outline is mirrored before it lies down.
    const outline = rounded(
      [
        [0, half - apex],
        [x, half - end],
        [x - 0.12 * d, -half - end],
        [0, -half - apex],
        [0.12 * d - x, -half - end],
        [-x, half - end],
      ],
      d * 0.22,
    )
    const round = Math.min(0.02, h * 0.4)
    const flat = new T.ExtrudeGeometry(outline, {
      depth: h - round,
      bevelSize: round,
      bevelOffset: -round,
      bevelThickness: round,
      bevelSegments: 1,
      curveSegments: 3,
    })
    return mesh(g, flat.rotateX(-Math.PI / 2), c, 0, y - h / 2, 0)
  }

  // A turned timber post with a painted sleeve, pale bands and a gilt cap.
  const postPole = turned(
    [
      [0.16, 0],
      [0.16, 0.03],
      [0.115, 0.06],
      [0.09, 1],
      [0, 1],
    ],
    9,
  )
  const sleeve = turned(
    [
      [0.1, 0],
      [0.15, 0.03],
      [0.165, 0.5],
      [0.15, 0.97],
      [0.1, 1],
    ],
    10,
  )
  const band = turned(
    [
      [0.1, -0.05],
      [0.185, -0.045],
      [0.2, 0],
      [0.185, 0.045],
      [0.1, 0.05],
    ],
    10,
  )
  const cap = turned(
    [
      [0.07, 0],
      [0.14, 0.05],
      [0.16, 0.14],
      [0.11, 0.24],
      [0.03, 0.33],
      [0, 0.36],
    ],
    10,
  )
  function post(g, c, x, y, z, tall = 4, painted = 2, girth = 1) {
    const pole = of('wood', mesh(g, postPole, 0x6b4a35, x, y, z))
    pole.scale.set(girth, tall, girth)
    const coat = mesh(g, sleeve, c, x, y + tall - painted - 0.05, z)
    coat.scale.set(girth, painted, girth)
    for (const t of [0.02, 0.98])
      mesh(g, band, white, x, coat.position.y + t * painted, z).scale.setScalar(girth)
    mesh(g, cap, 0xf2c14e, x, y + tall - 0.03, z).scale.setScalar(girth)
  }

  // A swallow-tailed cloth, hung at `x` and flying `long` towards either side.
  function pennant(g, c, x, y, z, long, tall) {
    const flag = new T.BoxGeometry(1, 1, 0.05, 8, 2, 1).translate(0.5, 0, 0)
    const at = flag.attributes.position
    for (let i = 0; i < at.count; i++) {
      const u = at.getX(i),
        v = at.getY(i)
      at.setXYZ(
        i,
        u - 0.24 * u * u * (1 - Math.abs(v) * 2),
        v * (1 - 0.14 * u) - 0.1 * u * u,
        at.getZ(i) + Math.sin(u * 5.2) * 0.075 * u,
      )
    }
    flag.computeVertexNormals()
    // It is no longer a box, so it should not get a box's shaded edges.
    flag.type = 'BufferGeometry'
    const cloth = mesh(g, flag, c, x, y, z)
    cloth.scale.set(Math.abs(long), tall, 1)
    if (long < 0) cloth.rotation.y = Math.PI
    return cloth
  }

  // A rounded form. Greenery comes out leafy, stone chipped, the rest smooth.
  function rock(g, c, x, y, z, w, h, d) {
    const kind = matterOf(c, true)
    const shape = kind === matter.leaf ? crown : kind === matter.stone ? boulder : orb
    const o = mesh(g, shape(), c, x, y, z)
    o.userData.matter = kind
    o.scale.set(w, h, d)
    return o
  }

  function leaves(g, c, x, y, z, w, h, d) {
    const o = mesh(g, crown(), c, x, y, z)
    o.userData.matter = matter.leaf
    o.scale.set(w, h, d)
    return o
  }

  const scale = new T.Vector3()
  function finish(o, inverse) {
    const { geometry } = o
    const geom = new T.BufferGeometry()
    const position = geometry.attributes.position.clone(),
      count = position.count
    geom.setAttribute('position', position)
    if (geometry.attributes.normal) geom.setAttribute('normal', geometry.attributes.normal.clone())
    geom.setIndex(
      geometry.index?.clone() ??
        new T.BufferAttribute(
          Uint32Array.from({ length: count }, (_, i) => i),
          1,
        ),
    )
    if (!geometry.attributes.normal) geom.computeVertexNormals()
    const kind = o.userData.matter ?? matterOf(o.material.color.getHex())
    const facing = new Float32Array(count * 4)
    if (geometry.type === 'BoxGeometry') boxFacing(geometry, o.getWorldScale(scale), facing)
    const placed = new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld)
    geom.applyMatrix4(placed)
    // A mirrored piece comes out inside out, so wind its faces the other way.
    if (placed.determinant() < 0) {
      const index = geom.index.array
      for (let i = 0; i < index.length; i += 3) {
        const first = index[i]
        index[i] = index[i + 1]
        index[i + 1] = first
      }
    }
    const colors = new Float32Array(count * 3)
    const tints = geometry.attributes.shade,
      { color } = o.material
    for (let i = 0; i < count; i++) {
      const tint = tints ? tints.getX(i) : 1
      colors[i * 3] = color.r * tint
      colors[i * 3 + 1] = color.g * tint
      colors[i * 3 + 2] = color.b * tint
      if (kind === matter.leaf)
        for (let k = 0; k < 3; k++) facing[i * 4 + k] = position.array[i * 3 + k]
    }
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    geom.setAttribute('facing', new T.BufferAttribute(facing, 4))
    geom.setAttribute('matter', new T.BufferAttribute(new Float32Array(count).fill(kind), 1))
    return geom
  }

  function parts(g) {
    g.updateWorldMatrix(true, true)
    const inverse = g.matrixWorld.clone().invert(),
      list = []
    g.traverse((o) => {
      if (o.isMesh) list.push(finish(o, inverse))
    })
    return list
  }

  // Merge without a mesh, for models that will be instanced.
  const shape = (g) => mergeGeometries(parts(g))

  // Leaves are cut out in the shader. Everything else is solid, which lets the
  // graphics card skip whatever is hidden behind it.
  const leafy = (geom) => geom.attributes.matter.array.includes(matter.leaf)
  const paint = { leaves: null, solid: null }
  function solid(geoms) {
    const merged = mergeGeometries(geoms),
      leaves = leafy(merged)
    const material = (paint[leaves ? 'leaves' : 'solid'] ??= sceneryMaterial({}, leaves))
    return new T.Mesh(merged, material)
  }

  function batch(g) {
    const list = parts(g)
    g.clear()
    g.add(solid(list))
  }

  // Merge a whole world by area, so the parts out of view are never drawn.
  // World edits listen in, to find each object again inside its area.
  function batchAreas(g, cell = 130) {
    const areas = new Map(),
      { beforeBatch, batched } = g.userData,
      sources = new Map(),
      meshes = []
    beforeBatch?.()
    if (batched) g.traverse((o) => o.isMesh && meshes.push(o))
    for (const [i, geom] of parts(g).entries()) {
      if (batched) sources.set(geom, meshes[i])
      geom.computeBoundingSphere()
      const { x, z } = geom.boundingSphere.center
      const key = [Math.floor(x / cell), Math.floor(z / cell), leafy(geom)].join()
      if (!areas.has(key)) areas.set(key, [])
      areas.get(key).push(geom)
    }
    g.clear()
    // Largest first, so the end of the list can be dropped once it is too small to see.
    for (const list of areas.values()) {
      const size = (geom) => geom.boundingSphere.radius
      list.sort((a, b) => size(b) - size(a))
      const area = solid(list)
      let end = 0
      area.userData.pieces = list.map((geom) => [size(geom), (end += geom.index.count)])
      area.geometry.computeBoundingBox()
      area.geometry.computeBoundingSphere()
      batched?.(
        area,
        list.map((geom) => ({
          source: sources.get(geom),
          count: geom.attributes.position.count,
          faces: geom.index.count / 3,
        })),
      )
      g.add(area)
    }
  }

  // Leave out pieces smaller than a speck from here. Haze hides things sooner.
  function trimAreas(g, camera, pixels, haze) {
    const metre = pixels / 2 / Math.tan((camera.fov * Math.PI) / 360)
    for (const { geometry, userData } of g.children) {
      const { pieces } = userData,
        away = geometry.boundingBox.distanceToPoint(camera.position),
        clear = Math.max(0.25, Math.exp(-((away * haze) ** 2))),
        least = (quality.speck * away) / (metre * clear)
      let low = 0,
        high = pieces.length
      while (low < high) {
        const middle = (low + high) >> 1
        if (pieces[middle][0] >= least) low = middle + 1
        else high = middle
      }
      geometry.setDrawRange(0, low ? pieces[low - 1][1] : 0)
    }
  }
  return {
    resetSeed,
    rand,
    orange,
    navy,
    white,
    mint,
    mesh,
    group,
    box,
    rock,
    leaves,
    chevron,
    post,
    pennant,
    shape,
    batch,
    batchAreas,
    trimAreas,
  }
}
