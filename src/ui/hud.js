import * as T from 'three'
import { types, powerIcon } from '../player/abilities.js'
import { mechanics } from '../core/mechanics.js'
import { HARD_FALL, OPEN_SUIT, OPEN_CHUTE } from '../player/flight-limits.js'

const $ = (id) => document.getElementById(id)

let toastTimer
export function toast(msg) {
  $('toast').textContent = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').textContent = ''), 1400)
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

const flow = $('flow')
let popup
export function hideFlow() {
  popup?.cancel()
  flow.hidden = true
}
export function showFlow(n) {
  hideFlow()
  flow.hidden = false
  flow.textContent = '×' + n + '  FLOW'
  flow.style.color = 'hsl(' + ((n * 47 + 128) % 360) + ' 100% 72%)'
  popup = flow.animate(
    [
      { opacity: 0, transform: 'translate(-50%,8px) scale(.75)' },
      { opacity: 1, transform: 'translate(-50%,-2px) scale(1.08)', offset: 0.14 },
      { opacity: 1, transform: 'translate(-50%,-5px)', offset: 0.63 },
      { opacity: 0, transform: 'translate(-50%,-18px)' },
    ],
    { duration: 950, easing: 'ease-out', fill: 'forwards' },
  )
}

export function drawPowerButton(kind, flight, auto) {
  const actionButton = $('activate')
  actionButton.hidden = !kind || !!flight || !!auto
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
    superKicked,
    park,
    armed,
    stack,
    launch,
    attempt,
    worldIndex,
    descentLabel,
    climbSite,
  },
) {
  const { mode, gate, won, ground, flight, boostJump, compact, usingPower } = context
  if (won) {
    $('practice').hidden = true
    return
  }
  const el = $('practice')
  el.classList.toggle('launch', launch)
  if (mode === 13 && nextGate > 64) {
    el.classList.add('launch')
    el.hidden = false
    el.textContent = launch
      ? armed === 'surf'
        ? 'Run to the ramp · Save Dash'
        : 'Collect purple, then gold'
      : park.flying || usingPower
        ? 'Full Dash through the violet hoop'
        : 'Ride the ramp, then Dash'
    return
  }
  if (mode === 26 && nextGate === 16 && surfTime) {
    el.hidden = false
    el.classList.add('launch')
    el.textContent = superKicked
      ? 'Land on the bridge'
      : (compact ? 'Tap Jump' : 'Press Space') + ' on the yellow wall'
    return
  }
  if (mode === 16 && nextGate > 24) {
    el.classList.add('launch')
    const key = compact ? 'Tap ≋' : 'Press Shift'
    const kick = compact ? 'Tap Jump' : 'Press Space'
    el.hidden = false
    if (!surfTime)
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
    else if (superKicked) el.textContent = 'Land on the finish bridge'
    else if (park.flying || park.tilt < 0) el.textContent = 'Ride back down and try again'
    else if (nextGate <= 36) el.textContent = 'Weave through the lake flags'
    else el.textContent = kick + ' on the yellow wall'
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
  if (mode && gate?.liftOff && boostJump && !flight) {
    el.hidden = false
    el.classList.add('launch')
    el.textContent = compact ? 'At the apex · Tap Wingsuit' : 'At the apex · Press E'
    return
  }
  if (mode && ground?.relay) {
    el.hidden = false
    el.classList.add('launch')
    const seq = ground.relay.sequence
    const lastPad = ground.order + 1 === ground.relay.order
    const complete = seq.every((move, i) => move === stack.at(-1 - i))
    el.textContent = lastPad
      ? complete
        ? ground.launch + ' · Full charge'
        : 'Pick up the earlier power first'
      : ground.launch
    return
  }
  if (mode && ground?.launch) {
    el.hidden = false
    el.classList.add('launch')
    el.textContent = ground.launch + ' · ' + (compact ? 'Hold Power' : 'Hold Shift')
    return
  }
  if (mode && (ground?.rail || ground?.railSide)) {
    el.hidden = false
    el.classList.add('launch')
    el.textContent = ground.curve
      ? 'Sprint along the curve · Hold forward'
      : 'Sprint and jump beside the mint stripe'
    return
  }
  if (mode === 5 && gate?.dive) {
    const pool = gate.pool
    el.hidden = !!flight && !pool
    el.classList.add('launch')
    el.textContent = pool
      ? 'Dive into the chequered bay'
      : compact
        ? 'Final dive · Tap Wingsuit'
        : 'Final dive · E for wingsuit'
    return
  }
  if ((mode === 27 || mode === 28) && !flight) {
    el.classList.add('launch')
    el.hidden = false
    el.textContent =
      mode === 27
        ? compact
          ? 'Jump, then tap Glider'
          : 'Jump, then Q for glider'
        : compact
          ? 'Jump, then tap Wingsuit'
          : 'Jump, then E for wingsuit'
    return
  }
  if (ground?.takeoff && !flight && mode) {
    el.classList.add('launch')
    el.hidden = false
    el.textContent = compact ? 'Wingsuit, then Glider' : 'E for suit · Q for glider'
    return
  }
  if ((mode === 14 || mode === 15) && !flight && ground) {
    el.hidden = false
    el.textContent =
      mode === 14
        ? 'Sprint beside the mint wall · Jump along it, then jump off'
        : compact
          ? 'Jump off the stripe · Wingsuit, then Glider'
          : 'Jump off the stripe · E for suit, Q for glider'
    return
  }
  if (worldIndex && (descentLabel || ground?.sailRun)) {
    el.hidden = false
    el.textContent =
      descentLabel ||
      ground.sailRun + ' · Run off the end, then ' + (compact ? 'tap Wingsuit' : 'press E')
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
export function drawTarget({ gate, pos, yaw, camera, crash, flight }) {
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
    pull = !goal.pool && !goal.hoop && flight === 'glide' && (dist < drop * 2.15 + 14 || drop < 18)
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
  if (button.title === label) return
  button.title = label
  button.setAttribute('aria-label', label)
  button.setAttribute('aria-pressed', String(on))
}

function flightHint(
  context,
  { swimming, crash, autoChute, deploy, clearance, pull, y },
  canQueue,
  safeDrop,
) {
  const { mode, gate, won, ground, flight, boostJump, compact, usingPower } = context
  if (compact || usingPower || swimming || crash || won || (mode === 5 && gate?.dive && !flight))
    return ''
  if (gate?.liftOff && boostJump) return 'E · Wingsuit at the apex'
  if (mode === 28 && !flight) return 'Jump · E for wingsuit'
  if (mode === 28 && flight === 'glide')
    return gate?.pool ? 'Dive into the water' : 'Steer through the hoops'
  if (boostJump && (canQueue || autoChute || clearance > mechanics.flight.minHeight))
    return autoChute ? 'Q · Cancel apex glider' : 'Q · Quick glider'
  if (mode === 27 && !flight) return 'Jump · Q to glide'
  const launch =
    ground &&
    (ground.takeoff ||
      (!mode && y >= 161 && !ground.sailRun && ground.gallery === undefined) ||
      ((mode === 4 || mode === 5) && ground.order % 8 === 3))
  if (launch && !ground.launch) return 'Jump · E to fly'
  if (flight === 'opening') return 'Wingsuit · ' + (OPEN_SUIT - deploy).toFixed(1) + ' s'
  if (flight === 'glide')
    return clearance <= mechanics.flight.minHeight
      ? 'E · Fold suit'
      : pull
        ? 'Q · Open glider now'
        : 'E · Fold suit    Q · Glider'
  if (flight === 'chute')
    return 'Glider · ' + (Math.ceil((OPEN_CHUTE - deploy) * 10) / 10).toFixed(1) + ' s'
  if (flight === 'land')
    return safeDrop ? 'Glider open · Q to release' : 'Glider open · Risky release'
  return !ground && clearance > mechanics.flight.minHeight ? 'E · Wingsuit    Q · Glider' : ''
}

export function drawFlight(context, state) {
  const { mode, ground, flight, boostJump } = context
  const { autoChute, vy, swimming, canFly, y, clearance, surfaceLevel, afloat, terrain } = state
  const elevated = terrain !== null
  const safeDrop = clearance < HARD_FALL || afloat
  const goalHeight = flight ? HARD_FALL : mechanics.flight.minHeight
  const gauge = $('gauge')
  const base = elevated ? terrain : y - clearance
  const value = swimming ? Math.max(0, surfaceLevel - y) : Math.max(0, y - base)
  const color =
    swimming || afloat
      ? '#62e4ff'
      : flight
        ? safeDrop
          ? '#65ffd0'
          : '#ff8757'
        : value > mechanics.flight.minHeight
          ? '#6affd9'
          : '#ffcb65'
  gauge.style.setProperty('--tint', color)
  gauge.style.setProperty('--fill', Math.min(100, (value / goalHeight) * 100) + '%')
  $('alt').textContent = (value < 100 ? value.toFixed(1) : Math.round(value)) + ' m'
  $('zone').textContent = swimming
    ? 'DEPTH'
    : afloat
      ? 'WATER'
      : flight
        ? safeDrop
          ? 'SAFE <16 m'
          : 'RISK ≥16 m'
        : 'FLY >10 m'
  $('datum').textContent = swimming || afloat ? 'SURFACE' : elevated ? 'TERRAIN' : 'GROUND'
  const suitOn = flight === 'opening' || flight === 'glide',
    chuteOn = flight === 'chute' || flight === 'land'
  const canQueue = boostJump && vy > 0 && clearance + (vy * vy) / 48 > mechanics.flight.minHeight
  const label = flightHint(context, state, canQueue, safeDrop)
  $('air').hidden = !label
  $('air').textContent = !label
    ? ''
    : label + (ground ? '' : '   ' + Math.max(0, Math.round(clearance)) + ' m')
  $('fly').hidden = mode === 27 || !canFly || (!suitOn && clearance <= mechanics.flight.minHeight)
  $('glider').hidden =
    mode === 28 ||
    !canFly ||
    (!autoChute && !canQueue && !chuteOn && clearance <= mechanics.flight.minHeight)
  flightButton($('fly'), suitOn, suitOn ? 'Fold wingsuit' : 'Wingsuit')
  flightButton(
    $('glider'),
    chuteOn || autoChute,
    chuteOn ? 'Release glider' : autoChute ? 'Cancel glider' : 'Glider',
  )
}

export function drawFeedback({ crash, flowFlash, action, actionTime, surfTime, runMessage }) {
  $('boost').classList.toggle('injured', !!crash)
  $('boost').classList.toggle('burning', !!crash?.burning)
  $('boost').style.opacity = crash
    ? 1
    : flowFlash > 0
      ? Math.sin(Math.PI * (flowFlash / 0.78) ** 3)
      : 0
  $('combo').textContent = actionTime > 0 && (!surfTime || runMessage) ? action : ''
}
