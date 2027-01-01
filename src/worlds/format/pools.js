import * as T from 'three'
import { lavaMaterial } from '../solara-isles/eruption.js'
import { poolOf } from './land-pieces.js'
import { liquidSolver } from './liquids.js'

// Pools, the sea and tunnels share one solver, so liquids join where they meet.
// The game and Studio both use this, so a pool fills the same in each.
export function createPools(game, volume, getDraft) {
  const { terrain, display, landscapeSource, actor } = game
  const { surface, water, region } = terrain
  const group = new T.Group()
  display.scene.add(group)
  const hot = lavaMaterial(display.scene)
  hot.uniforms.t = water.waterMaterial.uniforms.time
  hot.uniforms.mist = water.waterMaterial.uniforms.mist
  const solver = liquidSolver(surface, volume),
    sand = new T.Color(0xe6c780),
    basalt = new T.Color(0x4a3436)
  let seeds,
    ground,
    stained = false,
    solved = null,
    playing = false
  const levelAt = (k) => {
    const { xGrid, zGrid, stride: s } = surface.grid
    return water.seaLevel(xGrid[k % s], zGrid[Math.floor(k / s)])
  }
  function clearDrawing() {
    for (const node of group.children) node.geometry.dispose()
    group.clear()
  }
  function clear() {
    clearDrawing()
    solved = seeds = null
    surface.liquidAt = region.lavaAt = undefined
  }
  function draw(material, { positions, depth }) {
    if (!positions.length) return
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('depth', new T.Float32BufferAttribute(depth, 1))
    const mesh = new T.Mesh(g, material)
    if (material !== hot) mesh.renderOrder = water.waterMesh.userData.order
    group.add(mesh)
  }
  function bodyAt(x, z, feet) {
    if (!solved) return
    for (const body of solved.bodies) if (solver.contains(body, body.level, x, z, feet)) return body
    const level = water.seaLevel(x, z)
    if (solver.contains(solved.sea, level, x, z, feet)) return { ...solved.sea, level }
  }
  // The game's lakes have sandy beds. Give pools the same, and lava scorched rock.
  function paintBeds(bodies) {
    if (!bodies.length && !stained) return
    const { color } = landscapeSource.ground.geometry.attributes,
      tone = new T.Color()
    color.array.set(ground)
    for (const { mask, level, kind } of bodies)
      for (let k = 0; k < mask.length; k++) {
        if (!mask[k]) continue
        tone.fromArray(ground, k * 3)
        tone.lerp(
          kind === 'Lava' ? basalt : sand,
          0.35 + 0.65 * T.MathUtils.smoothstep(level - surface.heights[k], 0, 1.4),
        )
        tone.toArray(color.array, k * 3)
      }
    color.needsUpdate = true
    stained = bodies.length > 0
  }
  // The ground has new colours, so beds are stained from those.
  function repaint() {
    ground = landscapeSource.ground.geometry.attributes.color.array.slice()
    stained = false
  }
  // The land of a world file was laid out again, so find its sea again.
  function reseed(heights) {
    const { sea } = region.file.ground
    for (let k = 0; k < heights.length; k++) seeds[k] = sea !== null && heights[k] < sea ? 1 : 0
  }
  // Remember the scene's own water before any edits are applied.
  function capture() {
    seeds = surface.flooded.slice()
    repaint()
    surface.liquidAt = (x, z, feet = playing ? actor.pos.y : undefined) => bodyAt(x, z, feet)
    region.lavaAt = (x, z) => {
      const body = surface.liquidAt(x, z)
      return body?.kind === 'Lava' ? body.level : undefined
    }
  }
  function rebuild(redrawSea = false) {
    if (!seeds) return
    clearDrawing()
    const restore = volume.stamp()
    const { objects, pools } = getDraft(),
      filled = objects.filter((o) => o.kind === 'Land' && o.liquid).map(poolOf)
    solved = solver.solve([...pools, ...filled], seeds, levelAt)
    // The land pieces that are filled, by id.
    solved.pieces = new Map(filled.map((p) => [p.piece.id, { p, ...solved.results.get(p) }]))
    const { sea, bodies } = solved,
      { flooded } = surface
    let changed = redrawSea
    for (let k = 0; k < sea.mask.length; k++) {
      const next = sea.mask[k] ? 1 : 0
      if (flooded[k] !== next) {
        flooded[k] = next
        changed = true
      }
    }
    if (changed) water.fillWater(landscapeSource.ground.geometry)
    if (surface.grid.cutMask?.size) draw(water.waterMaterial, solver.geometry(sea, levelAt, true))
    paintBeds(bodies)
    for (const body of bodies) {
      const mesh = solver.geometry(body, () => body.level)
      body.volume = mesh.volume
      draw(body.kind === 'Lava' ? hot : water.poolMaterial, mesh)
    }
    restore()
  }
  // Whether land that changed inside a box could matter to a pool or a filled hollow.
  function reach({ min: from, max: to }) {
    if (!solved) return true
    const { xGrid: X, zGrid: Z, stride: s } = surface.grid,
      near = ([x0, x1, z0, z1]) =>
        x0 < to.x + 6 && x1 > from.x - 6 && z0 < to.z + 6 && z1 > from.z - 6
    for (const body of solved.bodies) {
      if (!body.room) {
        const room = (body.room = [Infinity, -Infinity, Infinity, -Infinity])
        for (const k of body.list) {
          const [x, z] = [X[k % s], Z[Math.floor(k / s)]]
          room[0] = Math.min(room[0], x)
          room[1] = Math.max(room[1], x)
          room[2] = Math.min(room[2], z)
          room[3] = Math.max(room[3], z)
        }
      }
      if (near(body.room)) return true
    }
    // One that is dry could start to hold.
    return [...solved.pieces.values()].some(({ p: { piece: o } }) => {
      const far = Math.hypot(o.w, o.d) / 2
      return near([o.x - far, o.x + far, o.z - far, o.z + far])
    })
  }
  return {
    reach,
    capture,
    repaint,
    reseed,
    rebuild,
    clear,
    levelAt,
    bodyAt,
    play(active) {
      playing = active
    },
    get solved() {
      return solved
    },
  }
}
