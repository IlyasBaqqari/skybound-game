import './core/save.js'
import { createLandscapePass } from './worlds/shared/landscape-pass.js'
import { createNavigation } from './worlds/shared/navigation.js'
import { createLayout } from './worlds/shared/layout.js'
import { createFountains } from './worlds/shared/fountain.js'
import { createSkyline } from './worlds/format/skyline.js'
import { createStands } from './worlds/shared/stands.js'
import { createWorldScene } from './worlds/shared/world-scene.js'
import { createView } from './core/view.js'
import { createFirstPerson } from './core/first-person.js'
import { createLensWater } from './effects/lens-water.js'
import { createLensLava } from './effects/lens-lava.js'
import { createLensPortal } from './effects/lens-portal.js'
import { createVisor } from './effects/visor.js'
import { createRadar } from './ui/radar.js'
import { createSpecialMoves } from './player/special-moves.js'
import { createTerrain } from './worlds/shared/terrain.js'
import { createPlayer } from './player/state.js'
import { waterSpray } from './effects/spray.js'
import { createTakeoff } from './effects/takeoff.js'
import { createCollect } from './effects/pickup-burst.js'
import { createPowerGlow } from './effects/power-glow.js'
import { createDamp } from './effects/damp.js'
import { cutAhead } from './cosmetics/cutting.js'
import { createFeedback } from './effects/feedback.js'

import './worlds/shared/portal.js'
import { createTide } from './progression/tide.js'
import { islandEffects, islandFlights } from './worlds/solara-isles/isles.js'
import { riftFlights } from './worlds/saffron-rift/rift.js'
import { flightGear } from './cosmetics/flight-gear.js'
import { createBlast } from './effects/blast.js'
import { createBoom } from './effects/boom.js'
import { chargeEffect, flowAura } from './effects/charge.js'
import { loadEffects } from './effects/sound.js'
import { createAmbience } from './effects/ambience.js'
import { createMusic } from './effects/music.js'
import { createMovementSounds } from './effects/movement-sounds.js'
import { createUiSounds } from './ui/ui-sounds.js'
import { createVolumeSliders } from './ui/volume-sliders.js'
import { createEquipment } from './player/equipment.js'
import { createFinds } from './progression/finds.js'
import { createKit } from './ui/gear.js'
import { Abilities } from './player/abilities.js'
import { FollowCamera, baseFov } from './core/camera.js'

import { createSession } from './progression/session.js'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/theme.css'
import '../styles/menu.css'
import '../styles/hud.css'
import '../styles/progression.css'
import '../styles/tide.css'
import { createRenderer } from './core/renderer.js'
import { createPace } from './core/pace.js'
import { createResolution } from './core/resolution.js'
import { createLighting } from './core/lighting.js'
import { createGeometry } from './core/geometry.js'
import { paintWorld } from './core/art.js'
import { createGrass } from './worlds/shared/grass.js'
import { createSky } from './worlds/shared/sky.js'
import { createAvatar } from './cosmetics/avatar.js'
import { createCollections } from './worlds/shared/collections.js'

