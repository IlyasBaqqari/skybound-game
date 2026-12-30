import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { RUN, WALK } from '../player/speeds.js'
import { hold, play, stop } from './sound.js'

const { clamp, smoothstep } = T.MathUtils

// What each kind of platform sounds like underfoot. Plain decks are wood.
const STONE = ['rock', 'stone', 'alpine', 'ruin', 'masonry', 'house', 'roof', 'arch', 'portal'],
  GRASS = ['tree', 'bush', 'mushroom', 'field']
// How fast they were falling, in metres a second. An ordinary jump lands at about 10.
// Anything under `step` is a small step down, which the next footstep covers. The weight of a
// long fall comes in from `heavy` and is all there at `full`.
const LANDING = { step: 3, heavy: 13, full: 26 }
// The same for water. Slower than `medium` is a hop in, and `deep` is a plunge from up high.
const WATER = { hop: 9, medium: 13, deep: 22 }
// Falling in faster than this takes them under, and they come up again.
const UNDER = 4
// How loud each footfall is in a Super Run, as there are about eleven a second.
const SPRINT = 0.7
// Wind starts just above a run and is at its loudest here.
const FAST = 42
// How slowly a power's own noise dies away once it's over.
const EASE = 0.3

// Watches the runner once a frame and sounds what changed. Things that happen at a single
// place in the code, such as a jump, are played from there instead.
export function createMovementSounds({
  player,
  pos,
  powerState,
  abilities,
  transition,
  fieldFloor,
  seaFloor,
  groundTint,
  water,
}) {
  const tint = new T.Color()
  let was = null,
    // They went in hard enough to go under, and haven't come up yet.
    plunged = false,
    // How fast they went in.
    sank = 0

  // Which foot is down changes at each footfall, as `footfall` in gait.js counts them.
  const stride = () => Math.floor(player.phase / Math.PI - 0.72)
  const look = () => ({
    spawns: transition.spawns,
    ground: !!player.ground,
    flight: player.flight,
    prepared: player.prepared,
    swimming: player.swimming,
    climb: !!player.climb,
    turning: !!player.pivot,
    falling: Math.max(0, -player.vy),
    runTime: player.runTime,
    stride: stride(),
    surfing: powerState.surfTime > 0,
    flow: powerState.flowTime > 0,
    full: abilities.full,
    banked: powerState.banked > 0,
  })

  // Open ground is told apart by its colour, so painted ground sounds right too.
  function underfoot() {
    const { ground } = player
    // Only a Super Run stands on the sea.
    if (ground === seaFloor) return 'water'
    if (ground === fieldFloor && !ground.piece) {
      const { x, y, z } = pos
      if (water.wet(x, z) && water.waterAt(x, z) - y > 0.03) return 'water'
      const { r, g, b } = groundTint(x, z, tint)
      if (Math.min(r, g, b) > 0.6 && b >= r) return 'snow'
      return g > r ? 'grass' : r > b * 1.35 ? 'sand' : 'stone'
    }
    if (STONE.includes(ground.kind)) return 'stone'
    return GRASS.includes(ground.kind) ? 'grass' : 'wood'
  }

  function flightSounds(now) {
    if (now.flight !== was.flight) {
      if (now.flight === 'opening') play('suit_open')
      else if (now.flight === 'chute') play(player.dome ? 'chute_open' : 'glider_open')
      else if (!now.flight && !now.swimming) play('gear_close')
    } else if (now.prepared !== was.prepared && !now.flight)
      play(now.prepared ? 'suit_ready' : 'gear_close')
  }

  function splash(falling) {
    if (falling > WATER.deep) play('splash_deep')
    else if (falling > WATER.medium)
      play('splash_medium', { gain: 0.6 + 0.4 * smoothstep(falling, WATER.medium, WATER.deep) })
    else play('splash_small', { gain: 0.35 + 0.65 * smoothstep(falling, 0, WATER.hop) })
  }

  function waterSounds(now) {
    if (now.swimming && !was.swimming) {
      splash(was.falling)
      plunged = was.falling > UNDER
      sank = was.falling
    } else if (!now.swimming) {
      plunged = false
      // Leaping out throws up more water than walking out of it.
      if (was.swimming) play('surface', { gain: player.vy > 2 ? 1 : 0.45 })
    } else if (plunged && player.vy > 0 && player.under < 0.4) {
      plunged = false
      play('emerge', { gain: 0.6 + 0.4 * smoothstep(sank, UNDER, WATER.deep) })
    } else if (now.stride !== was.stride && player.under < 0.6)
      play('stroke', { gain: 0.4 + 0.6 * clamp(player.stroke, 0, 1) })
  }

  function footSounds(now, speed) {
    if (now.swimming || now.climb) return
    const stepped = now.stride !== was.stride
    if (!now.ground) {
      if (stepped && now.runTime > was.runTime) play('wall_step')
      return
    }
    if (was.ground && now.turning && !was.turning) return play('skid')
    const { falling } = was
    if (was.ground ? !stepped : falling < LANDING.step) return
    const surface = underfoot()
    if (!was.ground) {
      const weight = smoothstep(falling, LANDING.heavy, LANDING.full)
      if (surface === 'water' && now.surfing)
        play('run_splash', { gain: clamp(0.35 + falling / 25, 0, 1) })
      else if (surface === 'water') splash(falling)
      else play('land_' + surface, { gain: clamp(0.3 + falling / 25, 0, 1) })
      if (weight > 0.05) play('land_heavy', { gain: 0.25 + 0.75 * weight })
    } else if (now.surfing)
      play(surface === 'water' ? 'run_skim' : 'step_' + surface, { gain: SPRINT })
    else if (speed > 1 && !player.sliding)
      play('step_' + surface, { gain: clamp(0.4 + (0.6 * speed) / RUN, 0, 1) })
  }

  function powerSounds(now) {
    if (!now.surfing && was.surfing) play('run_end')
    if (now.full && !was.full) play('flow_full')
    if (!now.flow && was.flow) play('flow_end')
    if (now.banked && !was.banked) play('jump_banked')
  }

  // The air over whatever is holding them up. Faster air is louder and higher, and leaning into
  // a turn loads the cloth. A paraglider is quiet until it's tipped forward.
  function airborne({ flight }) {
    const speed = Math.hypot(player.vx, player.vy, player.vz),
      load = 0.12 * Math.min(1, Math.abs(player.bank))
    if (flight === 'opening' || flight === 'glide') {
      const rush = clamp(speed / FAST, 0, 1)
      hold('wingsuit', 0.35 + 0.65 * rush, 0.8 + 0.35 * rush + load)
    } else if (flight === 'land') {
      const dive = clamp(-player.lean, 0, 1)
      if (player.dome) hold('parachute', clamp(0.55 + speed / 40, 0, 1), 0.92 + load)
      else hold('glider', 0.28 + 0.67 * dive, 0.84 + 0.1 * dive + load)
    }
  }

  function loops(now, speed) {
    const { hover, airCharge, banked, flowTime } = powerState
    const rush = clamp((Math.hypot(speed, player.vy) - RUN) / (FAST - RUN), 0, 1)
    if (now.flight) airborne(now)
    else if (rush) hold('wind', rush, 0.85 + 0.35 * rush)
    if (player.sliding && now.ground)
      hold('slide', clamp(speed / WALK, 0, 1), clamp(0.8 + speed / 60, 0.8, 1.3))
    if (now.surfing) {
      hold('super_run', now.ground ? 1 : 0.5, 1, EASE)
      if (now.ground && underfoot() === 'water') hold('run_spray', 1, 1, EASE)
    }
    const winding = (hover || airCharge) && (abilities.armed === 'dash' ? 'charge_dash' : 'charge')
    for (const id of ['charge', 'charge_dash'])
      if (id === winding)
        hold(id, 0.35 + 0.65 * abilities.fraction, 0.75 + 0.95 * abilities.fraction)
      else stop(id)
    // A saved jump sinks away as its time runs out.
    if (banked) {
      const left = clamp(banked / mechanics.superJump.bankTime, 0, 1)
      hold('jump_held', 0.3 + 0.7 * left, 0.8 + 0.2 * left)
    }
    if (flowTime > 0) hold('flow_hum', 1, 1, 0.45)
  }

  return function step() {
    const now = look()
    // Coming back from a crash or into a new world isn't a change to sound.
    if (was && was.spawns === now.spawns && !player.crash) {
      const speed = Math.hypot(player.vx, player.vz)
      flightSounds(now)
      waterSounds(now)
      footSounds(now, speed)
      if (now.climb && !was.climb) play('vault')
      powerSounds(now)
      loops(now, speed)
    }
    was = now
  }
}
