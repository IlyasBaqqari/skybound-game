import { portals } from './portal.js'
import { hasLagoon } from '../solara-isles/wave-park.js'
import { isleSites, islandPaths, atLava } from '../solara-isles/isles.js'
import { riftSites, paths } from '../saffron-rift/rift.js'
import { buildAtlas, highlandLabels } from '../../ui/map.js'
import { worldZones } from './areas.js'
import { roads as routes } from '../highland-park/valley.js'

export function createNavigation({
  terrain,
  platforms,
  collections,
  runs,
  race,
  rings,
  fieldFloor,
}) {
  const { region, surface, water, mountain } = terrain
  const { height } = surface
  const { wet, waterAt } = water
  const { areas, trails, sliceAreas, coinAreas } = collections
  const { mountainPath, traverse } = mountain
  const chart = document.createElement('canvas')
  const navigation = {
    portalPad: undefined,
    atlas: undefined,
    placePortal,
    besidePortal,
    refreshAtlas,
    drawAtlas,
    placeList,
    labelFor,
    climateFor,
    zones: [],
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

  // The places of the current world, followed by its unplaced connecting trail.
  function placeList() {
    if (region.file) return region.places
    return region.isles ? sliceAreas : region.rift ? coinAreas : [...areas, trails]
  }

  function atlasDetails() {
    if (region.file) return { paths: region.paths, summit: [], labels: [] }
    if (region.isles)
      return {
        paths: islandPaths,
        summit: region.islandRoutes[0],
        labels: isleSites.map((site) => site.slice(5, 7)),
      }
    if (region.rift)
      return {
        paths,
        summit: platforms.filter((p) => p.summit),
        labels: riftSites.map((site) => site.slice(6)),
      }
    return { paths: routes, summit: traverse, labels: highlandLabels }
  }
  function labelFor(index) {
    return atlasDetails().labels[index]
  }

  function climateFor(level) {
    if (!level) return region.climate
    return hasLagoon(level) ? 'isles' : level === 2 ? 'rift' : 'highland'
  }

  function terrainDetails() {
    return {
      isles: region.wide,
      rift: region.rift,
      blank: !!region.file,
      name: region.file?.name,
      climate: region.climate,
      height,
      wet,
      waterAt,
      lavaAt: (x, z) => region.lavaAt?.(x, z) !== undefined || (region.isles && atLava(x, z)),
      platforms,
    }
  }

  function refreshAtlas(level) {
    if (level) {
      // Courses sit over their own ground. The route itself is drawn live.
      navigation.zones = []
      navigation.atlas = buildAtlas(chart, {
        ...terrainDetails(),
        level: true,
        climate: climateFor(level),
        platforms: [],
        detail: 1.5,
      })
      return
    }
    const list = placeList()
    if (!region.file) navigation.zones = worldZones(list, rings, height)
    const zones = new Map(navigation.zones.map((zone) => [zone.id, zone]))
    // Keep live references: pickups update the found count on each area.
    if (!region.file) list.forEach((area, i) => (area.zone = zones.get('area:' + i)))
    navigation.atlas = buildAtlas(chart, {
      ...terrainDetails(),
      areas: list,
      runs,
      portalPad: navigation.portalPad,
      mountainPath,
      ...atlasDetails(),
    })
  }

  // Studio repaints the same chart from edited ground, paths and areas.
  function drawAtlas(options) {
    navigation.atlas = buildAtlas(chart, {
      ...terrainDetails(),
      ...(options.level || options.blank
        ? { labels: [] }
        : { runs, mountainPath, ...atlasDetails() }),
      portalPad: options.blank ? undefined : navigation.portalPad,
      ...options,
    })
    return navigation.atlas
  }
  return navigation
}