import { createPaving } from './worlds/shared/paving.js'
import { createVegetation } from './worlds/shared/vegetation.js'
import { createPlatforms } from './worlds/shared/platforms.js'
import { createCollision } from './player/collision.js'
import { createBolts } from './progression/bolts.js'
import { createProgress } from './levels/progress.js'
import { createMarkers } from './levels/markers.js'
import { createPractice } from './worlds/shared/practice.js'
import { createControls } from './core/controls.js'
import { createRecovery } from './player/recovery.js'
import { createMenu } from './ui/menu.js'
import { createPickups } from './progression/collectibles.js'
import { createGates } from './levels/gates.js'
import { createDash } from './player/dash.js'
import { createSurf } from './player/surf.js'
import { createCharging } from './player/charging.js'
import { createLanding } from './player/landing.js'
import { createSliding } from './player/sliding.js'
import { createSwimming } from './player/swimming.js'
import { createFlight } from './player/flight.js'
import { createEdges } from './player/edges.js'
import { createLocomotion } from './player/locomotion.js'
import { createSimulation } from './core/simulation.js'
import { createRoads } from './worlds/highland-park/roads.js'
import { createSettlements } from './worlds/highland-park/settlements.js'
import { createMountain } from './worlds/highland-park/mountain.js'
import { createLandmarks } from './worlds/highland-park/landmarks.js'
import { createSkyRaces } from './levels/sky-races.js'
import { createRelays } from './levels/relays.js'
import { createFlightSchool } from './levels/flight-school.js'
import { createCourses } from './levels/layout.js'
import { createLandscape } from './worlds/shared/landscape.js'
import { bindInput } from './core/input.js'
import { mechanics } from './core/mechanics.js'
import { createAim } from './effects/aim.js'
import { createSpeedEffects } from './effects/speed.js'
import { createInstruments } from './ui/instruments.js'
import { createRender } from './core/render.js'
import { createWorldEdits } from './worlds/shared/edits.js'
import { createCourse } from './worlds/format/course.js'
import { createFileWorlds } from './worlds/format/world.js'
import { createWorldBuilder } from './worlds/shared/build.js'
import { createLoading } from './ui/loading.js'

const inStudio = import.meta.env.DEV && import.meta.env.MODE === 'studio'
const loading = await createLoading()

// Live state is shared by reference. Position stays on the runner.
const session = { mode: 0, paused: false }
const signals = createFeedback()
const { effects, feedback, notice } = signals
const $ = (id) => document.getElementById(id)
const display = createRenderer()
const { scene, camera, renderer } = display
const resolution = createResolution(renderer)
const pace = createPace()

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.fov = baseFov(camera.aspect)
  camera.updateProjectionMatrix()
  resolution.apply()
  pace.reset()
  renderer.setSize(innerWidth, innerHeight)
}
window.onresize = resize
resize()
paintWorld()
const lighting = createLighting({ scene, renderer })

const geometry = createGeometry()
const { group } = geometry

const skyLayers = createSky({ geometry, scene, getFocus: () => runner.position })

const avatar = createAvatar({ geometry, scene })
const { runner, chest, paint } = avatar

const world = group(scene),
  blocks = group(world),
  rings = [],
  platforms = []
const collections = createCollections()
const { trails } = collections

const wood = 0x7d5539,
  plank = 0xc29a68,
  stone = 0xa09a90,
  cream = 0xf7e7c8

const region = {
  area: trails,
  rift: false,
  isles: false,
  selectedWorld: 0,
  worldIndex: 0,
  limit: 320,
  // Settings of the world file being played, if it is one. See worlds/format.
  file: null,
  climate: 'highland',
  token: 'ring',
  wide: false,
  islandRoutes: [],
}

const drawEruption = islandEffects(scene)
const drawBlast = createBlast(scene, (x, z) => terrain.surface.height(x, z))

const terrain = createTerrain({ scene, session, region })
const { mountain, surface, water, park, fieldFloor, seaFloor } = terrain
const { height } = surface
const progress = createProgress(session)
const { race, route, airSchool, gateCount, checkpoints, gateAfter, update } = progress

const { waterMaterial } = water

const spray = waterSpray(scene)
const takeoff = createTakeoff({ scene, spray, surface, fieldFloor })

const { paving, roads } = createPaving({ region, session, mountain, collections })

const stands = createStands({ geometry, scene, runner })
const { vegetation } = createVegetation({
  geometry,
  stands,
  platforms,
  session,
  route,
  surface,
  water,
  region,
  mountain,
  airSchool,
})

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir = riftFlights(scene),
  isleAir = islandFlights(scene)
const trials = {
  descent: riftAir,
  attempt: null,
  practiceGate: null,
  forWorld: (isles) => (isles ? isleAir : riftAir),
}

const lowClouds = group(scene)

