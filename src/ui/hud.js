import * as T from 'three'
import { types, powerIcon } from '../player/abilities.js'
import { mechanics } from '../core/mechanics.js'
import { marks } from './gear.js'
import { createPopup } from './popup.js'
import { HARD_FALL, OPEN_SUIT, canopyTime, parachuteCarry } from '../player/flight-limits.js'

const $ = (id) => document.getElementById(id)

const routeWords = createPopup($('toast')),
  sideWords = createPopup($('combo')),
  toastTime = 1400
let toastTimer
// Words across the top about a route or a world. Nothing at all clears them at once.
export function toast(msg) {
  clearTimeout(toastTimer)
  if (!msg) return routeWords.clear()
  routeWords.show(msg, 'route')
  toastTimer = setTimeout(() => routeWords.show(''), toastTime)
}

export function formatTime(t) {
  const pad = (n) => String(Math.floor(n)).padStart(2, '0')
  return pad(t / 60) + ':' + pad(t % 60) + '.' + pad((t * 100) % 100)
}

export function drawProgress(score, elapsed, passed, total) {
  $('count').textContent = score
  $('time').textContent = formatTime(elapsed)
  $('status').textContent = 'Checkpoint ' + passed + ' / ' + total
  document
    .querySelectorAll('.segments b')
    .forEach((b, i) => b.classList.toggle('active', i <= passed))
}

export function drawPowerButton(kind, flight) {
  const actionButton = $('activate')
  actionButton.hidden = !kind || !!flight
  if (kind && actionButton.dataset.power !== kind) {
    actionButton.dataset.power = kind
    actionButton.style.setProperty('--power', types[kind].color)
    actionButton.innerHTML = powerIcon(kind)
    actionButton.setAttribute('aria-label', types[kind].name)
  }
}

