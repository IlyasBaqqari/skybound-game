import { atLava } from '../worlds/solara-isles/isles.js'
import { drawMap } from './map.js'
import { riverX, lakeRadius } from '../worlds/highland-park/valley.js'

export function createRadar({
  actor,
  terrain,
  progress,
  rings,
  collections,
  trials,
  navigation,
  portal,
  $,
}) {
  const { player, pos, abilities } = actor
  const { region, mountain } = terrain
  const { race, session, route, gateCount } = progress
  const { sliceAreas, coinAreas, areas, trails } = collections
  const { highlandDetail } = mountain
  const radar = $('radar').getContext('2d')

  function islandArea() {
    for (const r of rings) if (r.position.distanceToSquared(pos) < 34) return r.area
    if (atLava(pos.x, pos.z)) return sliceAreas[4]
    if (pos.z > 430 && pos.x < 340 && pos.x > -114) return sliceAreas[22]
    return sliceAreas.find((a) => Math.hypot(pos.x - a.x, pos.z - a.z) < a.radius) || sliceAreas[21]
  }

  function riftArea() {
    for (const r of rings)
      if (Math.hypot(pos.x - r.position.x, pos.z - r.position.z) < 4) return r.area
    return (
      coinAreas.find((a) => Math.hypot(pos.x - a.x, pos.z - a.z) < a.radius) || coinAreas.at(-1)
    )
  }

  function localArea() {
    if (region.file) return navigation.areaAt(pos)
    if (region.isles) return islandArea()
    if (region.rift) return riftArea()
    if (lakeRadius(pos.x, pos.z) < 1.12) return areas[13]
    for (const r of rings)
      if (Math.abs(r.position.x - pos.x) < 2 && Math.abs(r.position.z - pos.z) < 2) return r.area
    return highlandArea()
  }

  function highlandArea() {
    if (pos.z < -99 && highlandDetail(pos.x, pos.z).distance < 6) return areas[3]
    if (Math.abs(pos.z - 120) < 14 && pos.x >= 4 && pos.x <= 117) return areas[10]
    if (Math.abs(pos.z - 135) < 65 && Math.abs(pos.x - riverX(pos.z)) < 25) return areas[5]
    if (Math.hypot(pos.x - 66, pos.z - 181) < 25) return areas[12]
    return areas.find((a) => Math.hypot(pos.x - a.x, pos.z - a.z) < a.radius) || trails
  }

  function updateRadar() {
    drawMap(
      radar,
      $('place'),
      { pos, yaw: player.yaw, flight: player.flight, large: $('map').classList.contains('large') },
      session.mode
        ? {
            mode: session.mode,
            atlas: navigation.atlas,
            start: race.start,
            route,
            nextGate: race.nextGate,
            total: gateCount(),
          }
        : {
            atlas: navigation.atlas,
            here: navigation.resolveArea?.(localArea(), pos) ?? localArea(),
            target: trials.descent.target,
            attempt: trials.attempt,
            summitStage: race.summitStage,
            items: abilities.items,
            rings: navigation.markers ?? rings,
            score: race.score,
            portalActive: portal.active,
          },
    )
  }
  return { updateRadar, radar }
}