const transition = { wipe: 0, returning: false, pendingLevel: null, pendingGuide: false }

const gear = flightGear(chest, runner, paint, avatar.limbs)
const { suit, canopy, dome } = gear
const equipment = createEquipment()
const bolts = []

// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities = new Abilities(world)
const actor = createPlayer(avatar, abilities)
const { player, powerState, pos } = actor
const collect = createCollect(scene, pos)
const tide = createTide(
  scene,
  () => {
    session.paused = true
    resetInput()
  },
  () => abilities.capacity,
  () => abilities.settle(),
  (kind) => abilities.turnsAway(kind),
  (item) => abilities.waits(item),
  avatar.light,
  avatar.speedAura,
  (at, tint) => collect.take(at, tint, 'piece'),
  { camera, inside: () => firstPerson.on },
)
const powerGlow = createPowerGlow(avatar.body, () => firstPerson.on)
abilities.onTake = powerGlow.take
const chargeFX = chargeEffect(runner, avatar.body, avatar.light, createBoom(scene))

const decks = createPlatforms({
  region,
  collections,
  session,
  world,
  rings,
  platforms,
  geometry,
  blocks,
  wood,
  plank,
  stone,
  cream,
})

const collision = createCollision({
  region,
  platforms,
  pos,
  water,
  surface,
  player,
  powerState,
  effects,
  seaFloor,
  fieldFloor,
})
const { localPlatforms, inside } = collision
const { lightning } = createBolts({ world, bolts })

// Callback dependencies are resolved on use, after construction.
const markers = createMarkers({ geometry, blocks })

const practiceRuns = createPractice({
  region,
  markers,
  geometry,
  blocks,
  powerState,
  trials,
  nearDeck: (value) => nearDeck(value),
  withinDeck: (value) => withinDeck(value),
  pos,
  course: () => levelCourse,
})
const { runs, practiceRecords, practice, checkPracticeGates, practiceLanding } = practiceRuns
const navigation = createNavigation({
  terrain,
  platforms,
  collections,
  runs,
  race,
  rings,
  fieldFloor,
  tint: (...at) => landscapeSource.tint(...at),
})
const input = createControls({ powerState, player, pos, abilities, $, session })
const { cancelHold, resetInput, resume, keys, controls, forwardPress } = input
const kit = createKit({ equipment, abilities, tide, actor, suit })
const {
  portal,
  closet,
  journey,
  tour,
  beginGuide,
  startTour,
  enterPlayground,
  advanceTransition,
  advanceTour,
  startGame,
} = createSession({
  scene,
  region,
  build: (value) => build(value),
  pos,
  navigation,
  player,
  avatar,
  collections,
  gear,
  race,
  menu: (value) => menu(value),
  resume,
  practiceRecords,
  $,
  tide,
  changeMode: (value) => changeMode(value),
  session,
  resetInput,
  controls,
  transition,
  camera,
  equipment,
  badges: abilities.badges,
  kit,
})
const finds = createFinds({
  scene,
  equipment,
  region,
  session,
  mountainPath: mountain.mountainPath,
  platforms,
  onFind: (id) => {
    session.paused = true
    resetInput()
    closet.unveil(id, resume)
  },
})

// Simulation and recovery share the same platform and floor objects.
const chase = new FollowCamera(camera, {
  height,
  solid: () => terrain.surface.grid.volumeSolid,
  localPlatforms,
  inside,
  water,
})
const recovery = createRecovery({
  player,
  suit,
  canopy,
  dome,
  ready: gear.ready,
  spread: gear.spread,
  avatar,
  region,
  mountain,
  race,
  gateAfter,
  powerState,
  resetInput,
  effects,
  feedback,
  notice,
  pos,
  transition,
  spray,
  takeoff,
  collect,
  chase,
  park,
  abilities,
  chargeFX,
  collision,
  surface,
  water,
  session,
  controls,
  trials,
  tide,
  route,
  portal,
})

