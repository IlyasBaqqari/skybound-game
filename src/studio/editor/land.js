import * as T from 'three'
import { fitTerrain } from '../../worlds/format/assets.js'
import { finish } from '../../worlds/format/materials.js'
import { groundOf } from '../../worlds/format/surfaces.js'
import { sculpt } from '../../worlds/format/sculpt.js'

// Tells each land shape what it stands on, and draws again only what that changes.
export function createLand(studio) {
  const { kit, lands, landscapeSource, models, region, surface } = studio
  // A short number for a list or hole that is replaced, never changed.
  const marks = new WeakMap()
  let marked = 0
  const mark = (item) => marks.get(item) ?? (marks.set(item, ++marked), marked)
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
        JSON.stringify([o, around, studio.volume.terrain.holes(own).map(mark)], brief),
      options: {
        terrain: studio.volume.terrain,
        ground: surface.baseHeight,
        span: region.wide ? 1080 : 800,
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
      JSON.stringify([lands(), studio.draft.volumes.map(mark)], brief)
    if (text === studio.landText) return
    studio.landText = text
    studio.volume.land()
    if (studio.draft.pools.length || studio.draft.world?.ground.sea != null)
      studio.basins.rebuild(true)
  }
  function refitLand(some = lands()) {
    for (const o of some) if (models.has(o.id)) fitTerrain(models.get(o.id), o)
  }
  function rebuildTerrain() {
    studio.volume.reset()
    sculpt(surface, landscapeSource.ground, studio.original, studio.draft.brushes)
    studio.soil++
    studio.strokes = []
    studio.volume.rebuild()
    studio.basins.rebuild(true)
  }
  Object.assign(studio, { brief, settle, syncLand, refitLand, rebuildTerrain })
}