export function drawPractice(
  context,
  {
    nextGate,
    surfTime,
    park,
    armed,
    stack,
    launch,
    attempt,
    worldIndex,
    descentLabel,
    climbSite,
    item,
    prepared,
  },
) {
  const { mode, gate, won, ground, flight, compact, usingPower } = context
  if (won) {
    $('practice').hidden = true
    return
  }
  const el = $('practice')
  if (mode === 13 && nextGate > 64) {
    el.hidden = false
    el.textContent = launch
      ? !armed
        ? 'Collect purple, then gold'
        : armed === 'surf' || surfTime
          ? 'Run to the ramp · Save Dash'
          : 'Now collect gold'
      : park.flying || usingPower
        ? 'Full Dash through the violet hoop'
        : 'Ride the ramp, then Dash'
    return
  }
  if (mode === 16 && nextGate > 24) {
    const key = compact ? 'Tap ≋' : 'Press Shift'
    el.hidden = false
    if (park.flying) el.textContent = 'Land on the finish bridge'
    else if (!surfTime)
      el.textContent =
        armed === 'surf'
          ? key + ' to run'
          : launch
            ? 'Collect Super Run'
            : 'Retry from the checkpoint'
    else if (nextGate <= 32)
      el.textContent = compact
        ? 'Yellow pickups refill your run'
        : 'Climb the blue trail · Yellow pickups refill your run'
    else if (nextGate <= 36) el.textContent = 'Weave through the lake flags'
    else el.textContent = 'Ride the ramp and leap to the bridge'
    return
  }
  if (launch) {
    el.hidden = surfTime > 0
    const ready = armed === 'surf'
    if (compact || innerWidth <= 970)
      el.textContent = ready ? (compact ? 'Tap ≋ to run' : 'Shift to run') : 'Collect Super Run'
    else
      el.textContent = ready
        ? 'Face the flags · Press Shift to run'
        : 'Collect the yellow Super Run ahead'
    return
  }
  const gearKey = compact ? 'Tap Wingsuit' : 'Press Q'
  if (mode && item === 'wingsuit' && ground?.takeoff && !flight) {
    el.hidden = false
    el.textContent = prepared
      ? ground.launch
        ? 'Hold ' + (compact ? 'Power' : 'Shift') + ' to full charge · Suit opens at the top'
        : 'Suit ready · Jump off the edge'
      : gearKey + ' to ready the suit'
    return
  }
  if (mode && ground?.relay) {
    el.hidden = false
    const seq = ground.relay.sequence
    const lastPad = ground.order + 1 === ground.relay.order
    const complete = seq.every((move, i) => move === stack[i])
    el.textContent = lastPad
      ? complete
        ? ground.launch + ' · Full charge'
        : 'Pick up the earlier power first'
      : ground.launch
    return
  }
  if (mode && ground?.launch) {
    el.hidden = false
    el.textContent = ground.launch + ' · ' + (compact ? 'Hold Power' : 'Hold Shift')
    return
  }
  if (mode && (ground?.rail || ground?.railSide)) {
    el.hidden = false
    el.textContent = ground.curve
      ? 'Sprint along the curve · Hold forward'
      : 'Sprint and jump beside the mint stripe'
    return
  }
  if (mode === 5 && gate?.dive) {
    const pool = gate.pool
    el.hidden = !!flight && !pool
    el.textContent = pool
      ? 'Dive into the chequered bay'
      : compact
        ? 'Final dive · Tap Wingsuit, then jump'
        : 'Final dive · Q, then jump'
    return
  }
  if ((mode === 27 || mode === 28) && !flight) {
    el.hidden = false
    el.textContent =
      mode === 27
        ? compact
          ? 'Jump, then tap Paraglider'
          : 'Jump, then Q for paraglider'
        : prepared
          ? 'Suit ready · Jump off the edge'
          : gearKey + ' to ready the suit'
    return
  }
  if (mode === 14 && ground) {
    el.hidden = false
    el.textContent = 'Sprint beside the mint wall · Jump along it, then jump off'
    return
  }
  if (worldIndex && (descentLabel || ground?.sailRun)) {
    el.hidden = false
    el.textContent =
      descentLabel ||
      ground.sailRun +
        ' · ' +
        (item !== 'wingsuit'
          ? 'A launch for the wingsuit'
          : prepared
            ? 'Run off the end'
            : gearKey + ', then run off the end')
    return
  }
  if (climbSite) {
    el.hidden = false
    el.textContent = ground.wallLine
      ? 'Sprint beside the mint stripe · Jump along the wall'
      : ground.launch
        ? (ground.dashTo ? 'Dash across the gap' : 'Super Jump · Full charge') +
          ' · ' +
          (compact ? 'Power' : 'Shift')
        : climbSite.name + ' · ' + (ground.segment + 1) + ' / ' + climbSite.total
    return
  }
  if (
    worldIndex === 1 &&
    ground?.gallery !== undefined &&
    (ground.launch || ground.gallery === 14)
  ) {
    el.hidden = false
    el.textContent = ground.launch
      ? 'Starwatch · Hold ' + (compact ? 'Power' : 'Shift') + ' to full charge'
      : 'Starlight · Follow the west runway'
    return
  }
  el.hidden = !attempt
  if (!attempt) return
  const { run, time, next, dir } = attempt
  const progress = dir === 1 ? next : run.points.length - 1 - next
  el.textContent =
    run.name +
    (dir < 0 ? ' ← ' : ' → ') +
    progress +
    '/' +
    run.points.length +
    '   ' +
    time.toFixed(1) +
    's'
}

