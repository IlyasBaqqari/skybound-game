import './helpers/no-screen.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { strokeModes } from '../src/worlds/format/brush.js'
import { liquidSolver } from '../src/worlds/format/liquids.js'
import { terrainHit, sculpt } from '../src/worlds/format/sculpt.js'
import { createGrid } from '../src/worlds/shared/grid.js'
import { createGround } from '../src/worlds/shared/ground.js'
import { landscapes } from '../src/studio/landscape/presets.js'
import { emptyWorld, print, read, write } from '../src/worlds/format/format.js'
import { makeIslands } from '../src/studio/landscape/islands.js'
import { landOf } from '../src/worlds/format/landscape.js'
import { pullFace } from '../src/studio/extrude.js'
import { collider, colliders } from '../src/worlds/format/colliders.js'
import { touches } from '../src/core/angled-shapes.js'
import { buildSolidPlatform } from '../src/worlds/format/generic.js'
import { propModel } from '../src/worlds/format/styles.js'
import { createScenery } from '../src/worlds/format/scenery.js'
import { createTerrain, shapes } from '../src/worlds/format/terrain.js'
import { angles } from '../src/worlds/shared/pieces.js'
import { carved } from '../src/worlds/format/carved.js'
import { clear, createMould, RISE } from '../src/worlds/format/mould.js'
import { createLandPieces, pieceDefaults, pieceShapes } from '../src/worlds/format/land-pieces.js'
import { column, gaps, volumes } from '../src/worlds/format/volume.js'

assert.deepEqual(column(0, 0, 15, [{ x: 0, y: 6, z: 0, radius: 3, mode: 'Dig' }]), [
  [-Infinity, 3],
  [9, 15],
])
assert.deepEqual(column(0, 0, 15, [{ x: 0, y: 16, z: 0, radius: 3, mode: 'Grow' }]), [
  [-Infinity, 19],
])

// Every face of a solid looks outwards, cut ones too, so none can be seen through. The faces of
// a closed shape cancel out, and one that looked inwards wouldn't.
for (const form of [{ arc: 90 }, { arc: 200 }, { arc: 60, hollow: 0.8 }, { hollow: 0.5 }]) {
  const { position } = buildSolidPlatform(
      { sides: 17, ...form },
      { w: 10, h: 4, d: 10 },
      new T.Color(),
    ).attributes,
    [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()],
    sum = new T.Vector3()
  let volume = 0
  for (let i = 0; i < position.count; i += 3) {
    ;[a, b, c].forEach((v, k) => v.fromBufferAttribute(position, i + k))
    volume += a.dot(b.clone().cross(c)) / 6
    sum.add(b.sub(a).cross(c.sub(a)))
  }
  const said = JSON.stringify([form, sum.length(), volume])
  assert.ok(sum.length() < 0.01 && volume > 1, 'a closed shape ' + said)
}