const { changeMode, menu, openOutfits, swapGear, openChart } = createMenu({
  tour,
  journey,
  session,
  transition,
  resume,
  $,
  controls,
  race,
  effects,
  resetInput,
  closet,
  kit,
  notice,
  tide,
  abilities,
  rings,
  enterPlayground,
  recovery,
  player,
  portal,
  region,
})
const pickupSystem = createPickups({
  effects,
  powerState,
  runIncline: () => runIncline(),
  session,
  race,
  park,
  recovery,
  endSurf: () => endSurf(),
  tide,
  pos,
  player,
  seaFloor,
  collectRun: (value) => collectRun(value),
  bolts,
  abilities,
  update,
  rings,
  region,
  portal,
  controls,
  closet,
  finds,
  collect,
})
const { takeRing, collectRings } = pickupSystem
const gates = createGates({
  race,
  route,
  pos,
  session,
  player,
  collision,
  powerState,
  update,
  checkpoints,
  collectRings,
  effects,
  $,
  journey,
  closet,
  gateCount,
  recovery,
  suit,
  takeRing,
  transition,
  notice,
  gateAfter,
})
const { withinDeck, nearDeck } = gates
const { dashPath, plotDash, dashStep, dashTilt } = createDash({
  pos,
  player,
  abilities,
  collision,
  surface,
  water,
  powerState,
  avatar,
  collectRings,
})
const surf = createSurf({
  abilities,
  tide,
  closet,
  powerState,
  chargeFX,
  feedback,
  player,
  pos,
  avatar,
  seaFloor,
  water,
  park,
  collectRings,
  collision,
})
const { startSurf, collectRun, endSurf, runIncline } = surf
const charging = createCharging({
  park,
  powerState,
  pos,
  player,
  avatar,
  abilities,
  collision,
  collectRings,
  session,
  transition,
  portal,
  cancelHold,
  feedback,
  notice,
  race,
  startSurf,
  chargeFX,
  endSurf,
  plotDash,
  dashTilt,
})
const landing = createLanding({
  pos,
  powerState,
  collectRings,
  player,
  session,
  seaFloor,
  abilities,
  avatar,
  effects,
  race,
  airSchool,
  recovery,
  endSurf,
  fieldFloor,
  region,
  practiceLanding,
  gates,
})

const sliding = createSliding({ actor, progress, terrain, collision, feedback, surf })
const { splash, swim } = createSwimming({
  sliding,
  spray,
  pos,
  water,
  powerState,
  abilities,
  recovery,
  player,
  effects,
  avatar,
  collision,
  surface,
  fieldFloor,
  landing,
  park,
})
const flightGearControls = createFlight({
  pos,
  platforms,
  collision,
  feedback,
  notice,
  powerState,
  endSurf,
  player,
  canopy,
  suit,
  dome,
  ready: gear.ready,
  spread: gear.spread,
  gear,
  equipment,
  abilities,
  session,
  portal,
  transition,
  recovery,
  gates,
  airSchool,
  fieldFloor,
  surface,
  avatar,
  water,
  splash,
  region,
  landing,
})

// Levels built from a file run their own course.
const levelCourse = createCourse({
  region,
  platforms,
  race,
  trials,
  player,
  pos,
  terrain,
  transition,
  recovery,
  gates,
  feedback,
  notice,
})
const { turn, boundaries } = createEdges({
  player,
  avatar,
  race,
  session,
  gates,
  pos,
  fieldFloor,
  transition,
  route,
  recovery,
  beginGuide,
  powerState,
  region,
  notice,
  abilities,
})
const { stepSpecial } = createSpecialMoves({
  actor,
  progress,
  recovery,
  charging,
  dashStep,
  flightGearControls,
  swim,
  collectRings,
  surf,
})
const { movePlayer } = createLocomotion({
  actor,
  input,
  progress,
  signals,
  recovery,
  terrain,
  practiceRuns,
  pickupSystem,
  stepSpecial,
  surf,
  sliding,
  landing,
  turn,
  collision,
  gates,
  splash,
})
const { step } = createSimulation({
  portal,
  pos,
  closet,
  powerState,
  charging,
  boundaries,
  race,
  effects,
  menu,
  session,
  player,
  navigation,
  controls,
  keys,
  resetInput,
  movePlayer,
  water,
  spray,
  takeoff,
  collect,
  damp: createDamp({ scene, spray, avatar, pos, player, fieldFloor, surface, water }),
  fieldFloor,
  region,
  transition,
  recovery,
  trials,
  suit,
  gates,
  checkPracticeGates,
  groundTint: (x, z, out) => tint(x, z, out),
  poses: avatar.poses,
})

