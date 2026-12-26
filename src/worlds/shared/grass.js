import * as T from 'three'
import { matter, randomFrom, sceneryMaterial } from '../../core/art.js'

// A clump of curved blades. Every normal points up so grass takes the same light
// as the ground it grows from. The distant kind has a single facet to each blade.
function tuft(coarse) {
  const random = randomFrom(5)
  const position = [],
    color = [],
    index = []
  for (let i = 0; i < (coarse ? 6 : 7); i++) {
    const a = i * 0.95 + random() * 0.5,
      c = Math.cos(a),
      s = Math.sin(a),
      out = 0.12 + random() * 0.5,
      tall = 0.62 + random() * 0.42,
      w = coarse ? 0.055 : 0.052,
      base = position.length / 3
    const px = (random() - 0.5) * 0.6,
      pz = (random() - 0.5) * 0.6
    for (const [t, k] of [
      [0, -1],
      [0, 1],
      ...(coarse
        ? []
        : [
            [0.55, -0.8],
            [0.55, 0.8],
          ]),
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
    if (coarse) index.push(base, base + 1, base + 2)
    else
      index.push(
        base,
        base + 1,
        base + 2,
        base + 1,
        base + 3,
        base + 2,
        base + 2,
        base + 3,
        base + 4,
      )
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
  const eye = { value: new T.Vector3() }

  // Two rings follow the runner: dense tufts nearby and sparse simple ones far
  // out. Every tuft starts and stops at its own distance, so neither ring has
  // an edge to notice.
  function ring({ cell, reach, each, from, coarse }) {
    const side = reach * 2 + 1,
      split = light ? 2 : 4
    const material = sceneryMaterial({ side: T.DoubleSide, roughness: 1 }, false)
    const range = { value: new T.Vector2(from, reach * cell) }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.grassEye = eye
      shader.uniforms.grassRange = range
      shader.vertexShader =
        'uniform vec3 grassEye;uniform vec2 grassRange;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
 {
  vec3 root=instanceMatrix[3].xyz;
  float own=fract(sin(dot(root.xz,vec2(41.3,289.1)))*9137.7),away=distance(root,grassEye);
  float stop=grassRange.y*(.45+.5*own),start=grassRange.x*(.6+.5*own);
  transformed*=(1.-smoothstep(stop*.82,stop,away))*(grassRange.x>0.?smoothstep(start*.8,start,away):1.);
 }`,
        )
    }
    // Each ring is split into patches, so grass behind the camera is skipped.
    const model = tuft(coarse),
      slots = Array.from({ length: side * side }, () => ({ x: NaN, z: NaN })),
      patches = Array.from({ length: split * split }, () => ({ slots: [] }))
    slots.forEach((slot, k) => {
      const across = Math.floor(((k % side) * split) / side),
        down = Math.floor((Math.floor(k / side) * split) / side)
      slot.patch = patches[down * split + across]
      slot.at = slot.patch.slots.push(slot) - 1
    })
    for (const patch of patches) {
      const count = patch.slots.length * each
      const field = new T.InstancedMesh(model, material, count)
      field.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
      field.instanceMatrix.setUsage(T.DynamicDrawUsage)
      field.instanceColor.setUsage(T.DynamicDrawUsage)
      field.boundingSphere = new T.Sphere()
      field.receiveShadow = true
      scene.add(field)
      patch.field = field
    }
    return { cell, reach, each, side, slots, patches, wide: coarse ? 1.9 : 1, fresh: true }
  }
  const rings = light
    ? [
        ring({ cell: 6, reach: 5, each: 24, from: 0 }),
        ring({ cell: 14, reach: 5, each: 26, from: 18, coarse: true }),
      ]
    : [
        ring({ cell: 6, reach: 9, each: 44, from: 0 }),
        ring({ cell: 14, reach: 10, each: 56, from: 34, coarse: true }),
      ]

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
    for (const ring of rings) {
      ring.fresh = true
      for (const s of ring.slots) s.x = NaN
    }
  }

  const bounds = new T.Box3(),
    corner = new T.Vector3()
  function measure({ cell }, { slots, field }) {
    bounds.makeEmpty()
    for (const s of slots) {
      if (s.low > s.high) continue
      bounds.expandByPoint(corner.set(s.x * cell - 1, s.low - 1, s.z * cell - 1))
      bounds.expandByPoint(corner.set((s.x + 1) * cell + 1, s.high + 3, (s.z + 1) * cell + 1))
    }
    bounds.getBoundingSphere(field.boundingSphere)
    field.userData.bare = bounds.isEmpty()
  }

  function sow({ cell, each, wide }, slot, cx, cz) {
    const { field } = slot.patch
    slot.low = Infinity
    slot.high = -Infinity
    const random = randomFrom((cx * 73856093) ^ (cz * 19349663) ^ (cell * 7919))
    for (let i = 0; i < each; i++) {
      const k = slot.at * each + i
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
              .scale(
                size.set((0.62 + h * 0.3) * wide, h * (0.8 + 0.2 * wide), (0.62 + h * 0.3) * wide),
              )
              .setPosition(x, y, z)
            slot.low = Math.min(slot.low, y)
            slot.high = Math.max(slot.high, y)
            const vary = 0.94 + 0.2 * random()
            field.setColorAt(k, shade.multiplyScalar(vary))
          }
        }
      }
      if (!h) place.makeScale(0, 0, 0)
      field.setMatrixAt(k, place)
    }
    field.instanceMatrix.addUpdateRange(slot.at * each * 16, each * 16)
    field.instanceColor.addUpdateRange(slot.at * each * 3, each * 3)
  }

  // New cells sit past the point where their tufts have shrunk away, so a few
  // can be sown each frame without anything showing.
  function follow(at) {
    eye.value.copy(at)
    const drop = at.y - height(at.x, at.z)
    for (const ring of rings) {
      const { cell, reach, side, slots, patches } = ring
      const shown = session.mode !== 3 && drop < reach * cell
      for (const { field } of patches) field.visible = shown && !field.userData.bare
      if (!shown) continue
      const mx = Math.floor(at.x / cell),
        mz = Math.floor(at.z / cell)
      let left = ring.fresh ? Infinity : 7
      const changed = new Set()
      for (let j = -reach; j <= reach && left; j++)
        for (let i = -reach; i <= reach && left; i++) {
          const cx = mx + i,
            cz = mz + j
          const s = slots[(((cz % side) + side) % side) * side + (((cx % side) + side) % side)],
            { patch } = s
          if (s.x === cx && s.z === cz) continue
          if (!changed.has(patch)) {
            patch.field.instanceMatrix.clearUpdateRanges()
            patch.field.instanceColor.clearUpdateRanges()
            changed.add(patch)
          }
          left--
          s.x = cx
          s.z = cz
          sow(ring, s, cx, cz)
        }
      ring.fresh = false
      for (const patch of changed) {
        const { field } = patch
        field.instanceMatrix.needsUpdate = field.instanceColor.needsUpdate = true
        measure(ring, patch)
        field.visible = !field.userData.bare
      }
    }
  }
  return { plant, follow }
}
