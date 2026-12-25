import assert from 'node:assert/strict'
import * as T from 'three'
import { basin } from '../src/studio/basins.js'
import { terrainHit, sculpt } from '../src/studio/project.js'
import { createGrid } from '../src/worlds/shared/grid.js'
import { pullFace } from '../src/studio/extrude.js'
import { angles, collider } from '../src/studio/catalog.js'

for (const isles of [false, true]) {
  const surface = createGrid({ region: { isles } })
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
  const original = heights.slice()
  const stamps = [
    [0, 0],
    [7, 0],
    [14, 0],
    [14, 7],
    [14, 14],
    [42, 0],
  ].map(([x, z]) => ({ x, z, mode: 'Lower', strength: 5, hardness: 0.55, radius: 7 }))
  for (const stamp of stamps) sculpt(surface, mesh, original, [stamp], true)
  const filled = basin(surface, { x: 0, z: 0, y: 18 })
  assert.ok(filled.contains(14, 14), 'connected arm')
  assert.ok(!filled.contains(0, 14), 'outside the L')
  assert.ok(!filled.contains(42, 0), 'disconnected hollow')
  assert.ok(filled.volume > 0 && filled.depth.every((d) => d >= 0))
  const over = basin(surface, { x: 0, z: 0, y: 35 })
  assert.ok(over.level <= 20 && over.level > 19.95)
  assert.equal(basin(surface, { x: 100, z: 50, y: 23 }), null)
  const before = heights.slice()
  sculpt(surface, mesh, original, stamps)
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
console.log(
  'Studio geometry passed: both grids, connected and separate basins, rim clipping, ray parity, all six local face drags',
)