for (const isles of [false, true]) {
  const surface = createGrid({ region: { wide: isles } })
  const { grid, heights } = surface
  if (isles) {
    grid.xGrid = grid.zGrid = surface.wideGrid
    grid.stride = surface.wideGrid.length
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(800, 800, grid.stride - 1, grid.zGrid.length - 1).rotateX(-Math.PI / 2),
  )
  const p = mesh.geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = grid.xGrid[i % grid.stride],
      z = grid.zGrid[Math.floor(i / grid.stride)]
    heights[i] = 20
    p.setXYZ(i, x, 20, z)
  }
  const ground = createGround(new T.Group(), {
    geometry: mesh.geometry,
    material: mesh.material,
    grid,
    heights,
  })
  ground.editable()
  const original = heights.slice()
  const stamps = [
    [0, 0],
    [7, 0],
    [14, 0],
    [14, 7],
    [14, 14],
    [42, 0],
  ].map(([x, z]) => ({ x, z, mode: 'Lower', strength: 5, hardness: 0.55, radius: 7 }))
  for (const stamp of stamps) sculpt(surface, ground, original, [stamp], true)
  const flat = { openings: () => new Map(), spans: () => null }
  const solver = liquidSolver(surface, flat),
    dry = new Uint8Array(heights.length)
  const solve = (pools, seeds = dry) => solver.solve(pools, seeds, () => 5)
  const inside = (body, x, z) => solver.contains(body, body.level, x, z)
  const water = (x, z, y) => ({ kind: 'Water', x, z, y })
  {
    const [body] = solve([water(0, 0, 18)]).bodies
    const { volume, depth } = solver.geometry(body, () => body.level)
    assert.ok(inside(body, 14, 14), 'connected arm')
    assert.ok(!inside(body, 0, 14), 'outside the L')
    assert.ok(!inside(body, 42, 0), 'disconnected hollow')
    assert.ok(volume > 0 && depth.every((d) => d >= 0))
    const [over] = solve([water(0, 0, 35)]).bodies
    assert.ok(over.spill && over.level <= 20 && over.level > 19.95)
    const open = water(100, 50, 23)
    assert.equal(solve([open]).results.get(open).state, 'dry')
    // Two pools in one hollow are one body, at the higher level.
    const low = water(14, 14, 16.5),
      high = water(0, 0, 18),
      apart = water(42, 0, 17)
    const merged = solve([low, high, apart])
    assert.equal(merged.bodies.length, 2)
    assert.equal(merged.results.get(low).state, 'joined')
    assert.equal(merged.results.get(low).body.level, 18)
    for (let k = 0; k < heights.length; k++)
      assert.ok(merged.bodies.filter((b) => b.mask[k]).length < 2, 'one body per column')
    // An inland hole below sea level stays dry until liquid is added.
    const deep = heights.slice()
    sculpt(surface, ground, original, [
      { x: 0, z: 0, y: -4, mode: 'Excavate', strength: 1, hardness: 0.5, radius: 12 },
    ])
    assert.ok(surface.height(0, 0) < 0)
    assert.equal(solve([]).sea.list.length, 0)
    // Existing water keeps its shore, joins a lower fill and yields to a higher one.
    const { stride: s } = grid
    const seeds = new Uint8Array(heights.length)
    for (let k = 0; k < s * grid.zGrid.length; k++) if (heights[k] < 5) seeds[k] = 1
    const below = water(0, 0, 3),
      above = water(0, 0, 9)
    assert.equal(solve([below], seeds).results.get(below).state, 'joined')
    const raised = solve([above], seeds)
    assert.equal(raised.sea.list.length, 0)
    assert.equal(raised.bodies[0].level, 9)
    heights.set(deep)
  }
  const before = heights.slice()
  sculpt(surface, ground, original, stamps)
  assert.deepEqual(heights, before)
  for (const [x, z] of [
    [0, 0],
    [17, 15],
    [-110, -120],
    [145, 65],
    [34.5, 2.1],
  ]) {
    const ray = new T.Raycaster(
      new T.Vector3(x, 50, z + 20),
      new T.Vector3(0.1, -1, -0.68).normalize(),
    )
    const point = terrainHit(surface, ray.ray),
      ref = ray.intersectObject(mesh)[0].point
    assert.ok(point.distanceTo(ref) < 0.0001)
  }
  for (const name of ['color', 'cliff'])
    mesh.geometry.setAttribute(name, new T.Float32BufferAttribute(new Float32Array(p.count * 3), 3))
  const draft = { objects: [], volumes: [] },
    actor = { pos: new T.Vector3(0, 10, 0) }
  const vol = volumes(
    { terrain: { surface }, landscapeSource: { ground }, display: { scene: new T.Scene() }, actor },
    () => draft,
  )
  const index = mesh.geometry.index.array.slice()
  const point = new T.Raycaster(new T.Vector3(0, 55, 0), new T.Vector3(0, -1, 0))
  const originalY = vol.hit(point).y
  const dig = { mode: 'Dig', x: 0, y: originalY, z: 0, radius: 5 }
  draft.volumes.push(dig)
  vol.update(dig)
  assert.ok(Math.abs(vol.hit(point).y - originalY + 5) < 0.05)
  vol.play(true)
  assert.equal(surface.height(0, 0), originalY - 5)
  vol.reset()
  assert.deepEqual(mesh.geometry.index.array, index)
  assert.equal(vol.hit(point).y, originalY)
  vol.update({ ...dig, mode: 'Grow' })
  assert.ok(Math.abs(vol.hit(point).y - originalY - 5) < 0.05)
  vol.reset()
  // A mountain that was dragged is the same as one that stood there from the start.
  draft.volumes.length = 0
  draft.world = { climate: 'highland', ground: { surface: 'grass', height: 0 } }
  const mountain = {
      ...{ id: 'm', kind: 'Land', shape: 'peak', x: -40, y: 0, z: -30, w: 110, h: 60, d: 100 },
      ...{ yaw: 0, surface: 'ground', sides: 'auto', color: '#ffffff', join: 'ground' },
    },
    outline = () => {
      const all = []
      for (let x = -90; x < 60; x += 7.3)
        for (let z = -90; z < 40; z += 7.7) {
          const y = surface.baseHeight(x, z)
          all.push(vol.spans(x, z, y) ?? [[-Infinity, y]])
        }
      return JSON.stringify(all)
    }
  draft.objects.push(mountain)
  vol.rebuild()
  const there = outline(),
    cut = mesh.geometry.index.array.slice()
  mountain.x -= 30
  vol.rebuild()
  for (let i = 0; i < 6; i++) {
    mountain.x += 5
    assert.ok(vol.sketch(), 'it moved')
  }
  assert.equal(vol.sketch(), null, 'it stayed')
  vol.land()
  while (vol.catchUp());
  assert.ok(outline() === there, 'the same land')
  assert.deepEqual(mesh.geometry.index.array, cut)
  vol.reset()
}
{
  // A pool drains sideways into a tunnel dug from it, but not into a sealed cave.
  const surface = createGrid({ region: { wide: true } })
  const { grid, heights } = surface
  grid.xGrid = grid.zGrid = surface.wideGrid
  grid.stride = surface.wideGrid.length
  const { stride: s, xGrid: X } = grid
  for (let k = 0; k < s * s; k++)
    heights[k] = Math.hypot(X[k % s], X[Math.floor(k / s)]) < 12 ? 10 : 20
  const tunnel = [14, 18, 22].map((x) => ({ mode: 'Dig', x, y: 13, z: 0, radius: 4 }))
  const cave = { mode: 'Dig', x: 0, y: 2, z: 0, radius: 4 }
  const ops = [...tunnel, cave],
    cuts = new Map()
  grid.cutMask = new Set()
  const spans = (x, z, y) => column(x, z, y, ops)
  for (let k = 0; k < s * s; k++) {
    const x = X[k % s],
      z = X[Math.floor(k / s)]
    if (!ops.some((o) => Math.hypot(x - o.x, z - o.z) < o.radius)) continue
    cuts.set(k, gaps(spans(x, z, heights[k])))
    for (const n of [k, k - 1, k - s, k - s - 1]) grid.cutMask.add(n)
  }
  const solver = liquidSolver(surface, { spans, openings: () => cuts })
  const seeds = new Uint8Array(heights.length)
  const pool = { kind: 'Water', x: 0, z: 0, y: 14, bed: 10 },
    lower = { kind: 'Water', x: 0, z: 0, y: 1, bed: -2 }
  const { bodies, results } = solver.solve([pool, lower], seeds, () => 5)
  assert.equal(bodies.length, 1)
  assert.equal(results.get(lower).state, 'under')
  assert.ok(solver.contains(bodies[0], 14, 0, 0, 13), 'open pool')
  assert.ok(solver.contains(bodies[0], 14, 20.25, 0, 12), 'flooded tunnel')
  assert.ok(!solver.contains(bodies[0], 14, 20.25, 0, 20), 'ground above the tunnel')
  assert.ok(!solver.contains(bodies[0], 14, 0, 0, -1), 'sealed cave below the pool')
  const { positions } = solver.geometry(bodies[0], () => 14)
  assert.ok(positions.some((v, i) => i % 3 === 0 && v > 20))
  assert.ok(
    positions.every((v, i) => i % 3 !== 1 || v === 14),
    'one flat surface',
  )
  for (let i = 0; i < s * s; i++) if (X[i % s] < -150) seeds[i] = 1
  heights.fill(1)
  seeds.fill(1)
  for (let i = 0; i < 4; i++) solver.solve([], seeds, () => 5)
  const t = performance.now()
  solver.solve([], seeds, () => 5)
  console.log('Whole-map sea solve', (performance.now() - t).toFixed(1), 'ms')
}
// Holes are drawn without gaps. Straight down through any seam, a ray goes into the land
// exactly once more than it comes out.
for (const tip of ['round', 'square', 'cross', 'star']) {
  const surface = createGrid({ region: { wide: true } }),
    { grid, heights } = surface
  grid.xGrid = grid.zGrid = surface.wideGrid
  const s = (grid.stride = grid.xGrid.length),
    X = grid.xGrid,
    flat = () => new T.BufferAttribute(new Float32Array(s * s * 3).fill(1), 3),
    attributes = { color: flat(), cliff: flat(), normal: flat() },
    cells = new Set()
  for (let k = 0; k < s * s; k++) {
    const x = X[k % s],
      z = X[Math.floor(k / s)]
    heights[k] = 14 + 5 * Math.sin(x * 0.09) * Math.cos(z * 0.08)
    if (Math.abs(x) < 22 && Math.abs(z) < 18) cells.add(k)
  }
  const ops = [0, 1, 2, 3, 4, 4].map((i) => ({
    mode: i === 3 ? 'Grow' : 'Dig',
    x: i * 4 - 8,
    y: 13 + (i % 3),
    z: (i % 2) * 4 - 2,
    radius: 4.5,
    turn: i * 17,
    tip,
  }))
  const { position } = carved(surface, { geometry: { attributes } }, cells, ops).attributes,
    at = (i) => [position.getX(i), position.getZ(i)],
    faces = Array.from({ length: position.count / 3 }, (_, i) =>
      [0, 1, 2].map((n) => at(i * 3 + n)),
    )
  // Faces by the square metres they lie over, so each ray only meets the few near it.
  const near = new Map(),
    square = (n) => Math.floor(n / 2)
  for (const face of faces) {
    const [u, v] = [0, 1].map((n) => face.map((q) => q[n]))
    for (let i = square(Math.min(...u)); i <= square(Math.max(...u)); i++)
      for (let j = square(Math.min(...v)); j <= square(Math.max(...v)); j++) {
        const k = i + ',' + j
        if (!near.has(k)) near.set(k, [])
        near.get(k).push(face)
      }
  }
  let leaks = 0
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b] = faces[i],
      x = (a[0] + b[0]) / 2 + 0.002,
      z = (a[1] + b[1]) / 2 - 0.003
    if (Math.abs(x) > 19 || Math.abs(z) > 15) continue
    let net = 0
    for (const [p, q, r] of near.get(square(x) + ',' + square(z)) ?? []) {
      const [u, v, w] = [
        [p, q],
        [q, r],
        [r, p],
      ].map(([m, n]) => (n[0] - m[0]) * (z - m[1]) - (n[1] - m[1]) * (x - m[0]))
      if (u < 0 && v < 0 && w < 0) net++
      else if (u > 0 && v > 0 && w > 0) net--
    }
    if (net !== 1) leaks++
  }
  assert.ok(leaks < 2, leaks + ' gaps round holes made with the ' + tip + ' brush')
}
// Tiles are worked out in lists they share. What a tile looks like can't depend on which ones
// were drawn before it.
{
  const surface = createGrid({ region: { wide: true } }),
    { grid, heights } = surface
  grid.xGrid = grid.zGrid = surface.wideGrid
  const s = (grid.stride = grid.xGrid.length),
    flat = () => new T.BufferAttribute(new Float32Array(s * s * 3).fill(1), 3),
    ground = { geometry: { attributes: { color: flat(), cliff: flat(), normal: flat() } } },
    pieces = createLandPieces(),
    piece = (id, shape, x, size) => ({
      ...pieceDefaults,
      ...{ id, shape, kind: 'Land', x, y: 14, z: 0, seed: 3, ...size },
      ...{ sharp: 0.5, bumps: 0.4, cliffs: 0.2, spread: 6 },
      ...{ pitch: 0, yaw: 0, roll: 0, points: [], group: '' },
    })
  heights.fill(14)
  pieces.set([
    piece('low', 'mound', -60, { w: 24, h: 6, d: 24 }),
    piece('tall', 'peak', 60, { w: 50, h: 70, d: 50 }),
  ])
  const mould = createMould(surface, createTerrain(), pieces)
  // Colours are the world's business.
  mould.look = () => null
  mould.lay()
  const tile = (x) => {
      const [i, j] = [x, 0].map((n) => grid.xGrid.findIndex((at) => at > n) & ~7),
        cells = new Set(Array.from({ length: 64 }, (_, n) => (j + (n >> 3)) * s + i + (n & 7))),
        { attributes, index } = carved(surface, ground, cells, [], mould, [i, j, i + 8, j + 8])
      return [attributes.position.data.array, index.array].map((list) => [...list])
    },
    low = tile(-60),
    tall = tile(60)
  assert.ok([...low[0], ...tall[0]].every(Number.isFinite), 'every point is somewhere')
  assert.ok(low[1].length > 300 && tall[1].length > low[1].length, 'both tiles have land')
  assert.deepEqual(tile(-60), low, 'a low tile after a tall one')
  assert.deepEqual(tile(60), tall, 'a tall tile after a low one')
}
const o = { x: 1, y: 2, z: 3, w: 4, h: 5, d: 6, pitch: 34, roll: 15, yaw: 80 }
function face(o, axis, sign) {
  const point = new T.Vector3(0, o.h / 2, 0)
  point.setComponent(axis, point.getComponent(axis) + (sign * [o.w, o.h, o.d][axis]) / 2)
  return point.applyEuler(angles(o)).add(o)
}
for (let axis = 0; axis < 3; axis++)
  for (const sign of [-1, 1]) {
    const moved = { ...o, ...pullFace(o, axis, sign, 3) }
    assert.ok(face(moved, axis, -sign).distanceTo(face(o, axis, -sign)) < 1e-6)
    assert.ok(Math.abs(face(moved, axis, sign).distanceTo(face(o, axis, sign)) - 3) < 1e-6)
    const c = collider(moved)
    assert.ok(c.y > c.bottom && c.w > 0 && c.d > 0)
  }