// Layouts supply geometry. Gate and practice checks run in the simulation.
const { roadBridge, smallSpans, speedways } = createRoads({
  platforms,
  geometry,
  blocks,
  cream,
  wood,
  plank,
  region,
  collections,
  surface,
  decks,
  practice,
})
const { castle, waterfront, village } = createSettlements({
  decks,
  geometry,
  blocks,
  practice,
  platforms,
  region,
  collections,
  wood,
  plank,
  cream,
  surface,
})
const { canyon, summit } = createMountain({
  decks,
  surface,
  roadBridge,
  mountain,
  fieldFloor,
  geometry,
  blocks,
  wood,
  lowClouds,
})
const { playground } = createLandmarks({
  waterfront,
  speedways,
  smallSpans,
  region,
  collections,
  decks,
  geometry,
  blocks,
  platforms,
  practice,
  surface,
  wood,
  castle,
  canyon,
  cream,
  village,
  summit,
})
const { slalom, skyRace, canyonBed } = createSkyRaces({
  session,
  markers,
  decks,
  rings,
  race,
  route,
  geometry,
  blocks,
})
const { superCourse, airRelay } = createRelays({
  race,
  decks,
  route,
  geometry,
  blocks,
  abilities,
  markers,
})
const { flightSchool, cloudCircuit } = createFlightSchool({
  race,
  decks,
  geometry,
  blocks,
  markers,
  rings,
  route,
})
const { course } = createCourses({
  decks,
  geometry,
  blocks,
  race,
  platforms,
  markers,
  route,
  flightSchool,
  slalom,
  abilities,
  cloudCircuit,
  airRelay,
  superCourse,
  skyRace,
})
const landscapeSource = createLandscape({
  session,
  platforms,
  airSchool,
  scene,
  surface,
  region,
  geometry,
  collections,
  mountain,
  canyonBed,
  water,
  paving,
  fileWorlds: () => fileWorlds,
})
const { field, tint } = landscapeSource
const grass = createGrass({
  scene,
  surface,
  water,
  region,
  session,
  platforms,
  paving,
  tint,
})

