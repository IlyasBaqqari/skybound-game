import './core/save.js'
import { createLandscapePass } from './worlds/shared/landscape-pass.js'
import { createNavigation } from './worlds/shared/navigation.js'
import { createLayout } from './worlds/shared/layout.js'
import { createFountains } from './worlds/shared/fountain.js'
import { createSkyline } from './worlds/format/sky.js'
import { createWorldScene } from './worlds/shared/world-scene.js'
import { createView } from './core/view.js'
import { createRadar } from './ui/radar.js'
import { createSpecialMoves } from './player/special-moves.js'
import { createTerrain } from './worlds/shared/terrain.js'
import { createPlayer } from './player/state.js'
import { waterSpray } from './effects/spray.js'
import { createFeedback } from './effects/feedback.js'

import './worlds/shared/portal.js'
import '../styles/progression.css'
import { createTide } from './progression/tide.js'
import { islandEffects, islandFlights } from './worlds/solara-isles/isles.js'
import { riftFlights } from './worlds/saffron-rift/rift.js'
import { flightGear } from './cosmetics/flight-gear.js'
import { chargeEffect, flowAura } from './effects/charge.js'
import { createEquipment } from './player/equipment.js'
import { createFinds } from './progression/finds.js'
import { createSpares } from './progression/spares.js'
import { createKit } from './ui/gear.js'
import { Abilities } from './player/abilities.js'
import { FollowCamera, baseFov } from './core/camera.js'

import { createSession } from './progression/session.js'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/style.css'
import '../styles/tide.css'
import { createRenderer } from './core/renderer.js'
import { createLighting } from './core/lighting.js'
import { createGeometry } from './core/geometry.js'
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
const loading = await createLoading({ tip: !inStudio })

// Live state is shared by reference. Position stays on the runner.
const session = { mode: 0, paused: false }
const signals = createFeedback()
const { effects, feedback } = signals
const $ = (id) => document.getElementById(id)
const display = createRenderer()
const { scene, camera, renderer } = display

function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.fov = baseFov(camera.aspect)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
  renderer.setSize(innerWidth, innerHeight)
}
window.onresize = resize
resize()
const lighting = createLighting({ scene, renderer })

const geometry = createGeometry()
const { group } = geometry

const skyLayers = createSky({ geometry, scene, getFocus: () => runner.position })

const avatar = createAvatar({ geometry, scene })
const { runner, body, paint } = avatar

const world = group(scene),
  blocks = group(world),
  rings = [],
  platforms = []
const collections = createCollections()
const { trails } = collections

const wood = 0x99542c,
  plank = 0xd58944,
  stone = 0x9c9991,
  cream = 0xffedca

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

const terrain = createTerrain({ scene, session, region })
const { mountain, surface, water, park, fieldFloor, seaFloor } = terrain
const { height } = surface
const progress = createProgress(session)
const { race, route, airSchool, gateCount, checkpoints, update } = progress

const { waterMaterial } = water

const spray = waterSpray(scene)

const { paving, roads } = createPaving({ region, session, mountain, collections })

const { vegetation, grove } = createVegetation({
  geometry,
  scene,
  platforms,
  session,
  route,
  surface,
  water,
  region,
  mountain,
  airSchool,
  avatar,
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

const gear = flightGear(body, runner, paint)
const { suit, canopy, dome } = gear
const equipment = createEquipment(session)
const bolts = []

// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities = new Abilities(world)
const actor = createPlayer(avatar, abilities)
const { player, powerState, pos } = actor
const tide = createTide(
  scene,
  () => {
    session.paused = true
    resetInput()
  },
  () => abilities.capacity,
  () => spares.refresh(),
  (item, distance) => abilities.fade(item, distance),
)
const spares = createSpares({ region: terrain.region, session, abilities, tide })
const chargeFX = chargeEffect(runner)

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
})
const input = createControls({ powerState, player, pos, abilities, $, session })
const { cancelHold, resetInput, resume, keys, controls, showAutoRun, forwardPress } = input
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
  kit: createKit({ equipment, abilities, tide, actor, session, suit }),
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
  powerState,
  resetInput,
  effects,
  feedback,
  pos,
  transition,
  spray,
  chase,
  park,
  abilities,
  chargeFX,
  session,
  controls,
  trials,
  tide,
  route,
  portal,
})