// Land is packed together for play. It must keep the colour of its steep sides, or they turn
// black, and where it lies on the map, or paths stop at its foot.
{
  const scene = new T.Group(),
    ground = new T.MeshStandardMaterial(),
    land = ['plateau', 'mesa'].map((shape, i) => {
      const { size, options } = shapes[shape],
        [w, h, d] = size
      return { ...options, id: shape, kind: 'Terrain', shape, x: 20 + i * 30, y: 0, z: 20, w, h, d }
    })
  createScenery(scene).shape(land, ground, {})
  const packed = scene.children[0].children[0],
    { cliff, uv, position } = packed.geometry.attributes
  assert.equal(packed.material, ground)
  assert.equal(uv.count, position.count)
  for (let i = 0; i < cliff.count; i++)
    assert.ok(cliff.getX(i) + cliff.getY(i) + cliff.getZ(i) > 0.01, 'a side with no colour')
}
// Every ready-made landscape keeps its shape through a file, with whatever lies around it.
for (const [id, { layer, islands, cover }] of Object.entries(landscapes)) {
  const file = emptyWorld({ id: 'land', name: 'Land' })
  file.ground.sea = null
  file.ground.below = { kind: 'clouds', at: -8 }
  file.ground.open = !layer
  file.land = {
    clearing: { at: [0, 0], radius: 14 },
    cover,
    layers: layer ? [{ id: 'l1', seed: 7, ...layer }] : [],
    ...(islands && { islands: { seed: 3, ...islands } }),
  }
  const draft = read(file),
    again = read(JSON.parse(print(write(draft)))),
    [one, two] = [draft, again].map((d) => landOf(d, 320))
  assert.deepEqual(again, draft, id)
  for (let x = -300; x <= 300; x += 75) {
    assert.ok(Number.isFinite(one(x, x / 2)), id)
    assert.equal(one(x, x / 2), two(x, x / 2), id)
  }
  if (islands) {
    const made = () => makeIslands(draft.land.islands, draft.world.ground, 320)
    assert.ok(made().length > 3, id + ' should make islands')
    assert.deepEqual(made(), made(), id + ' should make the same islands each time')
  }
}