// Return the glider cue for the same target we projected onto the screen.
export function drawTarget({ gate, pos, yaw, camera, crash, flight, speed }) {
  const marker = $('target')
  marker.hidden = true
  if (!gate) return false
  let pull = false
  const goal = gate.airLine?.[gate.airIndex] || gate
  const dist = Math.hypot(goal.x - pos.x, goal.z - pos.z)
  if (goal.aerial && !crash && dist > 6) {
    const drop = pos.y - goal.y
    const heading = Math.atan2(pos.x - goal.x, pos.z - goal.z)
    const angle = yaw - heading
    const point = new T.Vector3(goal.x, goal.y + (goal.hoop ? 0 : 4), goal.z)
    camera.updateMatrixWorld()
    point.project(camera)
    const ahead = Math.cos(angle) > 0
    const side = Math.sign(Math.sin(angle))
    const x = ahead ? T.MathUtils.clamp(point.x, -0.76, 0.76) : side * 0.76
    marker.hidden = false
    marker.style.left = 50 + 50 * x + '%'
    marker.style.top = (ahead ? T.MathUtils.clamp(42 - 50 * point.y, 32, 73) : 50) + '%'
    marker.textContent =
      (ahead && Math.abs(point.x) < 0.76 ? '◆' : side > 0 ? '▶' : '◀') +
      ' ' +
      Math.round(dist) +
      ' m · ↓ ' +
      Math.round(drop) +
      ' m'
    // The parachute drops almost straight down once it's open, so wait until the suit will
    // carry them to the pad, with a moment to react.
    pull = !goal.pool && !goal.hoop && flight === 'glide' && dist < parachuteCarry(speed) + 4
  }
  const hint = goal.pool
    ? 'Splashdown'
    : goal.kind === 'finish'
      ? 'Land to finish'
      : goal.kind === 'check'
        ? 'Checkpoint'
        : goal.hoop
          ? 'Hoop'
          : 'Gate'
  $('status').textContent = hint + ' · ' + Math.round(dist) + ' m'
  return pull
}

function flightButton(button, on, label) {
  button.setAttribute('aria-pressed', String(on))
  if (button.title === label) return
  button.title = label
  button.setAttribute('aria-label', label)
}

function flightHint(context, state, canQueue, safeDrop) {
  const { mode, gate, won, ground, flight, boostJump, compact, usingPower } = context
  const { swimming, crash, autoChute, deploy, clearance, pull, item, prepared, dome } = state
  if (!item || compact || usingPower || swimming || crash || won) return ''
  const high = clearance > mechanics.flight.minHeight
  const left = (limit) => Math.max(0, limit - deploy).toFixed(1) + ' s'
  if (item === 'glider') {
    if (flight === 'chute') return 'Paraglider · ' + left(canopyTime(dome))
    if (flight)
      return safeDrop ? 'Q · Close paraglider' : 'Paraglider open · Too high to close safely'
    if (boostJump && (canQueue || autoChute || high))
      return autoChute ? 'Q · Cancel paraglider' : 'Q · Paraglider at the top'
    return !ground && high ? 'Q · Paraglider' : ''
  }
  if (dome) return flight === 'chute' ? 'Parachute · ' + left(canopyTime(dome)) : 'Parachute open'
  if (flight === 'opening') return 'Wingsuit · ' + left(OPEN_SUIT)
  if (flight === 'glide') {
    if (gate?.pool) return 'Dive into the water'
    if (mode === 28) return 'Steer through the hoops'
    return pull ? 'Q · Parachute now' : 'Q · Parachute'
  }
  if (ground) return prepared ? 'Wingsuit ready · Leave the edge' : ''
  return prepared && high ? 'Wingsuit opens as you fall' : ''
}

// How far up the rail a height sits, in percent. The scale is stretched near the ground, so
// a hop shows and a climb of a few hundred metres still fits.
const upRail = (metres) => 96 * (1 - 1 / (1 + metres / 16))
const gauge = $('gauge')
gauge.querySelector('.open').style.setProperty('--at', upRail(mechanics.flight.minHeight) + '%')
gauge.querySelector('.hard').style.setProperty('--at', upRail(HARD_FALL) + '%')

function drawAltitude({ value, depth, showing, color, note }) {
  gauge.classList.toggle('show', showing)
  // It keeps its last reading while it fades.
  if (!showing) return
  gauge.classList.toggle('depth', depth)
  gauge.style.setProperty('--tint', color)
  gauge.style.setProperty('--fill', upRail(value).toFixed(1) + '%')
  $('alt').textContent = (value < 10 ? value.toFixed(1) : Math.round(value)) + ' m'
  $('zone').textContent = note
}

// The gear button fills as a canopy opens, then flashes once when it's out. One that was already
// open, as at an air checkpoint, doesn't flash.
function showOpening(button, flight, share) {
  const { chute } = button.dataset
  let now = ''
  if (flight === 'chute') {
    now = 'opening'
    button.style.setProperty('--share', Math.min(1, share))
    button.onanimationend = flashed
  } else if (flight === 'land') now = chute === 'opening' || chute === 'opened' ? 'opened' : 'open'
  if (chute !== now) button.dataset.chute = now
}