const { changeMode, menu, openOutfits, openChart } = createMenu({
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
  showAutoRun,
  closet,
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
  session,
  player,
  pos,
  holdPower: () => holdPower(),
  hoverStep: (value) => hoverStep(value),
  avatar,
  seaFloor,
  water,
  park,
  collectRings,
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
  race,
  startSurf,
  chargeFX,
  endSurf,
  plotDash,
  dashTilt,
})
const { holdPower, hoverStep } = charging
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

const { splash, swim } = createSwimming({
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
  powerState,
  endSurf,
  player,
  canopy,
  suit,
  dome,
  ready: gear.ready,
  spread: gear.spread,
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
  race,
  trials,
  player,
  pos,
  terrain,
  transition,
  recovery,
  nearDeck,
  feedback,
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
  feedback,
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
  fieldFloor,
  region,
  transition,
  recovery,
  trials,
  suit,
  gates,
  checkPracticeGates,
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

const { field } = landscapeSource
bindInput({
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
  drawAura: flowAura(runner),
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
  collision,
  flightGearControls,
  effects,
  bolts,
  radarDisplay,
  equipment,
})
const view = createView({
  actor,
  terrain,
  progress,
  display,
  collision,
  lighting,
  portal,
  tour,
  speedEffects,
  chase,
  dashTilt,
  $,
})
const { animate, render } = createRender({
  actor,
  region,
  progress,
  display,
  rings,
  view,
  portal,
  tour,
  tide,
  drawEruption,
  $,
  hud,
  dashTrail,
  effects,
  transition,
  drawSuit: flightGearControls.drawSuit,
})
const skyline = createSkyline({ scene, lighting, skyLayers, lowClouds, water: waterMaterial })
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
  tide,
  progress,
})
const landscape = createLandscapePass({
  field,
  roads,
  vegetation,
  collision,
  terrain,
  platforms,
  lightning,
  tide,
})
const fileWorlds = createFileWorlds({
  display,
  lighting,
  terrain,
  landscapeSource,
  geometry,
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
})
const { build } = createWorldBuilder({
  closet,
  practiceRuns,
  abilities,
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
        grove,
        platforms,
        abilities,
        bolts,
        tide,
        region,
        collision,
        navigation,
      }),
  finds,
  spares,
  fileWorlds,
})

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
      spares,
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
  acc = 0
function frame(now) {
  if (loading.holding(now)) {
    previous = now
    requestAnimationFrame(frame)
    return
  }
  waterMaterial.uniforms.time.value = now * 0.001
  const dt = Math.min(0.1, (now - previous) / 1000)
  previous = now
  if (studio?.frame(now, dt)) {
    loading.wipe(dt)
    requestAnimationFrame(frame)
    return
  }
  // Paint one fully covered frame before constructing the new scene.
  if (transition.pendingLevel !== null) {
    if (!advanceTransition(dt)) {
      loading.wipe(dt)
      requestAnimationFrame(frame)
      return
    }
    acc = 0
  } else if (tour.active) {
    advanceTour(dt)
  } else if (!session.paused) {
    acc += dt * mechanics.time.scale
    while (acc >= 1 / 120 && !session.paused) {
      step(1 / 120)
      acc -= 1 / 120
    }
    animate(now)
    finds.draw(now * 0.001)
  }

  render(now, dt)
  loading.wipe(dt)
  requestAnimationFrame(frame)
}

if (inStudio) {
  import('./studio/index.js').then(async ({ createStudio }) => {
    studio = await createStudio({
      clouds: [lowClouds, skyLayers.clouds, skyLayers.tradeClouds, skyline.clouds],
      skyline,
      balloons: skyLayers.balloons,
      display,
      lighting,
      terrain,
      landscapeSource,
      navigation,
      build,
      actor,
      recovery,
      feedback,
      platforms,
      collision,
      blocks,
      rings,
      collections,
      tide,
      bolts,
      grove,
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
      waterMaterial,
      devTools,
      finds,
      spares,
      equipment,
      worldScene,
      geometry,
      trials,
      course: levelCourse,
    })
    loading.built()
    requestAnimationFrame(frame)
  })
} else {
  startGame()
  loading.built()
  requestAnimationFrame(frame)
}

if (import.meta.env.DEV && import.meta.env.MODE === 'devtools') devTools()