// Dig and Grow move the land's own surface the way it faces, evenly, and leave no gaps.
{
  // A 40 m high cliff over ground at 10 m, or an island in the air.
  function land(high, objects = []) {
    const surface = createGrid({ region: { wide: true } }),
      { grid, heights } = surface,
      X = (grid.xGrid = grid.zGrid = surface.wideGrid),
      s = (grid.stride = X.length),
      geometry = new T.PlaneGeometry(800, 800, s - 1, s - 1).rotateX(-Math.PI / 2),
      { position } = geometry.attributes
    for (let k = 0; k < s * s; k++) {
      heights[k] = high(X[k % s])
      position.setXYZ(k, X[k % s], heights[k], X[Math.floor(k / s)])
    }
    for (const name of ['color', 'cliff'])
      geometry.setAttribute(name, new T.Float32BufferAttribute(position.count * 3, 3))
    geometry.computeVertexNormals()
    const material = new T.MeshBasicMaterial(),
      ground = createGround(new T.Group(), { geometry, material, grid, heights }),
      ground0 = { surface: 'grass', cover: 'grass' },
      draft = { objects, volumes: [], world: { ground: ground0, climate: 'highland' } },
      scene = new T.Scene()
    ground.editable()
    const volume = volumes(
      {
        terrain: { surface },
        landscapeSource: { ground },
        display: { scene },
        actor: { pos: new T.Vector3(0, 10, 0) },
      },
      () => draft,
    )
    volume.land()
    const spans = (x, z) => {
        const y = surface.baseHeight(x, z)
        return volume.spans(x, z, y) ?? [[-Infinity, y]]
      },
      draw = (mode, radius, strength, ...path) => {
        const id = mode + draft.volumes.length,
          op = { id, mode, path: [], radius, strength, hardness: 0.5 },
          live = (draft.volumes.push(op), volume.draw(op))
        for (const point of path) live.to(point)
        live.end()
        return op
      }
    return { surface, draft, volume, scene, spans, draw }
  }
  const near = (a, b, off = 0.25) => assert.ok(Math.abs(a - b) < off, a + ' is not ' + b)
  {
    const { surface, spans, draw, volume, scene, draft } = land((x) => (x < 0 ? 40 : 10))
    draw('Grow', 5, 3, [30, 10, 0, 0, 1, 0], [32, 10, 0, 0, 1, 0], [30, 10, 0, 0, 1, 0])
    for (const x of [29, 30.5, 32]) near(spans(x, 0)[0][1], 13)
    near(surface.height(31, 0), 13)
    const way = volume.facing(new T.Vector3(-1, 25, 0), 4),
      out = way.toArray().map((v) => +v.toFixed(3) || 0)
    assert.ok(way.x > 0.9, 'a cliff faces out')
    draw('Dig', 5, 8, [-1, 25, 0, ...out])
    const cave = spans(-4, 0)
    assert.equal(cave.length, 2)
    near(cave[1][1], 40)
    assert.ok(cave[0][1] < 23 && cave[1][0] > 27)
    draw('Grow', 5, 6, [-1, 25, 30, ...out])
    assert.ok(spans(3, 30).length === 2 && spans(3, 30)[1][1] < 32, 'a shelf hangs from the wall')

    // Straight down, a ray goes into the land once more than it comes out.
    const faces = []
    scene.updateMatrixWorld()
    scene.traverse((mesh) => {
      const at = mesh.geometry?.attributes.position
      if (!at) return
      const { index } = mesh.geometry
      for (let n = 0; n < (index ?? at).count; n += 3)
        faces.push(
          [0, 1, 2].map((m) =>
            new T.Vector3().fromBufferAttribute(at, index ? index.getX(n + m) : n + m),
          ),
        )
    })
    let leaks = 0
    for (let x = -11.03; x < 7; x += 0.71)
      for (let z = -7.01; z < 37; z += 1.37) {
        let net = 0
        for (const [a, b, c] of faces) {
          const [u, v, w] = [
            [a, b],
            [b, c],
            [c, a],
          ].map(([p, q]) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x))
          if (u < 0 && v < 0 && w < 0) net++
          else if (u > 0 && v > 0 && w > 0) net--
        }
        // Squares nothing reached still belong to the ground itself.
        if (net !== 1 && net !== 0) leaks++
      }
    assert.equal(leaks, 0)

    // What is loaded from a file is what was drawn.
    const spots = [-9, -4, -1.5, 2, 4, 30.5].flatMap((x) => [0, 1.7, 30].map((z) => [x, z])),
      drawn = spots.map(([x, z]) => spans(x, z)),
      file = write({ ...read(emptyWorld({ id: 'clay', name: 'Clay' })), volumes: draft.volumes }),
      again = read(JSON.parse(print(file))).volumes
    assert.deepEqual(
      again.map(({ mode, path }) => [mode, path]),
      draft.volumes.map(({ mode, path }) => [mode, path]),
    )
    draft.volumes = again
    volume.rebuild()
    spots.forEach(([x, z], i) =>
      spans(x, z).forEach((span, n) => near(span[1], drawn[i][n][1], 0.01)),
    )
  }
  {
    // On thin land only the side being worked on moves, and the marks go where the land goes.
    const island = {
        ...{ kind: 'Terrain', id: 'i', shape: 'island', x: 0, y: 30, z: 0, w: 30, h: 12, d: 30 },
        yaw: 0,
      },
      { spans, draw, volume } = land(() => 5, [island]),
      [low, high] = spans(-6, 0)[1]
    const dug = draw('Dig', 5, 3, [-6, high, 0, 0, 1, 0])
    assert.deepEqual(dug.on, ['i'])
    near(spans(-6, 0)[1][0], low, 0.6)
    near(spans(-6, 0)[1][1], high - 3, 0.6)
    const under = spans(3, 2)[1][0]
    draw('Grow', 5, 4, [3, under, 2, 0, -1, 0])
    near(spans(3, 2)[1][0], under - 4, 0.6)
    // What was done to a shape moves and turns with it.
    Object.assign(island, { x: 100, y: 33, yaw: 90 })
    volume.land()
    assert.deepEqual(spans(3, 2), [[-Infinity, 5]])
    near(spans(102, -3)[1][0], under - 1, 0.7)
    near(spans(100, 6)[1][1], high, 0.7)
  }
  {
    const ball = { kind: 'Terrain', id: 'b', shape: 'sphere', x: 0, y: 20, z: 0, w: 14, h: 14 },
      { spans } = land(() => 5, [{ ...ball, d: 14, yaw: 0, rough: 0, bumps: 0, corner: 1 }]),
      [, [low, high]] = spans(0, 0)
    near(low, 20, 0.5)
    near(high, 34, 0.5)
    const side = spans(5, 0)[1]
    near(side[1] - side[0], 2 * Math.sqrt(49 - 25), 1)
  }
}
// Every kind of stroke keeps its path, height and end through a file, on the ground and on a
// shape, and changes the ground the same way afterwards.
{
  const strokes = strokeModes.map((mode, i) => ({
      id: 's' + i,
      mode,
      path: [
        [i * 4 - 20, 0],
        [i * 4 - 14, 8],
      ],
      radius: 9,
      strength: mode === 'Smooth' || mode === 'Restore' ? 0.6 : 3,
      ...(['Flatten', 'Plateau', 'Slope'].includes(mode) && { level: 17.5 }),
      ...(mode === 'Slope' && { end: 24 }),
    })),
    file = emptyWorld({ id: 'strokes', name: 'Strokes' })
  file.strokes = strokes
  file.terrain = [
    {
      id: 'hill',
      shape: 'hill',
      at: [60, 14, 0],
      strokes: strokes.map((s) => ({
        ...s,
        id: 'h' + s.id,
        path: [
          [0, 0.1],
          [0.2, 0.1],
        ],
      })),
    },
  ]
  const draft = read(file),
    again = read(JSON.parse(print(write(draft))))
  assert.deepEqual(again, draft)
  assert.equal(draft.brushes.find((b) => b.mode === 'Flatten').y, 17.5)
  assert.equal(draft.brushes.find((b) => b.mode === 'Slope').end, 24)
}
// The runner collides with the shape a piece is given, not the box it started as.
{
  const piece = {
    ...{ kind: 'Prop', x: 0, y: 0, z: 0, w: 8, h: 12, d: 8, yaw: 0, pitch: 0, roll: 0, form: {} },
    ...{ style: 'any-building', color: '#ffffff', solid: true },
  }
  for (const change of [{ form: { bend: 0.5 } }, { form: { twist: 60 } }, { roll: 25, yaw: 20 }]) {
    const o = { ...piece, ...change },
      geometry = propModel(o)
        .geometry.clone()
        .applyMatrix4(
          new T.Matrix4().compose(
            new T.Vector3(),
            new T.Quaternion().setFromEuler(angles(o)),
            new T.Vector3(o.w, o.h, o.d),
          ),
        ),
      model = new T.Mesh(geometry, new T.MeshBasicMaterial({ side: T.DoubleSide })),
      ray = new T.Raycaster(),
      up = new T.Vector3(0, 1, 0),
      boxes = colliders(o)
    geometry.computeBoundingBox()
    const { min, max } = geometry.boundingBox,
      size = max.clone().sub(min)
    let wrong = 0,
      total = 0
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++)
        for (let k = 0; k < 9; k++) {
          const p = new T.Vector3(i + 0.53, j + 0.47, k + 0.51)
            .divideScalar(9)
            .multiply(size)
            .add(min)
          ray.set(p, up)
          const drawn =
              ray.intersectObject(model).reduce((n, h) => n + Math.sign(h.face.normal.y), 0) > 0,
            felt = boxes.some((b) =>
              b.faces
                ? touches(b, p.x, p.y, p.z, 0)
                : p.y < b.y &&
                  p.y > b.bottom &&
                  Math.abs(p.x - b.x) < b.w / 2 &&
                  Math.abs(p.z - b.z) < b.d / 2,
            )
          total++
          wrong += drawn !== felt
        }
    assert.ok(wrong / total < 0.05, JSON.stringify(change) + ' ' + wrong + ' of ' + total)
    assert.ok(boxes.length <= 24, boxes.length + ' shapes')
  }
  // Players run through leaves, and a straight building keeps its plain boxes.
  const tree = colliders({ ...piece, style: 'any-tree', w: 9, h: 9, d: 9 })
  assert.ok(tree.every((b) => b.w < 3 && b.d < 3))
  assert.ok(colliders(piece).length < 9)
}

