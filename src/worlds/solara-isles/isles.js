import { createIslandKit } from './construction.js'
import { brasaClimbs, firebirdLaunch } from './brasa.js'
import { vilaSol } from './vila-sol.js'
import { createIslandRoutes } from './routes.js'
import {
  calaVerde,
  fortAndFalls,
  skyGarden,
  sailLoft,
  galePoint,
  wreckBay,
  sunTemple,
  eastReefs,
  marketAndKites,
  sideClimbs,
} from './coast.js'
import { seaLanes } from './sea-lanes.js'

export { isleSites, lavaY, brasaX, brasaZ, atLava, islandFloor, islandColor } from './terrain.js'
export { islandPaths, streets, paintIsles } from './paths.js'
export { sliceGeometry, plantIsles } from './models.js'
export { shadeBrasa, islandEffects } from './eruption.js'
export { islandFlights } from './flights.js'

// Keep the placement order stable for route indices, slice IDs and seeded scenery.
export function buildIsles(options) {
  const kit = createIslandKit(options)
  const routes = createIslandRoutes(kit)
  brasaClimbs(kit)
  firebirdLaunch(kit)
  vilaSol(kit)
  const grove = calaVerde(kit, routes)
  const ash = fortAndFalls(kit, routes)
  skyGarden(kit, routes)
  sailLoft(kit, routes)
  galePoint(kit, routes)
  const wreck = wreckBay(kit, routes)
  const shrine = sunTemple(kit, routes)
  eastReefs(kit, routes)
  const kite = marketAndKites(kit, routes)
  seaLanes(kit)
  for (const p of [grove[4], ash[10], wreck[7], kite[8]])
    options.abilities.place('jump', p.x, p.y, p.z)
  sideClimbs(kit, shrine)
  return kit.finish()
}