// Leaving it marked would flash it again whenever the HUD came back, as after a pause.
function flashed({ currentTarget }) {
  if (currentTarget.dataset.chute === 'opened') currentTarget.dataset.chute = 'open'
}

export function drawFlight(context, state) {
  const { ground, flight, boostJump } = context
  const { autoChute, vy, gravity, swimming, canFly, y, clearance, surfaceLevel, afloat } = state
  const { item, prepared, dome, flowReady, badDrop } = state
  const safeDrop = clearance < HARD_FALL || afloat
  drawAltitude({
    value: Math.max(0, swimming ? surfaceLevel - y : clearance),
    depth: !!swimming,
    showing: !!swimming || !!flight,
    ...(swimming || afloat
      ? { color: '#80d7e1', note: swimming ? 'Depth' : 'Over water' }
      : safeDrop
        ? { color: 'var(--mint)', note: 'Safe to land' }
        : { color: 'var(--danger)', note: 'Too high to land' }),
  })
  // On foot, height only matters when a fall is going to hurt.
  const falling = badDrop > 0 && !flight && !swimming
  $('fall').classList.toggle('show', falling)
  if (falling) $('fall').querySelector('b').textContent = Math.round(badDrop) + ' m'
  const suitOn = flight === 'opening' || flight === 'glide',
    chuteOn = flight === 'chute' || flight === 'land'
  const canQueue =
    boostJump && vy > 0 && clearance + (vy * vy) / (2 * gravity) > mechanics.flight.minHeight
  const label = mechanics.hud.hints ? flightHint(context, state, canQueue, safeDrop) : ''
  $('air').hidden = !label
  $('air').textContent = !label
    ? ''
    : label + (ground ? '' : '   ' + Math.max(0, Math.round(clearance)) + ' m')
  const button = $('useGear')
  // It keeps its place while there's no use for it, so nothing around it moves.
  button.hidden = !item
  button.disabled =
    swimming ||
    (item === 'glider'
      ? !canFly || (!autoChute && !canQueue && !chuteOn && clearance <= mechanics.flight.minHeight)
      : dome || (!ground && !suitOn))
  const on = item === 'glider' ? chuteOn || autoChute : prepared || !!flight
  // In the air, the wingsuit's button is for its parachute.
  const mark = item === 'wingsuit' && (suitOn || dome) ? 'parachute' : item
  const name = { glider: 'Paraglider', parachute: 'Parachute' }[mark] ?? 'Wingsuit'
  if (item && button.dataset.mark !== mark) {
    button.dataset.mark = mark
    button.querySelector('svg').innerHTML = marks[mark]
    $('gearChip').querySelector('svg').innerHTML = marks[mark]
  }
  flightButton(button, on, on && mark !== 'parachute' ? 'Stow ' + name.toLowerCase() : name)
  for (const gear of [button, $('gearChip')])
    showOpening(gear, flight, state.deploy / canopyTime(dome))
  $('gearChip').hidden = !item
  $('gearChip').classList.toggle('on', on)
  // There's still room to open it and be saved.
  $('gearChip').classList.toggle('saves', falling && !on && clearance > mechanics.flight.minHeight)
  $('gearChip').querySelector('span').textContent =
    dome && flight === 'land' ? 'Parachute open' : prepared && !flight ? 'Wingsuit ready' : name
  $('flowCharge').hidden = !flowReady || !!flight || swimming
}

export function drawFeedback(state) {
  const { crash, flowFlash, action, actionKind, actionTime, surfTime, runMessage, firstPerson } =
    state
  $('boost').classList.toggle('injured', !!crash)
  $('boost').classList.toggle('burning', !!crash?.burning)
  // A wall hit flashes yellow before the usual red.
  $('boost').classList.toggle('blast', !!crash?.burst && crash.time < 0.16)
  // Lava covers the first person view itself.
  $('boost').style.opacity = crash
    ? Number(!(firstPerson && crash.burning))
    : flowFlash > 0
      ? Math.sin(Math.PI * (flowFlash / 0.78) ** 3)
      : 0
  sideWords.show(actionTime > 0 && (!surfTime || runMessage) ? action : '', actionKind)
}