// Land pieces skip the levels that are clearly inside or outside. A stretched or tilted one
// must never skip past thin land, and every piece is saved and read back the same.
{
  let seed = 7
  const chance = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32,
    from = (a, b) => a + chance() * (b - a),
    kinds = Object.keys(pieceShapes),
    all = []
  for (let n = 0; n < 480; n++) {
    const shape = kinds[n % kinds.length],
      tilt = n % 3 === 0,
      hollow = n % 4 === 1,
      o = {
        id: 'land-' + n,
        kind: 'Land',
        name: pieceShapes[shape].name,
        ...pieceDefaults,
        ...pieceShapes[shape].options,
        shape,
        ...{ x: 0, y: hollow ? -20 : 14, z: 0 },
        ...{ w: from(8, 90), h: from(4, 60), d: from(8, 90) },
        pitch: tilt ? from(-90, 90) : 0,
        yaw: from(0, 360),
        roll: tilt ? from(-90, 90) : 0,
        leanX: n % 5 ? 0 : from(-20, 20),
        sharp: chance(),
        hollow,
        seed: n,
        soft: from(0, 12),
        joined: n % 7 > 0,
        points: n % 5 ? undefined : [[0.2, 0.8, 0.1, 0.1, from(-0.5, 0.5), -0.1, 0.4]],
        surface: 'ground',
        sides: 'auto',
        color: '#ffffff',
        // The second half have bottoms of their own.
        ...(n >= 240 && {
          deep: n % 5 === 1 ? null : from(2, 50),
          flat: n % 5 === 2 ? null : chance(),
          tipX: n % 5 === 3 ? 0 : from(-15, 15),
          tipZ: from(-15, 15),
          lowBumps: n % 2 ? null : chance(),
          lowSurface: n % 3 ? 'auto' : 'sand',
        }),
      },
      land = createLandPieces()
    all.push(o)
    land.set([o])
    const { min, max } = land.list[0].box
    for (let c = 0; c < 30; c++) {
      const [x, z] = [from(min.x, max.x), from(min.z, max.z)],
        here = land.near(x, z),
        col = here && land.column(here, x, z, 14)
      if (!col?.range) continue
      const [low, high] = col.range,
        at = (k) => land.measure(col, k * RISE, k * RISE - 14)
      for (let k = Math.floor(low / RISE); k * RISE <= high; k++) {
        const v = at(k)
        for (let skip = clear(v, RISE); skip > 0 && k * RISE <= high; skip--)
          assert.equal(at(++k) < 0, v < 0, shape + ' ' + n + ' skips past land')
      }
    }
  }

  // Every shape's bottom goes as deep, as wide and as far over as it is told.
  for (const shape of kinds) {
    const base = {
        id: 'one',
        kind: 'Land',
        ...pieceDefaults,
        ...pieceShapes[shape].options,
        shape,
        ...{ x: 0, y: 100, z: 0, w: 40, h: 20, d: 40, bumps: 0, cliffs: 0, seed: 1 },
        joined: false,
        surface: 'ground',
      },
      hollow = !!base.hollow,
      // The lowest land, or the lowest air of a hollow, and how much there is part way up.
      look = (more) => {
        const land = createLandPieces()
        land.set([{ ...base, ...more }])
        let [low, wide, at] = [Infinity, 0, 0]
        for (let x = -39.5; x < 40; x += 1) {
          const here = land.near(x, 0),
            // Hollows on their own are measured inside solid rock.
            col = here && land.column(here, x, 0, hollow ? 200 : -200)
          if (!col) continue
          let deepest = Infinity
          for (let y = 40; y < 126; y += 0.5) {
            const v = land.measure({ ...col, parts: open(col.parts) }, y, hollow ? -50 : 50)
            if (hollow ? v > 0 : v < 0) {
              deepest = y
              break
            }
          }
          if (deepest < low) [low, at] = [deepest, x]
          if (deepest < 101) wide++
        }
        return { low, wide, at }
      },
      // One that only cuts its own group has none here, so let it cut everything.
      open = (parts) =>
        hollow
          ? parts.map((p) => ({
              ...p,
              set: { ...p.set, open: [...p.set.open, ...p.set.own], own: [] },
            }))
          : parts
    const rim = shape === 'island' || shape === 'pool',
      [shallow, deep] = rim
        ? [look({}), look({ h: 30, y: 90 })]
        : [look({ deep: 8 }), look({ deep: 26 })]
    assert.ok(deep.low < shallow.low - 6, shape + ' goes deeper ' + JSON.stringify([shallow, deep]))
    const [point, slab] = [0, 1].map((flat) => look({ flat, deep: 16 }))
    assert.ok(slab.wide >= point.wide, shape + ' is wider ' + JSON.stringify([point, slab]))
    const over = look({ flat: 0.1, deep: 16, tipX: 10 })
    assert.ok(over.at > look({ flat: 0.1, deep: 16 }).at + 3, shape + ' leans over ' + over.at)
  }
  const draft = read({ ...emptyWorld({ id: 'try', name: 'Try' }), pieces: [] })
  draft.objects.push(...all)
  const file = write(draft)
  assert.equal(file.pieces.length, all.length)
  assert.deepEqual(write(read(JSON.parse(JSON.stringify(file)))).pieces, file.pieces)
}

