import './helpers/no-screen.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { liquidSolver } from '../src/worlds/format/liquids.js'
import { terrainHit, sculpt } from '../src/worlds/format/sculpt.js'
import { createGrid } from '../src/worlds/shared/grid.js'
import { createGround } from '../src/worlds/shared/ground.js'
import { pullFace } from '../src/studio/extrude.js'
import { collider } from '../src/worlds/format/assets.js'
import { createScenery } from '../src/worlds/format/scenery.js'
import { shapes } from '../src/worlds/format/terrain.js'
import { angles } from '../src/worlds/shared/pieces.js'
import { carved } from '../src/worlds/format/carved.js'
import { column, gaps, volumes } from '../src/worlds/format/volume.js'

assert.deepEqual(column(0, 0, 15, [{ x: 0, y: 6, z: 0, radius: 3, mode: 'Dig' }]), [
  [-Infinity, 3],
  [9, 15],
])
assert.deepEqual(column(0, 0, 15, [{ x: 0, y: 16, z: 0, radius: 3, mode: 'Grow' }]), [
  [-Infinity, 19],
])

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
    faces = Array.from({ length: position.count / 3 }, (_, i) => [0, 1, 2].map((n) => at(i * 3 + n)))
  let leaks = 0
  for (let i = 0; i < faces.length; i += 11) {
    const [a, b] = faces[i],
      x = (a[0] + b[0]) / 2 + 0.002,
      z = (a[1] + b[1]) / 2 - 0.003
    if (Math.abs(x) > 19 || Math.abs(z) > 15) continue
    let net = 0
    for (const [p, q, r] of faces) {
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

console.log(
  'Studio geometry passed: both grids, connected and separate basins, rim clipping, ray parity, all six local face drags, packed land, holes without gaps',
)
