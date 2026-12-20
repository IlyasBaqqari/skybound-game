import { waterPark } from '../solara-isles/wave-park.js'
import { waterline } from '../highland-park/valley.js'
import { createWater } from './water.js'
import { createGrid } from './grid.js'
import { createHighlandTerrain } from '../highland-park/terrain.js'

export function createTerrain({ scene, session, region }) {
  const mountain = createHighlandTerrain()

  const surface = createGrid({ region })

  const park = waterPark()
  const fieldFloor = { kind: 'field', y: 0 }
  const water = createWater({ scene, session, region, surface })
  const seaFloor = { kind: 'surf', y: waterline }

  return { region, mountain, surface, water, park, fieldFloor, seaFloor }
}