// A rock with a wide blend next to a hill's foot. It once pulled up a wall of land along the
// line where the foot starts, and stopped dead at the edge of the rock's own room.
{
  const at = (shape, more) => ({
    ...{ kind: 'Land', shape, x: 0, y: 14, z: 0, w: 30, h: 12, d: 30, yaw: 0, pitch: 0, roll: 0 },
    ...pieceDefaults,
    ...pieceShapes[shape].options,
    ...more,
  })
  for (const joined of [true, false])
    for (const [soft, spread] of [
      [23, 0],
      [36, 17],
    ]) {
      const land = createLandPieces(false, () => 14)
      land.set([
        at('mound', { id: 'hill', spread: 8, soft: 8 }),
        at('ball', {
          id: 'rock',
          x: 34,
          y: joined ? 13 : 19,
          w: 14,
          h: 8,
          d: 12,
          joined,
          soft,
          spread,
        }),
      ])
      const top = (x, z) => {
        const near = land.near(x, z),
          here = near && land.column(near, x, z, 14)
        if (!here?.range) return 14
        let was = 1
        for (let y = 45; y > 8; y -= 0.5) {
          const v = land.measure(here, y, y - 14)
          if (v < 0) return y + (0.5 * v) / (v - was)
          was = v
        }
        return 8
      }
      for (let z = -21; z <= 21; z += 3) {
        let was = top(-20, z)
        for (let x = -19.6; x < 70; x += 0.4) {
          const h = top(x, z)
          if (Math.hypot(x - 34, z) > 13)
            assert.ok(Math.abs(h - was) < 1.2, 'a wall of land at ' + [x, z, was, h, soft, joined])
          was = h
        }
      }
    }
}
console.log(
  'Studio geometry passed: both grids, connected and separate basins, rim clipping, ray parity, all six local face drags, packed land, holes without gaps, landscapes, digging and growing, bent and tilted hitboxes, land pieces',
)
