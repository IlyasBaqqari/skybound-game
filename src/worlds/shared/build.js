import { curves } from '../../core/curves.js'
import { placeSpares } from '../../progression/spares.js'
import { worlds } from '../registry.js'
import players from '../../levels/players.json'
import { toast } from '../../ui/hud.js'

export function createWorldBuilder({
  closet,
  practiceRuns,
  abilities,
  equipment,
  transition,
  terrain,
  worldScene,
  progress,
  $,
  collections,
  layout,
  landscape,
  navigation,
  portal,
  recovery,
  resume,
  edits,
  finds,
  fileWorlds,
}) {
  const { region, surface } = terrain
  const { race, session, route, checkpoints, update } = progress
  const { runs, trials } = practiceRuns
  const { rings } = worldScene
  const { areas, trails, sliceAreas, coinAreas } = collections
  const { spawn } = recovery
  const { grid, wideGrid, localX, localZ } = surface

  function selectWorld(level) {
    region.worldIndex = level ? 0 : +region.selectedWorld
    region.rift = region.worldIndex === 1
    region.isles = region.worldIndex === 2
    region.limit = region.isles ? 480 : 320
    fileWorlds.select(region.worldIndex)
    edits?.select(level)
    grid.xGrid = region.wide ? wideGrid : localX
    grid.zGrid = region.wide ? wideGrid : localZ
    grid.stride = grid.xGrid.length
    region.islandRoutes = []
    trials.descent = trials.forWorld(region.isles)
    worldScene.setClimate()
    document.body.classList.toggle('rift', region.token === 'coin')
    document.body.classList.toggle('isles', region.token === 'slice')
    document.title = 'Skybound — ' + worlds[region.worldIndex].name
    toast('')
    session.mode = level
    document.body.classList.toggle('free', !level)
  }

  function resetRoutes(level) {
    if (!level && !region.worldIndex) for (const a of [...areas, trails]) a.found = a.total = 0
    if (region.rift || region.isles)
      for (const a of region.isles ? sliceAreas : coinAreas) a.found = 0
    runs.length = 0
    trials.attempt = null
    race.added = []
    race.bounds = []
    race.nextGate = 4
    race.summitStage = 0
    race.summitSave = null
    route.length = 0
    layout.resetSeed()
  }

  function build(level) {
    closet.hideNotice()
    curves.length = 0
    trials.descent.reset()
    abilities.reset()
    transition.wipe = 0
    transition.returning = false
    selectWorld(level)
    const player = level ? players[level] : (region.level?.player ?? null)
    abilities.setPlayer(player)
    equipment.lend(player?.gear ?? null, level || worlds[region.worldIndex].id)
    edits?.begin(level)
    worldScene.clearObjects()
    resetRoutes(level)
    // Playground routes sample the terrain. Level geometry defines it.
    if (!level) landscape.field()
    if (region.file) {
      fileWorlds.shape()
      layout.clear()
      fileWorlds.build()
      race.start = region.start ?? race.start
    } else {
      layout.buildRoutes(level)
      layout.buildWaterRoutes(level)
    }
    if (region.file) {
      fileWorlds.paint()
    } else if (level) {
      layout.markCourse()
      landscape.field()
    } else navigation.placePortal()
    $('map').classList.remove('large')
    $('map').setAttribute('aria-expanded', 'false')
    if (region.file) landscape.settle()
    else landscape.populate(level)
    if (!level) placeSpares(abilities, region.worldIndex)
    navigation.refreshAtlas(level)
    worldScene.finishScene()
    finds.build()
    edits?.apply(level)
    if (level) document.querySelector('.segments').innerHTML = '<b></b>'.repeat(checkpoints() + 1)
    abilities.settle()
    $('score').disabled = !!session.mode
    $('score').title = session.mode
      ? 'Level rings'
      : 'View ' + worlds[region.worldIndex].name + ' rewards'
    document.querySelector('#score small').textContent = '/ ' + rings.length
    if (transition.toPortal && !level && navigation.portalPad)
      race.start = navigation.besidePortal()
    transition.toPortal = false
    race.checkpoint = race.start
    race.elapsed = race.passed = 0
    race.score = session.mode
      ? 0
      : region.file
        ? fileWorlds.restore()
        : closet.restore(rings, region.worldIndex)
    // Studio draws the portal of an open world file itself, wherever it has been moved to.
    portal.place(!session.mode && !region.editing, region.worldIndex, closet.counts)
    race.started = race.won = false
    update()
    finds.place()
    spawn()
    resume()
  }
  return { build }
}
