import { names } from '../../levels/campaign.js'
import { buildIsles } from '../solara-isles/isles.js'
import { buildRift } from '../saffron-rift/rift.js'

export function createLayout({
  geometry,
  blocks,
  platforms,
  decks,
  collections,
  terrain,
  practice,
  abilities,
  skyLayers,
  lowClouds,
  course,
  playground,
  markers,
  tide,
  progress,
}) {
  const { region, mountain, surface, park } = terrain
  const { height } = surface
  const { mountainPath } = mountain
  const { race, route, gateCount } = progress
  const { cloudBatch } = skyLayers
  const { sliceAreas, coinAreas, trails } = collections
  const { box, mesh, rock, group, rand, mint } = geometry
  const { platform, collectible } = decks
  const { gate, finishMark } = markers

  function buildPlayground() {
    playground()
    cloudBatch(lowClouds)
    // Blue pickups are instant springs until the Highland puzzle is solved.
    for (const [kind, x, y, z] of [
      ['jump', -259, 66, -244],
      ['jump', 208, 45, 161],
    ]) {
      const top = platforms.find((p) => p.x === x && p.z === z && p.kind === 'house')
      abilities.place(kind, x, top?.y ?? y, z)
    }
  }

  // World files bring their own routes.
  function clear() {
    lowClouds.visible = false
    mountainPath.length = 0
  }

  function buildRoutes(level) {
    region.area = trails
    lowClouds.visible = !level && !region.worldIndex
    // The water route runs under the first bridge. Its deck, built by trial(), is the only collider here.
    if (level === 26) race.start = { x: 0, y: 22, z: 0, w: 12, d: 12, kind: 'start' }
    else if (!region.worldIndex && ![16, 20, 21].includes(level))
      race.start = platform(0, 0, 0, 6, 6, 'start', false, level ? 0 : 14)
    if (region.isles) {
      mountainPath.length = 0
      region.islandRoutes = buildIsles({
        blocks,
        box,
        mesh,
        rock,
        group,
        height,
        platforms,
        practice,
        abilities,
        rand,
        slice: (i, x, y, z) => {
          region.area = sliceAreas[i]
          collectible(x, y, z)
        },
      })
    } else if (region.rift) {
      mountainPath.length = 0
      buildRift({
        blocks,
        box,
        mesh,
        group,
        height,
        platforms,
        practice,
        abilities,
        stations: mountainPath,
        rand,
        coin: (i, x, y, z) => {
          region.area = coinAreas[i]
          collectible(x, y, z)
        },
      })
    } else if (!level) {
      buildPlayground()
    } else {
      document.querySelector('#route div').lastChild.textContent = names[level - 1].toUpperCase()
      course(level)
    }
  }

  function buildWaterRoutes(level) {
    const launchDeck = park.build(level, region.isles, {
      blocks,
      group,
      box,
      mesh,
      platforms,
      route,
      platform,
      collectible,
      practice,
      gate,
      dashPickup: (x, y, z) => {
        abilities.place('dash', x, y, z)
        abilities.items.at(-1).after = 'surf'
      },
      runPickup: (x, y, z, refill) => abilities.placeRun(x, y, z, tide.runToken(), refill),
      token: (x, z, y = 5) => {
        region.area = sliceAreas[22]
        collectible(x, y, z)
      },
    })
    if (launchDeck) race.start = launchDeck
  }

  function markCourse() {
    finishMark(route.at(-1))
    // Trace the takeoff line on the same side as the wall's striped face.
    for (const p of route) {
      if (!p.rail && !p.railSide) continue
      const { nx, nz } = p.rail || { nx: 0, nz: p.railSide }
      const lane = group(blocks, p.x + nx * 2.34, p.y + 0.14, p.z + nz * 2.34)
      blocks.userData.attachPart?.(p, lane)
      lane.rotation.y = p.heading
      for (let t = 1.4; t > -p.w * 0.5 + 1; t -= 1.3) box(lane, mint, 0, 0, t, 0.27, 0.038, 0.83)
      for (const side of [-1, 1])
        box(lane, mint, side * 0.24, 0, 1 - p.w * 0.5, 0.86, 0.05, 0.28).rotation.y = -side * 0.74
    }
    document.querySelector('.segments').innerHTML = '<b></b>'.repeat(gateCount() / 2)
  }
  return { resetSeed: geometry.resetSeed, clear, buildRoutes, buildWaterRoutes, markCourse }
}