bindInput({
  loading,
  $,
  charging,
  flightGearControls,
  session,
  race,
  transition,
  portal,
  menu,
  resetInput,
  tour,
  closet,
  openOutfits,
  swapGear,
  resume,
  forwardPress,
  keys,
  openChart,
  recovery,
  controls,
  renderer,
  player,
  powerState,
  cancelHold,
})
const aim = createAim({
  geometry,
  scene,
  avatar,
  powerState,
  abilities,
  race,
  $,
  plotDash,
  player,
  dashPath,
  session,
  route,
})
const { dashTrail, showDashAim } = aim
const { speedEffects } = createSpeedEffects({
  chargeFX,
  drawAura: flowAura(runner, avatar.light),
  powerGlow,
  abilities,
  chase,
  powerState,
  portal,
  effects,
  dashTilt,
})
const radarDisplay = createRadar({
  actor,
  terrain,
  progress,
  rings,
  collections,
  trials,
  navigation,
  portal,
  $,
})
const { hud } = createInstruments({
  actor,
  terrain,
  progress,
  collections,
  runIncline,
  gates,
  trials,
  showDashAim,
  camera,
  chase,
  collision,
  flightGearControls,
  effects,
  bolts,
  radarDisplay,
  equipment,
})
const firstPerson = createFirstPerson({ controls, chase, camera, actor, water })
const visor = createVisor({
  scene,
  camera,
  player,
  powerState,
  abilities,
  incline: runIncline,
})
const lensWater = createLensWater({ scene, camera, player, powerState, terrain })
const lensLava = createLensLava({ scene, camera, player })
const lensPortal = createLensPortal({ scene, camera })
const view = createView({
  actor,
  terrain,
  progress,
  display,
  lighting,
  portal,
  tour,
  speedEffects,
  chase,
  dashTilt,
  firstPerson,
  visor,
  lensWater,
  lensLava,
  lensPortal,
  $,
})
const movementSounds = createMovementSounds({
  player,
  pos,
  powerState,
  abilities,
  transition,
  fieldFloor,
  seaFloor,
  groundTint: (x, z, out) => tint(x, z, out),
  water,
})
const climate = () => (region.file ? region.climate : navigation.climateFor(session.mode))
const ambience = createAmbience({ player, pos, region, climate, water })
const music = createMusic({ session, region, climate })
createUiSounds()
createVolumeSliders($)
const { animate, render } = createRender({
  actor,
  region,
  water,
  progress,
  display,
  rings,
  view,
  portal,
  tour,
  tide,
  drawBlast,
  drawEruption,
  $,
  hud,
  dashTrail,
  effects,
  transition,
  drawSuit: flightGearControls.drawSuit,
  runIncline,
  sortPlants: stands.sort,
  trimAreas: geometry.trimAreas,
  blocks,
  skyLayers,
  grass,
  resolution,
  firstPerson,
})
const skyline = createSkyline({ scene, skyLayers })
const worldScene = createWorldScene({
  skyline,
  display,
  lighting,
  skyLayers,
  drawEruption,
  region,
  geometry,
  world,
  blocks,
  rings,
  platforms,
  bolts,
  avatar,
  session,
  showFountains: createFountains({ scene, waterMaterial }),
  water,
})
const layout = createLayout({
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
  progress,
})
const landscape = createLandscapePass({
  field,
  roads,
  vegetation,
  grass,
  collision,
  terrain,
  platforms,
  lightning,
  tide,
})
const fileWorlds = createFileWorlds({
  display,
  terrain,
  landscapeSource,
  geometry,
  stands,
  blocks,
  world,
  rings,
  platforms,
  collections,
  abilities,
  lightning,
  tide,
  practiceRuns,
  course: () => levelCourse,
  paving,
  actor,
  navigation,
  decks,
})
const { build: buildWorld } = createWorldBuilder({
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
  // Studio starts from the original worlds, and keeps these edits in its drafts.
  edits: inStudio
    ? null
    : createWorldEdits({
        blocks,
        stands,
        platforms,
        abilities,
        bolts,
        tide,
        finds,
        region,
        collision,
        navigation,
        session,
        race,
        route,
        rings,
        collectible: decks.collectible,
        fileWorlds: () => fileWorlds,
      }),
  finds,
  fileWorlds,
})

// Compile every shader while the screen is covered, including those of effects
// that are still hidden, and start up the sound. Otherwise each one stalls the run it
// first appears in.
function build(value) {
  buildWorld(value)
  pace.reset()
  loadEffects()
  if (session.studio) return
  music.prepare()
  renderer.compileAsync(scene, camera).then(() => {
    for (const program of renderer.info.programs) program.getUniforms()
  })
}

