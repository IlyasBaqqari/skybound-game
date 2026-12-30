import { hasLesson, teach } from '../levels/lessons.js'
import { worldName } from '../worlds/registry.js'
import {
  names,
  canEnter,
  openedTrial,
  best,
  nextLevel,
  courseInfo,
  progress,
} from '../levels/campaign.js'
import { formatTime } from './hud.js'
import { createLevelsBoard } from './levels-board.js'
import { hideFlow } from './flow-text.js'
import { play } from '../effects/sound.js'

// The lesson to go back to from a level without one of its own, by set.
const setLessons = [1, 15, 6, 7, 20, 14]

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
  $('overlay').querySelector('.logo').append($('brand').querySelector('svg').cloneNode(true))
  const showLevels = createLevelsBoard($('choices'), changeMode)

  function menu(type) {
    if (tour.active || $('lesson').open) return
    // Levels and progress wait for the end of training. Settings are always there.
    if (type && type !== 'settings' && !journey.ready) return
    if (race.won) effects.victoryLeft = 0
    if (!session.paused && !race.won) play('pause')
    session.paused = true
    resetInput()
    const choose = type === 'levels',
      tracking = type === 'progress',
      adjusting = type === 'settings',
      // A screen of its own, with a way back to the pause menu or the results.
      sheet = choose || tracking || adjusting,
      results = race.won && !sheet,
      pausing = !race.won && !sheet
    const finalLesson = race.won && !journey.ready && session.mode === journey.last
    const finished = results && journey.ready && $('levelLoot').childElementCount > 0
    const overlay = $('overlay')
    overlay.classList.toggle('pausing', pausing)
    overlay.classList.toggle('results', results)
    overlay.classList.toggle('finished', finished)
    overlay.classList.toggle('tracking', tracking)
    overlay.classList.toggle('selecting', choose)
    overlay.classList.toggle('adjusting', adjusting)
    overlay.classList.toggle('sheet', sheet)
    $('back').hidden = $('menuNote').hidden = !sheet
    $('resume').hidden = sheet
    $('settingsView').hidden = !adjusting
    $('levelLoot').hidden = !finished
    $('choices').hidden = !choose
    $('progressView').hidden = !tracking
    $('resetProgress').hidden = !tracking || session.studio
    $('pauseActions').hidden = !journey.ready || sheet
    $('pauseRow').hidden = sheet || finalLesson
    $('switches').hidden = !pausing
    $('free').hidden = !session.mode
    $('pauseGear').hidden = $('return').hidden = race.won
    $('review').hidden = !pausing || !session.mode
    if (tracking) progress(closet.counts, tide.stats, abilities.capacity)
    overlay.hidden = false
    overlay.querySelector('section').scrollTop = 0

    const place = session.mode
      ? names[session.mode - 1]
      : worldName(region.worldIndex, closet.counts)
    overlay.querySelector('strong').textContent =
      pausing && session.mode && race.elapsed ? place + ' · ' + formatTime(race.elapsed) : place
    overlay.querySelector('h1').textContent = tracking
      ? 'Progress'
      : choose
        ? 'Levels'
        : adjusting
          ? 'Settings'
          : results
            ? 'Level complete'
            : 'Paused'
    const trial = results && openedTrial(session.mode)
    overlay.querySelector('p').textContent = results
      ? race.score +
        ' / ' +
        rings.length +
        ' rings' +
        (trial ? '\nMaster Trial open · ' + trial.title : '')
      : ''
    $('menuNote').textContent = choose ? showLevels(session.mode) : ''
    $('finishTimes').hidden = !results
    if (results)
      showTimes(
        $('finishTimes'),
        race.elapsed,
        best(session.mode) || race.elapsed,
        race.previousBest,
      )

    const next = journey.ready ? nextLevel(session.mode) : journey.next
    const advance = next && canEnter(next)
    const [label, action] = pausing
      ? ['Resume', resume]
      : finalLesson
        ? ['Continue', enterPlayground]
        : advance
          ? ['Next level', () => changeMode(next)]
          : ['Choose level', () => menu('levels')]
    $('levels').hidden = results && !advance
    $('resume').querySelector('span').textContent = label
    $('resume').onclick = () => action()
    $('restart').querySelector('span').textContent = session.mode
      ? 'Restart run'
      : 'Return to Portal'
  }
  $('back').onclick = () => menu()
  $('progress').onclick = () => menu('progress')
  $('settings').onclick = () => menu('settings')
  $('pauseGear').onclick = () => {
    resume()
    openOutfits()
  }
  $('return').onclick = () => {
    resume()
    requestRespawn()
  }
  $('restart').onclick = () => {
    changeMode(session.mode)
    transition.toPortal = !session.mode && !!transition.wipe
  }
  $('review').onclick = () => {
    const guide = hasLesson(session.mode) ? session.mode : setLessons[courseInfo(session.mode)?.set]
    teach(guide, names[guide - 1], () => {}, controls.autoRun)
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

  const canOpenGear = () =>
    journey.ready && !transition.wipe && !session.paused && !player.crash && !portal.busy

  function openOutfits(event) {
    if (!canOpenGear()) return
    session.paused = true
    resetInput()
    // Always the Gear page, unless the player clicked the notice for a new reward.
    closet.open('kit', event?.currentTarget === $('unlocked'))
  }

  // A number key swaps gear wherever the Gear page could.
  function swapGear(number) {
    const result = canOpenGear() && kit.equipNumber(number)
    if (result) notice(result, 1)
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
  return { changeMode, menu, openOutfits, swapGear, openChart }
}
