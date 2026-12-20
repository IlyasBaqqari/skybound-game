import { createRiftSite } from './construction.js'
import { amberGate, silkBazaar, palmReach } from './settlements.js'
import { sunspire } from './sunspire.js'
import { windDunes, splitCrown, jadeSteps } from './highlands.js'
import { starwatch } from './starwatch.js'
import { sandVault, copperMine, blueLocks, prismBeds, sailport, moonwell } from './waterways.js'
import { shortcuts, bridges, outskirts } from './routes.js'

export {
  riftSites,
  paths,
  byPath,
  ascent,
  west,
  east,
  south,
  north,
  basin,
  sandColor,
  paintPaths,
} from './terrain.js'
export { coinShape, riftPlant } from './models.js'
export { riftFlights } from './flights.js'

// Site numbers and placement order determine saved coin IDs.
export function buildRift(options) {
  const site = (id) => createRiftSite(options, id)
  amberGate(site(0))
  silkBazaar(site(1))
  palmReach(site(2))
  sunspire(site(3))
  windDunes(site(4))
  splitCrown(site(5))
  jadeSteps(site(6))
  starwatch(site(7))
  sandVault(site(8))
  copperMine(site(9))
  blueLocks(site(10))
  prismBeds(site(11))
  sailport(site(12))
  moonwell(site(13))
  shortcuts(site(14))
  bridges(site(14))
  outskirts(site(14))
}
