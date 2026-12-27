import { portals } from './portal.js'
import { isleSites, islandPaths, atLava } from '../solara-isles/isles.js'
import { riftSites, paths } from '../saffron-rift/rift.js'
import { buildAtlas } from '../../ui/atlas.js'
import { roads as routes } from '../highland-park/valley.js'

export function createNavigation({ terrain, platforms, collections, runs, race, fieldFloor }) {
  const { region, surface, water, mountain } = terrain
  const { height } = surface
  const { wet } = water
  const { areas, trails, sliceAreas, coinAreas } = collections
  const { mountainPath, traverse } = mountain
  const chart = document.createElement('canvas')
  const navigation = {
    portalPad: undefined,
    atlas: undefined,
    placePortal,
    besidePortal,
    refreshAtlas,
  }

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
    if (region.worldIndex) race.start = besidePortal()
  }

  // Level ground just off the pad, facing it, so walking forward travels.
  function besidePortal() {
    const { x, y, z, heading } = navigation.portalPad
    const spots = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9, 2.5, -2.5, 3.1].map((turn) => {
      const yaw = heading + turn
      const u = x + 8 * Math.sin(yaw),
        v = z + 8 * Math.cos(yaw)
      return { x: u, y: height(u, v), z: v, heading: yaw }
    })
    const drop = (p) => {
      const clear = !platforms.some(
        (q) =>
          q.kind !== 'portal' &&
          Math.abs(q.x - p.x) < q.w / 2 + 1 &&
          Math.abs(q.z - p.z) < q.d / 2 + 1,
      )
      return Math.abs(p.y - y) + (clear ? 0 : 50)
    }
    const best =
      spots.find((p) => drop(p) < 0.7) || spots.reduce((a, b) => (drop(b) < drop(a) ? b : a))
    return { ...best, kind: 'start', facing: true, surface: fieldFloor }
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
