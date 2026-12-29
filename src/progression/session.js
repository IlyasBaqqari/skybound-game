import { drawWipe } from '../core/boundaries.js'
import { worldTour } from '../worlds/shared/tour.js'
import { introduction, newLesson, clearLessons, teach } from '../levels/lessons.js'
import { onboarding, names, best, clearTimes } from '../levels/campaign.js'
import { makePortal } from '../worlds/shared/portal.js'
import { clearProgress } from '../worlds/format/progress.js'
import { worlds } from '../worlds/registry.js'
import { showDesign } from '../cosmetics/outfits.js'
import { wardrobe } from '../ui/wardrobe.js'
import { baseFov } from '../core/camera.js'

export function createSession({
  scene,
  region,
  build,
  pos,
  navigation,
  player,
  avatar,
  collections,
  gear,
  race,
  menu,
  resume,
  practiceRecords,
  $,
  tide,
  changeMode,
  session,
  resetInput,
  controls,
  transition,
  camera,
  equipment,
  badges,
  kit,
}) {
  const { runner, wear, guide } = avatar
  const { areas, trails, coinAreas, sliceAreas } = collections

  const portal = makePortal(scene, (destination) => {
    region.selectedWorld = destination
    build(0)
    // Always arrive at the other portal, including the return to Highland Park.
    if (!navigation.portalPad) return
    pos.set(navigation.portalPad.x, navigation.portalPad.y, navigation.portalPad.z)
    player.ground = navigation.portalPad
    player.safe = { ...navigation.portalPad, surface: navigation.portalPad }
    player.camY = player.apex = pos.y
    player.yaw = runner.rotation.y = region.file
      ? navigation.portalPad.heading
      : region.isles
        ? 0.79
        : region.rift
          ? -0.785
          : -1.59
    player.pitch = region.rift ? 0.068 : 0.19
    if (!journey.seen(destination)) startTour()
  })
  const closet = wardrobe(
    [...areas, trails],
    coinAreas,
    sliceAreas,
    (index, pattern) => {
      wear(index)
      gear.apply(pattern, index)
      showDesign(guide, index)
    },
    () => (race.won ? menu() : resume()),
    () => {
      try {
        for (const key of practiceRecords) localStorage.removeItem(key)
        for (const key of Object.keys(localStorage))
          if (key.startsWith('skybound-rift-run-') || key.startsWith('skybound-isles-run-'))
            localStorage.removeItem(key)
        clearTimes()
        clearLessons()
      } catch {
        $('saveWarning').hidden = false
      }
      tide.reset()
      clearProgress()
      equipment.reset()
      badges.reset()
      region.selectedWorld = 0
      journey.reset()
      updateAccess()
      changeMode(1)
    },
    (index) => journey.seen(index),
    kit,
  )
  const journey = onboarding()
  const tour = worldTour()

  function updateAccess() {
    $('outfits').hidden = !journey.ready
  }
  updateAccess()

  function beginGuide() {
    session.paused = true
    resetInput()
    const guide = () =>
      newLesson(session.mode)
        ? teach(session.mode, names[session.mode - 1], resume, controls.autoRun)
        : resume()
    if (journey.phase === 'welcome')
      introduction('welcome', () => {
        journey.advance('training')
        guide()
      })
    else guide()
  }

  function enterPlayground() {
    journey.advance('tour')
    changeMode(0)
  }

  function startTour() {
    session.paused = true
    resetInput()
    transition.wipe = 0
    camera.fov = baseFov(camera.aspect)
    tide.showPieces(false)
    tour.start(region.worldIndex, region.tour)
  }

  function playgroundCards() {
    session.paused = true
    resetInput()
    if (journey.phase === 'explore')
      introduction('explore', () => {
        journey.advance('modes')
        playgroundCards()
      })
    else
      introduction('modes', () => {
        journey.advance('ready')
        updateAccess()
        resume()
      })
  }

  function advanceTour(dt) {
    // In first person the portal brings the view in, from the black between shots.
    tour.advance(dt, portal.busy && controls.firstPerson)
    if (tour.returning && portal.busy) portal.tick(dt, pos, false, closet.counts)
    if (tour.active) return
    journey.visited(region.worldIndex)
    tide.showPieces(true)
    if (journey.ready) {
      resume()
      if (region.worldIndex) closet.arrival(region.worldIndex)
    } else playgroundCards()
  }

  function advanceTransition(dt) {
    if (transition.wipe < 0.47) {
      transition.wipe = Math.min(0.47, transition.wipe + dt)
      drawWipe(transition.wipe)
      return false
    }
    const level = transition.pendingLevel
    transition.pendingLevel = null
    build(level)
    transition.pendingGuide = newLesson(level)
    transition.wipe = 0.48
    if (!level && journey.phase === 'tour') startTour()
    return true
  }

  function startGame() {
    // Developers can open any world file, even a draft: ?world=its-id
    if (import.meta.env.DEV) {
      const id = new URLSearchParams(location.search).get('world'),
        index = worlds.findIndex((world) => world.id === id)
      if (index >= 0) {
        region.selectedWorld = index
        build(0)
        return
      }
    }
    if (journey.phase === 'welcome' || journey.phase === 'training') {
      if (journey.next) {
        build(journey.next)
        beginGuide()
      } else {
        // Closing the game on Wall Garden's result must not skip Continue.
        build(journey.last)
        race.won = true
        race.elapsed = best(session.mode)
        race.score = journey.rings
        menu()
      }
      return
    }
    build(0)
    if (journey.phase === 'tour') startTour()
    else if (!journey.ready) playgroundCards()
  }
  return {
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
  }
}
