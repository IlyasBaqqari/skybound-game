import { hasLesson, teach } from '../levels/lessons.js'
import { hasLagoon } from '../worlds/solara-isles/wave-park.js'
import {
  names,
  canEnter,
  openedTrial,
  best,
  nextLevel,
  courseInfo,
  levelList,
  progress,
  completed,
} from '../levels/campaign.js'
import { formatTime, hideFlow } from './hud.js'
import { types } from '../player/abilities.js'

export function createMenu({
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
}) {
  const { requestRespawn } = recovery

  function changeMode(level) {
    if (
      tour.active ||
      (!journey.ready &&
        level !== (journey.phase === 'tour' ? 0 : journey.next) &&
        level !== session.mode)
    )
      return
    if (transition.wipe || (level && level !== session.mode && !canEnter(level))) return
    resume()
    hideFlow()
    transition.pendingLevel = level
    transition.wipe = 1 / 120
  }
  $('autorun').onclick = () => {
    controls.autoRun = !controls.autoRun
    try {
      localStorage.setItem('skybound-auto-run', controls.autoRun ? 'on' : 'off')
    } catch {}
    menu()
  }

  function menu(type) {
    if (tour.active || $('lesson').open || (type && !journey.ready)) return
    if (race.won) effects.victoryLeft = 0
    session.paused = true
    resetInput()
    const choose = type === 'levels',
      tracking = type === 'progress'
    const finalLesson = race.won && !journey.ready && session.mode === journey.last
    const finished =
      race.won && !choose && !tracking && journey.ready && $('levelLoot').childElementCount > 0
    $('levelLoot').hidden = !finished
    $('overlay').classList.toggle('summary', race.won && !finished && !choose && !tracking)
    $('overlay').classList.toggle('finished', finished)
    $('overlay').classList.toggle('tracking', tracking)
    $('progressView').hidden = !tracking
    $('modes').hidden = !journey.ready || choose || tracking
    $('free').setAttribute('aria-pressed', String(!session.mode))
    $('levels').setAttribute('aria-pressed', String(!!session.mode))
    $('autorun').hidden = choose || tracking || race.won
    showAutoRun()
    $('progress').hidden = !journey.ready || choose || tracking
    $('progress').onclick = () => menu('progress')
    const guide = hasLesson(session.mode)
      ? session.mode
      : [1, 15, 6, 7, 20, 14][courseInfo(session.mode)?.set]
    $('review').hidden = choose || tracking || race.won || !session.mode
    $('review').onclick = () => teach(guide, names[guide - 1], () => {}, controls.autoRun)
    if (tracking) progress(closet.counts, tide.stats, abilities.capacity)
    $('overlay').querySelector('section').scrollTop = 0
    $('overlay').classList.toggle('selecting', choose)
    $('overlay').hidden = false
    $('choices').replaceChildren()
    $('overlay').querySelector('strong').textContent = session.mode
      ? names[session.mode - 1].toUpperCase()
      : 'SKYBOUND'
    $('overlay').querySelector('h1').textContent = tracking
      ? 'Progress'
      : choose
        ? 'Select level'
        : race.won
          ? 'Level complete'
          : 'Paused'
    const touch = matchMedia('(pointer:coarse),(max-width:650px)').matches
    const powers = touch
      ? 'Tap Power next to Jump, or hold and release. Tap Jump to cancel.'
      : 'Tap Shift to fire, or hold and release. Space cancels a charge.'
    const flightHelp = touch
      ? 'Above 10 m, tap Wingsuit or Glider.'
      : 'Above 10 m, E opens the wingsuit and Q opens the glider.'
    const advice =
      session.mode === 1
        ? 'Follow the white arrows. Jump on landing to chain Flow.'
        : session.mode === 2
          ? 'Sprint to the amber takeoff stripes and jump at the edge.'
          : session.mode === 3
            ? 'Link the ridges and bridges. Sprint along the mint wall near the summit.'
            : session.mode === 13 && race.nextGate > 64
              ? 'Collect Dash first, then Run. Ride the ramp and charge Dash in the air to reach the pier.'
              : session.mode === 26 && race.nextGate === 16
                ? 'Pass below the bridge and jump on the yellow wall to kick back onto it.'
                : session.mode === 16 && race.nextGate > 32
                  ? 'Weave through the lake flags and pass under the finish bridge. ' +
                    (touch ? 'Tap Jump' : 'Press Space') +
                    ' on the yellow wall to kick back onto the bridge.'
                  : session.mode === 16 && race.nextGate > 24
                    ? 'Activate Super Run and follow the blue trail. Collect yellow pickups along the slope to keep running to the lake.'
                    : session.mode === 16 ||
                        session.mode === 20 ||
                        session.mode === 21 ||
                        (hasLagoon(session.mode) && race.nextGate <= 8)
                      ? 'Collect the floating yellow Super Run on each launch deck. ' +
                        (touch ? 'Tap ≋' : 'Press Shift') +
                        ' to run through the flags and up the ramp.'
                      : session.mode === 14
                        ? 'Aim parallel to the mint wall. Sprint, jump near the stripe and lean into the wall. Jump again to kick off.'
                        : session.mode === 27
                          ? 'Jump from the ledge and open the glider. Steer through the hoops to the terrace.'
                          : session.mode === 28
                            ? 'Open the wingsuit and fly through the hoops. Splash down inside the floating target.'
                            : session.mode === 15
                              ? 'Run off the stripe. ' +
                                flightHelp +
                                ' Open the glider before the large target.'
                              : session.mode === 11
                                ? 'Jump from the orange edge. Fly through each hoop and open the glider to land. ' +
                                  flightHelp
                                : session.mode >= 6
                                  ? 'Striped pads supply powers for this level. ' +
                                    powers +
                                    '\nDash charges in 0.75s and Jump in 1.25s.'
                                  : session.mode
                                    ? 'Reach the amber gates and mint checkpoints in order. ' +
                                      flightHelp
                                    : (touch
                                        ? 'Toggle Sprint to run. '
                                        : controls.autoRun
                                          ? 'Press W to toggle sprint. '
                                          : 'Double-tap W to sprint. ') +
                                      flightHelp +
                                      '\n' +
                                      (abilities.flowEnabled
                                        ? powers +
                                          ' ' +
                                          (abilities.single
                                            ? 'Full Flow stores ' +
                                              types[abilities.single].name +
                                              '.'
                                            : 'Choose a power at full Flow.')
                                        : 'Complete any puzzle to unlock Flow and a power slot.') +
                                      '\n' +
                                      (touch ? 'Tap the puzzle icon.' : 'J opens the puzzle.') +
                                      ' Flow Charges brighten beacons for 10s.'
    const next = journey.ready ? nextLevel(session.mode) : journey.next,
      trial = race.won && openedTrial(session.mode)
    $('autorun').title = 'Hold back to stop, including at a portal'
    $('overlay').querySelector('p').textContent = choose
      ? completed() + ' / ' + names.length + ' cleared · Each skill check opens one Master Trial.'
      : race.won
        ? formatTime(race.elapsed) +
          '  •  ' +
          race.score +
          ' / ' +
          rings.length +
          ' rings\nBest time ' +
          formatTime(best(session.mode) || race.elapsed) +
          (trial ? '\nMaster Trial open · ' + trial.title : '')
        : advice
    if (choose) levelList(changeMode, formatTime)
    const advance = next && canEnter(next)
    $('resume').textContent =
      choose || tracking
        ? 'Back'
        : finalLesson
          ? 'Continue'
          : race.won
            ? advance
              ? 'Next level'
              : 'Choose level'
            : 'Resume'
    $('resume').onclick = () =>
      tracking || choose
        ? menu()
        : !race.won
          ? resume()
          : finalLesson
            ? enterPlayground()
            : advance
              ? changeMode(next)
              : menu('levels')
    $('return').hidden = choose || tracking || race.won
    $('return').onclick = () => {
      resume()
      requestRespawn()
    }
    $('restart').hidden = choose || tracking || finalLesson
    $('restart').onclick = () => changeMode(session.mode)
  }

  function openRewards() {
    if (
      session.mode ||
      !journey.ready ||
      session.paused ||
      transition.wipe ||
      player.crash ||
      portal.busy
    )
      return
    session.paused = true
    resetInput()
    closet.rewards(region.worldIndex)
  }
  $('score').onclick = openRewards
  $('milestones').onclose = () => {
    resume()
    $('score').blur()
  }

  function openOutfits(event) {
    if (!journey.ready || transition.wipe || session.paused || player.crash || portal.busy) return
    session.paused = true
    resetInput()
    closet.open(
      event?.currentTarget === $('unlocked') || event?.code === 'KeyO',
      region.selectedWorld,
    )
  }

  function openChart() {
    if (session.mode || transition.wipe || session.paused || player.crash || portal.busy) return
    session.paused = true
    resetInput()
    tide.show()
  }
  $('puzzle').onclose = () => {
    if (!$('puzzle').open) resume()
  }
  $('puzzleButton').onclick = openChart
  $('outfits').onclick = openOutfits
  $('unlocked').onclick = (e) => ($('unlocked').dataset.slot ? openRewards() : openOutfits(e))
  $('levels').onclick = () => {
    if (!transition.wipe && !portal.busy) menu('levels')
  }
  $('free').onclick = () => {
    if (journey.ready && !transition.wipe && !portal.busy) session.mode ? changeMode(0) : resume()
  }
  $('pause').onclick = () => {
    if (!transition.wipe && !portal.busy) menu()
  }
  return { changeMode, menu, openOutfits, openChart }
}
