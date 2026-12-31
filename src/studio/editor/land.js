import * as T from 'three'
import { fitTerrain } from '../assets.js'
import { finish } from '../../worlds/format/materials.js'
import { groundOf } from '../../worlds/format/surfaces.js'
import { codeOf } from '../../worlds/format/code.js'
import { coverGround, landOf, layLand } from '../../worlds/format/landscape.js'
import { sculpt } from '../../worlds/format/sculpt.js'
import { spanOf } from '../../worlds/shared/grid.js'

// Tells each land shape what it stands on, and draws again only what that changes.
export function createLand(studio) {
  const { kit, lands, landscapeSource, models, region, renderer, surface } = studio
  // A short number for a list or hole that is replaced, never changed.
  const marks = new WeakMap()
  let marked = 0
  const mark = (item) => marks.get(item) ?? (marks.set(item, ++marked), marked)
  // A stroke that digs changes while it is drawn.
  const holeMark = (hole) =>
    hole.ops
      ? hole.ops.map((op) => [mark(op), op.path.length, op.strength].join(':')).join()
      : mark(hole)
  const brief = (key, value) => (key === 'strokes' && value ? mark(value) : value)
  // Changes when the ground under a shape does, and not for brushwork elsewhere.
  function soilUnder({ o: { x, z }, reach }) {
    const near = reach + 4
    const last = studio.strokes.findLastIndex(
      (b) => x + near > b.x0 && x - near < b.x1 && z + near > b.z0 && z - near < b.z1,
    )
    return studio.soil + '/' + last
  }
  // A brush stroke is over. Draw again whatever stands on the ground it moved.
  function settle(box) {
    studio.strokes.push(box)
    recolour()
    studio.volume.refresh(box)
    refitLand()
  }
  const plainLand = finish(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      defines: { STANDARD: '', ART_GROUND: '' },
    }),
  )
  plainLand.userData.shared = true
  kit.land = (o) => {
    const own = o.id && studio.volume.terrain.find(o.id),
      base = studio.draft.world ? groundOf(studio.draft.world) : 'grass'
    if (!own)
      return {
        material: plainLand,
        key: base + JSON.stringify(o),
        options: { base, baseColor: studio.draft.world?.ground.color },
      }
    const { material } = landscapeSource.ground,
      around = studio.volume.terrain.list
        .filter((p) => Math.hypot(p.o.x - o.x, p.o.z - o.z) < p.reach + own.reach)
        .map((p) => p.o)
    return {
      material,
      key:
        soilUnder(own) +
        base +
        material.uuid +
        JSON.stringify([o, around, studio.volume.terrain.holes(own).map(holeMark)], brief),
      options: {
        terrain: studio.volume.terrain,
        ground: surface.baseHeight,
        span: spanOf(region),
        base,
        baseColor: studio.draft.world?.ground.color,
        baseEffect: studio.draft.world?.ground.effect,
      },
    }
  }
  function syncLand() {
    const text =
      studio.soil +
      '/' +
      studio.strokes.length +
      JSON.stringify(
        [
          lands(),
          studio.draft.volumes.map(mark),
          studio.draft.objects.filter((o) => o.kind === 'Land'),
          [...studio.sight.hidden],
        ],
        brief,
      )
    if (text === studio.landText) return
    studio.landText = text
    studio.volume.land()
    const wet = studio.draft.pools.length || studio.draft.world?.ground.sea != null || filled()
    // Once more after the last of it has been emptied.
    if (wet || wasWet) studio.basins.rebuild(true)
    wasWet = !!wet
    // The land may only be drawn roughly yet, so liquids settle again once it is done.
    studio.liquidDue = !!wet
  }
  let wasWet = false
  const filled = () => studio.draft.objects.some((o) => o.kind === 'Land' && o.liquid)
  // Land pieces are being dragged. Draw them roughly, once for each frame.
  function sketchPieces() {
    const box = studio.volume.sketch()
    if (!filled() || (box && !studio.basins.reach(box))) return
    // Liquids take a while to settle, so they follow a little behind.
    if (performance.now() < settled) return sketchLandPieces()
    const from = performance.now()
    studio.basins.rebuild()
    settled = performance.now() + (performance.now() - from) * 2
  }
  let settled = 0
  function sketchLandPieces() {
    studio.sketchDue = true
    studio.invalidate()
  }
  function refitLand(some = lands()) {
    for (const o of some) if (models.has(o.id)) fitTerrain(models.get(o.id), o)
  }
  // The ground's colours follow its height, so they change with it.
  function recolour() {
    const { land, world } = studio.draft
    if (!world) return
    const { low, high, sides } = land?.cover ?? {},
      varied = !!(low || high || sides || codeOf(world)?.color)
    if (!varied && !tinted) return
    tinted = varied
    coverGround(studio.draft, surface, landscapeSource.ground)
    studio.basins.repaint()
  }
  let tinted = false
  // Lay out the land of a world file from its settings. A `skip` above 1 is rougher but
  // quick enough to follow a slider.
  const landKey = () => {
    const { land, world } = studio.draft,
      { height, sea, below, open } = world.ground
    return JSON.stringify([land?.layers, land?.clearing, height, sea, below, open])
  }
  let laid = ''
  function layGround(skip = 1) {
    const { world } = studio.draft
    if (!world) return
    const { height, sea, below, open } = world.ground
    Object.assign(region.file.ground, { height, sea, below: below && { ...below }, open })
    const key = landKey() + skip
    if (key === laid) return
    laid = key
    layLand(landOf(studio.draft, region.limit), surface.grid, studio.original, skip)
    studio.basins.reseed(studio.original)
    surface.waterCeiling = Math.max(sea ?? -1000, 6)
  }
  // Follow a slider with the bare land and its water. Holes come back once it stops.
  function sketchLand(skip) {
    layGround(skip)
    studio.volume.reset()
    sculpt(surface, landscapeSource.ground, studio.original, studio.draft.brushes)
    recolour()
    studio.basins.rebuild(true)
    renderer.shadowMap.needsUpdate = true
  }
  // A scene was opened, with its land laid out by the game.
  function landOpened() {
    tinted = !!studio.draft.world
    laid = studio.draft.world ? landKey() + 1 : ''
  }
  function rebuildTerrain() {
    layGround()
    studio.volume.reset()
    sculpt(surface, landscapeSource.ground, studio.original, studio.draft.brushes)
    recolour()
    studio.soil++
    studio.strokes = []
    studio.volume.rebuild()
    studio.basins.rebuild(true)
  }
  Object.assign(studio, {
    brief,
    settle,
    syncLand,
    sketchLandPieces,
    sketchPieces,
    refitLand,
    rebuildTerrain,
    layGround,
    sketchLand,
    recolour,
    landOpened,
  })
}
