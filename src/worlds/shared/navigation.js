import { portals } from './portal.js'
import { hasLagoon } from '../solara-isles/wave-park.js'
import { isleSites, islandPaths, atLava } from '../solara-isles/isles.js'
import { riftSites, paths } from '../saffron-rift/rift.js'
import { buildAtlas, highlandLabels } from '../../ui/map.js'
import { worldZones } from './areas.js'
import { roads as routes } from '../highland-park/valley.js'

export function createNavigation({ terrain, platforms, collections, runs, race, rings }) {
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
    if (region.worldIndex) race.start = navigation.portalPad
  }

  // The places of the current world, followed by its unplaced connecting trail.
  function placeList() {
    return region.isles ? sliceAreas : region.rift ? coinAreas : [...areas, trails]
  }

  function atlasDetails() {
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
    if (!level) return region.isles ? 'isles' : region.rift ? 'rift' : 'highland'
    return hasLagoon(level) ? 'isles' : level === 2 ? 'rift' : 'highland'
  }

  function terrainDetails() {
    return {
      isles: region.isles,
      rift: region.rift,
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
    navigation.zones = worldZones(list, rings, height)
    const zones = new Map(navigation.zones.map((zone) => [zone.id, zone]))
    // Keep live references: pickups update the found count on each area.
    list.forEach((area, i) => (area.zone = zones.get('area:' + i)))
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
