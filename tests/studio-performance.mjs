import './helpers/no-screen.mjs'
import * as T from 'three'
import { createGrid } from '../src/worlds/shared/grid.js'
import { createGround } from '../src/worlds/shared/ground.js'
import { sculpt, terrainHit } from '../src/worlds/format/sculpt.js'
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
  const attr = mesh.geometry.attributes.position
  for (let i = 0; i < attr.count; i++) {
    const x = grid.xGrid[i % grid.stride],
      z = grid.zGrid[Math.floor(i / grid.stride)]
    heights[i] = Math.sin(x * 0.02) + Math.cos(z * 0.03)
    attr.setXYZ(i, x, heights[i], z)
  }
  const ground = createGround(new T.Group(), {
    geometry: mesh.geometry,
    material: mesh.material,
    grid,
    heights,
  })
  ground.editable()
  const original = heights.slice(),
    ray = new T.Raycaster()
  const totals = [],
    picks = [],
    stamps = []
  for (let i = -8; i < 50; i++) {
    const x = i * 1.15 - 25
    ray.set(new T.Vector3(x, 42, 34), new T.Vector3(0.12, -1, -0.73).normalize())
    const t = performance.now()
    const p = terrainHit(surface, ray.ray)
    const t1 = performance.now()
    sculpt(
      surface,
      ground,
      original,
      [{ x: p.x, z: p.z, radius: 12, strength: 0.25, mode: 'Raise' }],
      true,
    )
    const t2 = performance.now()
    attr.clearUpdateRanges()
    if (i >= 0) {
      picks.push(t1 - t)
      stamps.push(t2 - t1)
      totals.push(t2 - t)
    }
  }
  const median = (a) => +a.sort((a, b) => a - b)[25].toFixed(4)
  console.log(
    isles ? 'Isles' : 'Highland/Rift',
    attr.count,
    'vertices, median ms: pick',
    median(picks),
    'stamp',
    median(stamps),
    'combined',
    median(totals),
  )
}
