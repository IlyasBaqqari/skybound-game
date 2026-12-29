import { discoveries } from '../../progression/discoveries.js'

export function createLandscapePass({
  field,
  roads,
  vegetation,
  grass,
  collision,
  terrain,
  platforms,
  lightning,
  tide,
}) {
  const { park, region, surface } = terrain
  const { height } = surface
  const { indexPlatforms } = collision

  function populate(level) {
    roads()
    vegetation()
    grass.plant(region.pads)
    indexPlatforms()
    const pieces = level ? [] : discoveries(region.worldIndex, platforms, height, lightning)
    tide.load(level ? -1 : region.worldIndex, platforms, pieces, park.buoys)
  }
  function settle() {
    vegetation()
    grass.plant(region.pads)
    indexPlatforms()
  }
  return { field, populate, settle }
}