// Developer tools, only under `npm run dev:tools` and in Studio's playtests.
// Builds drop this function and everything it imports.
async function devTools(options) {
  if (!import.meta.env.DEV) return
  const { mountDevTools } = await import('./dev/tools.js')
  return mountDevTools(
    {
      $,
      scene,
      camera,
      renderer,
      chase,
      firstPerson,
      controls,
      tour,
      portal,
      transition,
      session,
      region,
      player,
      pos,
      powerState,
      race,
      route,
      rings,
      bolts,
      platforms,
      collections,
      abilities,
      equipment,
      finds,
      tide,
      avatar,
      gear,
      closet,
      journey,
      surface,
      water,
      collision,
      recovery,
      build,
      update,
      menu,
      resume,
      hud,
      beginGuide,
      startTour,
    },
    options,
  )
}

let studio
let previous = performance.now(),
  acc = 0,
  warmed = false,
  settle = 0,
  still = ''
// Something covers the game and nothing behind it is moving.
const behindScreen = () =>
  !portal.busy &&
  !tour.active &&
  !transition.wipe &&
  (closet.active ||
    (session.paused && (!$('overlay').hidden || !!document.querySelector('dialog[open]'))))
// Developer tools can change the world from behind their own window.
for (const type of ['input', 'click', 'keyup'])
  addEventListener(type, () => closet.active || (settle = Math.max(settle, 12)), true)

function frame(now) {
  requestAnimationFrame(frame)
  if (loading.holding()) {
    previous = now
    return
  }
  if (pace.skip(now)) return
  waterMaterial.uniforms.time.value = now * 0.001
  // The first frame can be stamped slightly before the clock started.
  const dt = Math.min(0.1, Math.max(0, now - previous) / 1000)
  previous = now
  if (studio?.frame(now, dt)) {
    loading.wipe(dt)
    return
  }
  // Studio plays its own, so a file being tried out can stand in for the world's.
  if (!session.studio) music.step()
  // Paint one fully covered frame before constructing the new scene.
  if (transition.pendingLevel !== null) {
    if (!advanceTransition(dt)) {
      loading.wipe(dt)
      return
    }
    acc = 0
  } else if (tour.active) {
    advanceTour(dt)
  } else if (!session.paused) {
    acc += dt * mechanics.time.scale
    // Frame times wobble a little, more so where the clock is rounded. Take the same number
    // of steps every frame unless time has really slipped, or everything shudders.
    const due = acc * 120,
      usual = Math.round(dt * mechanics.time.scale * 120)
    let steps = Math.abs(due - usual - 0.5) < 1 ? usual : Math.max(0, Math.floor(due))
    acc -= steps / 120
    while (steps-- > 0 && !session.paused) step(1 / 120)
    animate(now)
    movementSounds()
    ambience(dt)
    finds.draw(now * 0.001, pos)
  }

  // The world stands still behind a menu, so there's no need to keep drawing it. The last
  // picture stays up until something is pressed or the window changes size.
  const { width, height } = renderer.domElement,
    picture = behindScreen() ? width + 'x' + height : ''
  if (!picture || picture !== still) settle = closet.active ? 1 : 12
  if (settle > 0) render(now, dt)
  settle--
  still = picture
  loading.wipe(dt)
  // Get the wardrobe ready while the loading screen still covers everything, or its first
  // visit would stall.
  if (!warmed) closet.warm()
  warmed = true
}

function begin() {
  loading.built()
  cutAhead()
  requestAnimationFrame(frame)
}
if (inStudio) {
  session.studio = true
  import('./studio/index.js').then(async ({ createStudio }) => {
    studio = await createStudio({
      display,
      lighting,
      resolution,
      terrain,
      landscapeSource,
      skyLayers,
      worldScene,
      navigation,
      build,
      actor,
      recovery,
      notice,
      platforms,
      collision,
      geometry,
      blocks,
      stands,
      grass,
      rings,
      collections,
      tide,
      bolts,
      paving,
      roads,
      portal,
      route,
      drawEruption,
      update,
      session,
      race,
      resetInput,
      resume,
      transition,
      abilities,
      devTools,
      finds,
      equipment,
      trials,
      course: levelCourse,
    })
    begin()
  })
} else {
  startGame()
  begin()
}

if (import.meta.env.DEV && import.meta.env.MODE === 'devtools') devTools()
