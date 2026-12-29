import { Color, SRGBColorSpace } from 'three'
import { portals } from './portal.js'
import { hasLagoon } from '../solara-isles/wave-park.js'
import { isleSites, islandPaths } from '../solara-isles/isles.js'
import { lavaLevel } from './lava.js'
import { riftSites, paths } from '../saffron-rift/rift.js'
import { buildAtlas, highlandLabels, quickSamples } from '../../ui/atlas.js'
import { worldZones } from './areas.js'
import { worlds } from '../registry.js'
import { roads as routes } from '../highland-park/valley.js'

export function createNavigation({
  terrain,
  platforms,
  collections,
  runs,
  race,
  rings,
  fieldFloor,
  tint,
}) {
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
    drawAtlas,
    placeList,
    atlasDetails,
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

  function climateFor(level) {
    if (!level) return region.climate
    return hasLagoon(level) ? 'isles' : level === 2 ? 'rift' : 'highland'
  }

  // A world file can be made of anything, so its chart takes the colours of its ground.
  const tone = new Color(),
    seen = {}
  function groundColour(x, z) {
    tint(x, z, tone).getRGB(seen, SRGBColorSpace)
    return [seen.r * 255, seen.g * 255, seen.b * 255]
  }
  // What the chart needs to know about the ground under it.
  function groundDetails() {
    const { file } = region,
      { name, token } = worlds[region.worldIndex]
    return {
      wide: region.wide,
      own: !file,
      below: file?.ground.below,
      colourAt: file && groundColour,
      name: file?.name ?? name,
      token: region.token ?? token,
      climate: region.climate,
      height,
      wet,
      lavaAt: (x, z) => lavaLevel(region, x, z) !== undefined,
      platforms,
    }
  }

  function refreshAtlas(level) {
    if (level) {
      // Courses are drawn live.
      navigation.zones = []
      navigation.atlas = null
      return
    }
    const list = placeList()
    if (!region.file) navigation.zones = worldZones(list, rings, height)
    const zones = new Map(navigation.zones.map((zone) => [zone.id, zone]))
    // Keep live references: pickups update the found count on each area.
    if (!region.file) list.forEach((area, i) => (area.zone = zones.get('area:' + i)))
    // Studio paints its own chart once the draft is in place.
    if (region.studio && (region.editing || !region.file)) return
    // A playtest makes do with the detail of Studio's own map, so it starts sooner.
    const samples = region.studio ? quickSamples : undefined
    drawAtlas({ areas: list, runs, mountainPath, samples, ...atlasDetails() })
  }

  // Studio paints the same chart from edited ground, paths and areas.
  function drawAtlas(options) {
    const details = { ...groundDetails(), portalPad: navigation.portalPad, ...options }
    return (navigation.atlas = buildAtlas(chart, details))
  }
  return navigation
}
