import * as T from 'three'
import { matter, randomFrom, sceneryMaterial } from '../../core/art.js'

const cell = 6

// One tuft of five curved blades. Every normal points up so grass takes the
// same light as the ground it grows from.
function tuft() {
  const random = randomFrom(5)
  const position = [],
    color = [],
    index = []
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + random() * 0.5,
      c = Math.cos(a),
      s = Math.sin(a),
      out = 0.12 + random() * 0.5,
      tall = 0.62 + random() * 0.42,
      w = 0.075,
      base = i * 5
    const px = (random() - 0.5) * 0.6,
      pz = (random() - 0.5) * 0.6
    for (const [t, k] of [
      [0, -1],
      [0, 1],
      [0.55, -0.8],
      [0.55, 0.8],
      [1, 0],
    ]) {
      position.push(
        px + c * out * t * t - s * w * k,
        tall * t - 0.03,
        pz + s * out * t * t + c * w * k,
      )
      const tone = 0.86 + 0.5 * t
      color.push(tone, tone * 1.02, tone * (1 - 0.12 * t))
    }
    index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4)
  }
  const g = new T.BufferGeometry(),
    count = position.length / 3
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setAttribute(
    'normal',
    new T.Float32BufferAttribute(
      Array.from({ length: count * 3 }, (_, i) => +(i % 3 === 1)),
      3,
    ),
  )
  g.setAttribute('facing', new T.BufferAttribute(new Float32Array(count * 4), 4))
  g.setAttribute('matter', new T.BufferAttribute(new Float32Array(count).fill(matter.grass), 1))
  g.setIndex(index)
  return g
}

export function createGrass({ scene, surface, water, region, session, platforms, paving, tint }) {
  const { height } = surface
  const light = matchMedia('(pointer:coarse)').matches
  const reach = light ? 4 : 6,
    side = reach * 2 + 1,
    each = light ? 26 : 44
  const count = side * side * each
  const material = sceneryMaterial({ side: T.DoubleSide, roughness: 1 })
  const eye = { value: new T.Vector3() }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grassEye = eye
    shader.uniforms.grassReach = { value: reach * cell }
    shader.vertexShader =
      'uniform vec3 grassEye;uniform float grassReach;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 transformed*=1.-smoothstep(.66,1.,distance(instanceMatrix[3].xz,grassEye.xz)/grassReach);`,
      )
  }
  const field = new T.InstancedMesh(tuft(), material, count)
  field.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  field.instanceMatrix.setUsage(T.DynamicDrawUsage)
  field.instanceColor.setUsage(T.DynamicDrawUsage)
  field.frustumCulled = false
  field.receiveShadow = true
  scene.add(field)

  const slots = Array.from({ length: side * side }, () => ({ x: NaN, z: NaN }))
  const span = 1080
  const blocked = new Uint8Array(span * span)
  const mask = document.createElement('canvas')
  mask.width = mask.height = span
  const pen = mask.getContext('2d', { willReadFrequently: true })
  const place = new T.Matrix4(),
    size = new T.Vector3(),
    shade = new T.Color()

  // Read the painted paths once per world, then clear the ground under decks.
  function plant() {
    const width = region.isles ? 1080 : 800,
      edge = (span - width) / 2
    pen.clearRect(0, 0, span, span)
    pen.drawImage(paving.image, edge, edge, width, width)
    const { data } = pen.getImageData(0, 0, span, span)
    for (let i = 0; i < blocked.length; i++) blocked[i] = data[i * 4 + 3] > 24
    for (const p of platforms) {
      if (p.kind === 'tree') continue
      const x0 = Math.floor(p.x - p.w / 2 + 540),
        x1 = Math.ceil(p.x + p.w / 2 + 540),
        z0 = Math.floor(p.z - p.d / 2 + 540),
        z1 = Math.ceil(p.z + p.d / 2 + 540)
      if (p.y - height(p.x, p.z) > 9) continue
      for (let z = Math.max(0, z0); z < Math.min(span, z1); z++)
        for (let x = Math.max(0, x0); x < Math.min(span, x1); x++) blocked[z * span + x] = 1
    }
    for (const s of slots) s.x = NaN
  }

  function sow(slot, cx, cz) {
    const random = randomFrom((cx * 73856093) ^ (cz * 19349663))
    for (let i = 0; i < each; i++) {
      const k = slot * each + i
      const x = (cx + random()) * cell,
        z = (cz + random()) * cell,
        turn = random() * 6.28,
        grow = random()
      const u = Math.floor(x + 540),
        v = Math.floor(z + 540)
      let h = 0
      if (
        Math.abs(x) < region.limit + 40 &&
        Math.abs(z) < region.limit + 40 &&
        !blocked[v * span + u] &&
        !water.wet(x, z)
      ) {
        tint(x, z, shade)
        const { r, g, b } = shade
        // Grow only where the ground itself is green, thinning out towards sand and rock.
        const green = Math.min(g / (r + 0.001), g / (b + 0.001) - 0.35)
        if (green > 0.98 + 0.25 * grow) {
          const y = height(x, z)
          const slope = Math.abs(height(x + 0.8, z) - y) + Math.abs(height(x, z + 0.8) - y)
          const drift = 0.5 + 0.5 * Math.sin(x * 0.13 + Math.sin(z * 0.11) * 2) * Math.cos(z * 0.09)
          if (slope < 1.1) {
            h = (0.24 + 0.34 * grow) * (0.7 + 0.75 * drift)
            place
              .makeRotationY(turn)
              .scale(size.set(0.62 + h * 0.3, h, 0.62 + h * 0.3))
              .setPosition(x, y, z)
            const vary = 0.94 + 0.2 * random()
            field.setColorAt(k, shade.multiplyScalar(vary))
          }
        }
      }
      if (!h) place.makeScale(0, 0, 0)
      field.setMatrixAt(k, place)
    }
    field.instanceMatrix.addUpdateRange(slot * each * 16, each * 16)
    field.instanceColor.addUpdateRange(slot * each * 3, each * 3)
  }

  function follow(at) {
    eye.value.copy(at)
    const mx = Math.floor(at.x / cell),
      mz = Math.floor(at.z / cell)
    field.visible = session.mode !== 3 && at.y - height(at.x, at.z) < 32
    if (!field.visible) return
    let changed = false
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const cx = mx + i,
          cz = mz + j
        const slot = (((cz % side) + side) % side) * side + (((cx % side) + side) % side),
          s = slots[slot]
        if (s.x === cx && s.z === cz) continue
        if (!changed) {
          field.instanceMatrix.clearUpdateRanges()
          field.instanceColor.clearUpdateRanges()
        }
        changed = true
        s.x = cx
        s.z = cz
        sow(slot, cx, cz)
      }
    if (changed) field.instanceMatrix.needsUpdate = field.instanceColor.needsUpdate = true
  }
  return { plant, follow }
}
