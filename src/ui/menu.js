import { autoRunKey } from '../core/save.js'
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
import { formatTime } from './hud.js'
import { hideFlow } from './flow-text.js'

// The finish time, the record and the difference between them.
function showTimes(el, time, record, previous) {
  const gap = previous ? time - previous : 0
  const beaten = previous && gap < 0
  const verdict =
    previous === undefined
      ? ''
      : !previous
        ? 'First clear'
        : (beaten ? '−' : '+') + Math.abs(gap).toFixed(2) + ' s'
  const note = !previous ? '' : beaten ? 'New best' : gap ? 'Off your best' : 'Matched your best'
  el.className = beaten || previous === 0 ? 'improved' : ''
  const cell = (label, value) => '<div><small>' + label + '</small><b>' + value + '</b></div>'
  el.innerHTML =
    cell('Time', formatTime(time)) +
    cell(beaten ? 'Previous best' : 'Best', formatTime(beaten ? previous : record)) +
    (verdict ? '<strong>' + verdict + (note ? '<i>' + note + '</i>' : '') + '</strong>' : '')
}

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
      localStorage.setItem(autoRunKey, controls.autoRun ? 'on' : 'off')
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
    $('progressView').hidden = $('resetProgress').hidden = !tracking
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
    const twoStage = ['jump', 'dash'].some((kind) => abilities.level(kind) > 1)
    const powers =
      (touch ? 'Hold Power' : 'Hold Shift') +
      (twoStage ? ' to charge and release at stage I or II. ' : ' until stage I, then let go. ') +
      (touch ? 'Tap Jump to cancel.' : 'Space cancels.')
    const gearKey = touch ? 'Tap Wingsuit' : 'Press Q'
    const suitHelp =
      gearKey +
      ' on the ground to ready the suit, then jump off the edge. ' +
      gearKey +
      ' again in flight for the parachute.'
    const running = touch
      ? 'Toggle Sprint to run. '
      : controls.autoRun
        ? 'Press W to toggle sprint. '
        : 'Double-tap W to sprint. '
    const runLevel = [16, 20, 21].includes(session.mode)
    const levelAdvice = {
      1: 'Follow the white arrows. Jump on landing to chain Flow.',
      2: 'Sprint to the amber takeoff stripes and jump at the edge.',
      3: 'Link the ridges and bridges. Sprint along the mint wall near the summit.',
      14: 'Aim parallel to the mint wall. Sprint, jump near the stripe and lean into the wall. Jump again to kick off.',
      27: 'Jump from the ledge and open the paraglider. Steer through the hoops to the terrace.',
      28: suitHelp + ' Splash down inside the floating target.',
      15: suitHelp + ' Open it just before the large target.',
      11: suitHelp + ' Fly through each hoop.',
    }
    const advice =
      session.mode === 13 && race.nextGate > 64
        ? 'Collect Run first, then Dash. Ride the ramp and charge Dash in the air to reach the pier.'
        : session.mode === 16 && race.nextGate > 32
          ? 'Weave through the lake flags, then ride the ramp and leap onto the finish bridge.'
          : session.mode === 16 && race.nextGate > 24
            ? 'Activate Super Run and follow the blue trail. Collect yellow pickups along the slope to keep running to the lake.'
            : runLevel || (hasLagoon(session.mode) && race.nextGate <= 8)
              ? 'Collect the floating yellow Super Run on each launch deck. ' +
                (touch ? 'Tap ≋' : 'Press Shift') +
                ' to run through the flags and up the ramp. Any solid wall ends the run.'
              : levelAdvice[session.mode] ||
                (session.mode >= 6
                  ? 'Striped pads supply powers for this level. The oldest fires first. ' + powers
                  : session.mode
                    ? 'Reach the amber gates and mint checkpoints in order. ' + suitHelp
                    : running +
                      (touch ? 'Tap the lightning button' : 'Press E') +
                      ' at full Flow for four seconds of light gravity.\n' +
                      (abilities.solved
                        ? powers + ' The oldest power fires first.'
                        : 'Complete any puzzle to store its power.') +
                      '\n' +
                      (touch ? 'Tap the puzzle icon.' : 'J opens the puzzle and O opens Gear.') +
                      ' Green bolts brighten beacons for 10s.')
    const next = journey.ready ? nextLevel(session.mode) : journey.next,
      trial = race.won && openedTrial(session.mode)
    $('autorun').title = 'Hold back to stop, including at a portal'
    $('overlay').querySelector('p').textContent = choose
      ? completed() + ' / ' + names.length + ' cleared · Each skill check opens one Master Trial.'
      : race.won
        ? race.score +
          ' / ' +
          rings.length +
          ' rings' +
          (trial ? '\nMaster Trial open · ' + trial.title : '')
        : advice
    const results = race.won && !choose && !tracking
    $('finishTimes').hidden = !results
    if (results)
      showTimes(
        $('finishTimes'),
        race.elapsed,
        best(session.mode) || race.elapsed,
        race.previousBest,
      )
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
    $('restart').textContent = session.mode ? 'Restart run' : 'Return to Portal'
    $('restart').onclick = () => {
      changeMode(session.mode)
      transition.toPortal = !session.mode && !!transition.wipe
    }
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
    // Always the Gear page, unless the player clicked the notice for a new reward.
    const looks = event?.currentTarget === $('unlocked')
    closet.open(looks, region.selectedWorld, looks ? 'looks' : 'kit')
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
