import { portals } from './portal.js'
import { isleSites, islandPaths, atLava } from '../solara-isles/isles.js'
import { riftSites, paths } from '../saffron-rift/rift.js'
import { buildAtlas } from '../../ui/map.js'
import { roads as routes } from '../highland-park/valley.js'

export function createNavigation({ terrain, platforms, collections, runs, race }) {
  const { region, surface, water, mountain } = terrain
  const { height } = surface
  const { wet } = water
  const { areas, trails, sliceAreas, coinAreas } = collections
  const { mountainPath, traverse } = mountain
  const chart = document.createElement('canvas')
  const navigation = { portalPad: undefined, atlas: undefined, placePortal, refreshAtlas }

  function placePortal() {
    const [x, y, z] = portals[region.worldIndex]
    navigation.portalPad = {
      x,
      y: y + 0.29,
      z,
      w: 10.9,
      d: 10.9,
      radius: 5.45,
      kind: 'portal',
      heading: region.isles ? 0.79 : region.rift ? -0.785 : 0,
    }
    platforms.push(navigation.portalPad)
    if (region.worldIndex) race.start = navigation.portalPad
  }

  function atlasDetails() {
    if (region.isles)
      return {
        paths: islandPaths,
        summit: region.islandRoutes[0],
        areas: sliceAreas,
        labels: isleSites.map((site) => site.slice(5, 7)),
      }
    if (region.rift)
      return {
        paths,
        summit: platforms.filter((p) => p.summit),
        areas: coinAreas,
        labels: riftSites.map((site) => site.slice(6)),
      }
    return { paths: routes, summit: traverse, areas: [...areas, trails] }
  }

  function refreshAtlas(level) {
    navigation.atlas = level
      ? null
      : buildAtlas(chart, {
          isles: region.isles,
          rift: region.rift,
          height,
          wet,
          atLava,
          platforms,
          runs,
          portalPad: navigation.portalPad,
          mountainPath,
          ...atlasDetails(),
        })
  }
  return navigation
}
