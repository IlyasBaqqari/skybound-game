import * as T from 'three'
import { column } from '../../core/angled-shapes.js'
import { quality } from '../../core/quality.js'
import { matter, randomFrom, sceneryMaterial } from '../../core/art.js'
import { spanOf, widest } from './grid.js'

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
  // Grass grows on the land, not on sloping planks laid over it.
  const height = surface.land
  const eye = { value: new T.Vector3() }
  // Each tuft is kept as its place, turn and height, colour, and where it starts and stops.
  const NOTE = 11

  // Two rings follow the runner: dense tufts nearby and sparse simple ones far
  // out. Every tuft starts and stops at its own distance, so neither ring has
  // an edge to notice.
  function ring({ cell, reach, each, from, coarse }) {
    const side = reach * 2 + 1
    const material = sceneryMaterial({ side: T.DoubleSide, roughness: 1 }, false)
    material.onBeforeCompile = (shader) => {
      shader.uniforms.grassEye = eye
      shader.vertexShader =
        'uniform vec3 grassEye;attribute vec2 span;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
 {
  float away=distance(instanceMatrix[3].xyz,grassEye);
  transformed*=(1.-smoothstep(span.y*.82,span.y,away))*(span.x>0.?smoothstep(span.x*.8,span.x,away):1.);
 }`,
        )
    }
    // Room for the tufts that can stand in view at once. The rest are only noted down.
    const model = tuft(coarse),
      count = side * side * each,
      span = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2),
      field = new T.InstancedMesh(model, material, count)
    field.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    model.setAttribute('span', span)
    for (const list of [field.instanceMatrix, field.instanceColor, span])
      list.setUsage(T.DynamicDrawUsage)
    field.count = 0
    field.frustumCulled = false
    field.receiveShadow = true
    scene.add(field)
    const slots = Array.from({ length: side * side }, (_, at) => ({ at, x: NaN, z: NaN, live: 0 }))
    const notes = new Float32Array(count * NOTE)
    return {
      cell,
      reach,
      each,
      from,
      side,
      slots,
      notes,
      field,
      wide: coarse ? 1.9 : 1,
      fresh: true,
    }
  }
  const rings =
    quality.grass === 'light'
      ? [
          ring({ cell: 6, reach: 5, each: 24, from: 0 }),
          ring({ cell: 14, reach: 5, each: 26, from: 18, coarse: true }),
        ]
      : [
          ring({ cell: 6, reach: 9, each: 44, from: 0 }),
          ring({ cell: 14, reach: 10, each: 56, from: 34, coarse: true }),
        ]

  const span = widest
  const blocked = new Uint8Array(span * span)
  const mask = document.createElement('canvas')
  mask.width = mask.height = span
  const pen = mask.getContext('2d', { willReadFrequently: true })
  const shade = new T.Color()

  // Read the painted paths once per world, then clear the ground under decks. Studio
  // plants again after an edit, and brings the decks it's still holding. That is `gentle`:
  // what stands stays until its turn comes, a few cells each frame.
  function plant(decks = [], gentle = false) {
    const width = spanOf(region),
      edge = (span - width) / 2
    pen.clearRect(0, 0, span, span)
    pen.drawImage(paving.image, edge, edge, width, width)
    const { data } = pen.getImageData(0, 0, span, span)
    for (let i = 0; i < blocked.length; i++) blocked[i] = data[i * 4 + 3] > 24
    for (const p of [...platforms, ...decks]) {
      if (p.kind === 'tree') continue
      const x0 = Math.floor(p.x - p.w / 2 + 540),
        x1 = Math.ceil(p.x + p.w / 2 + 540),
        z0 = Math.floor(p.z - p.d / 2 + 540),
        z1 = Math.ceil(p.z + p.d / 2 + 540)
      if (p.y - height(p.x, p.z) > 9) continue
      for (let z = Math.max(0, z0); z < Math.min(span, z1); z++)
        for (let x = Math.max(0, x0); x < Math.min(span, x1); x++)
          if (!p.faces || column(p, x - 539.5, z - 539.5, 0.7)) blocked[z * span + x] = 1
    }
    for (const ring of rings) {
      if (!gentle) ring.fresh = true
      for (const s of ring.slots) s.x = NaN
    }
  }
  // Sow just the cells around a place again, as while a brush moves over it.
  function touch(x, z, radius) {
    for (const { cell, slots } of rings)
      for (const s of slots)
        if (
          Math.abs((s.x + 0.5) * cell - x) < radius + cell / 2 &&
          Math.abs((s.z + 0.5) * cell - z) < radius + cell / 2
        )
          s.x = NaN
  }

  function sow({ cell, reach, each, from, wide, notes }, slot, cx, cz) {
    slot.live = 0
    slot.low = Infinity
    slot.high = -Infinity
    const random = randomFrom((cx * 73856093) ^ (cz * 19349663) ^ (cell * 7919))
    for (let i = 0; i < each; i++) {
      const x = (cx + random()) * cell,
        z = (cz + random()) * cell,
        turn = random() * 6.28,
        grow = random()
      const u = Math.floor(x + 540),
        v = Math.floor(z + 540)
      if (
        Math.abs(x) < region.limit + 40 &&
        Math.abs(z) < region.limit + 40 &&
        !blocked[v * span + u] &&
        !water.wet(x, z) &&
        surface.liquidAt?.(x, z)?.kind !== 'Lava'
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
            const h = (0.24 + 0.34 * grow) * (0.7 + 0.75 * drift),
              girth = (0.62 + h * 0.3) * wide,
              own = random()
            slot.low = Math.min(slot.low, y)
            slot.high = Math.max(slot.high, y)
            shade.multiplyScalar(0.94 + 0.2 * random())
            notes.set(
              [
                x,
                y,
                z,
                Math.cos(turn) * girth,
                Math.sin(turn) * girth,
                h * (0.8 + 0.2 * wide),
                shade.r,
                shade.g,
                shade.b,
                from * (0.6 + 0.5 * own),
                reach * cell * (0.45 + 0.5 * own),
              ],
              (slot.at * each + slot.live++) * NOTE,
            )
          }
        }
      }
    }
  }

  // Only tufts that are up and in front of the camera are handed over to be drawn, with a
  // few steps and a little turn to spare before the next time.
  const slack = 3,
    seen = { at: new T.Vector3(1e9), camera: new T.Vector3(), way: new T.Vector3(), fov: 0 }
  const way = new T.Vector3()
  function gather({ cell, each, slots, notes, field }, camera) {
    const { instanceMatrix, instanceColor } = field,
      { span } = field.geometry.attributes,
      { x: ex, y: ey, z: ez } = eye.value,
      { x: px, y: py, z: pz } = camera.position
    const slope = Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect) + 0.12
    let n = 0
    for (const slot of slots) {
      if (!slot.live) continue
      const dx = (slot.x + 0.5) * cell - px,
        dy = (slot.low + slot.high) / 2 - py,
        dz = (slot.z + 0.5) * cell - pz,
        size = cell * 0.75 + (slot.high - slot.low) / 2 + slack
      const along = dx * way.x + dy * way.y + dz * way.z
      const aside = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along))
      if (along < -size || aside > Math.max(0, along) * slope + size * (1 + slope)) continue
      const end = (slot.at * each + slot.live) * NOTE
      for (let o = slot.at * each * NOTE; o < end; o += NOTE) {
        const away = Math.hypot(notes[o] - ex, notes[o + 1] - ey, notes[o + 2] - ez)
        if (away > notes[o + 10] + slack || away < notes[o + 9] * 0.8 - slack) continue
        const m = instanceMatrix.array,
          k = n * 16
        m[k] = m[k + 10] = notes[o + 3]
        m[k + 8] = notes[o + 4]
        m[k + 2] = -notes[o + 4]
        m[k + 5] = notes[o + 5]
        m[k + 12] = notes[o]
        m[k + 13] = notes[o + 1]
        m[k + 14] = notes[o + 2]
        m[k + 15] = 1
        for (let j = 0; j < 3; j++) instanceColor.array[n * 3 + j] = notes[o + 6 + j]
        span.array[n * 2] = notes[o + 9]
        span.array[n * 2 + 1] = notes[o + 10]
        n++
      }
    }
    field.count = n
    for (const list of [instanceMatrix, instanceColor, span]) {
      list.clearUpdateRanges()
      list.addUpdateRange(0, n * list.itemSize)
      list.needsUpdate = n > 0
    }
  }

  // New cells sit past the point where their tufts have shrunk away, so a few
  // can be sown each frame without anything showing. True while some are left to sow.
  function follow(at, camera) {
    eye.value.copy(at)
    const drop = at.y - height(at.x, at.z)
    let stale = false,
      waiting = false
    const until = performance.now() + 2
    for (const ring of rings) {
      const { cell, reach, side, slots, field } = ring
      field.visible = session.mode !== 3 && drop < reach * cell
      if (!field.visible) {
        ring.idle = true
        continue
      }
      // Grass that has just come back into range has nothing handed over yet.
      if (ring.fresh || ring.idle) stale = true
      ring.idle = false
      const mx = Math.floor(at.x / cell),
        mz = Math.floor(at.z / cell)
      let left = ring.fresh ? Infinity : 7,
        sown = false
      for (let j = -reach; j <= reach && left; j++)
        for (let i = -reach; i <= reach && left; i++) {
          const cx = mx + i,
            cz = mz + j
          const s = slots[(((cz % side) + side) % side) * side + (((cx % side) + side) % side)]
          if (s.x === cx && s.z === cz) continue
          left--
          sown = true
          s.x = cx
          s.z = cz
          sow(ring, s, cx, cz)
          // Land with caves and shapes takes longer to read. The rest can wait a frame.
          if (!ring.fresh && performance.now() > until) left = 0
        }
      ring.fresh = false
      // The last of a new batch is in.
      if (sown && left) stale = true
      if (!left) waiting = true
    }
    camera.getWorldDirection(way)
    if (
      !stale &&
      seen.at.distanceTo(at) < slack * 0.8 &&
      seen.camera.distanceTo(camera.position) < slack * 0.8 &&
      seen.way.dot(way) > 0.9962 &&
      Math.abs(camera.fov - seen.fov) < 3
    )
      return waiting
    seen.at.copy(at)
    seen.camera.copy(camera.position)
    seen.way.copy(way)
    seen.fov = camera.fov
    for (const ring of rings) if (ring.field.visible) gather(ring, camera)
    return waiting
  }
  return { plant, touch, follow }
}
