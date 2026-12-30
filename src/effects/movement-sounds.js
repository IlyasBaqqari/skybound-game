import * as T from 'three'
import { RUN, WALK } from '../player/speeds.js'
import { hold, play } from './sound.js'

const clamp = T.MathUtils.clamp

// What each kind of platform sounds like underfoot. Plain decks are wood.
const STONE = ['rock', 'stone', 'alpine', 'ruin', 'masonry', 'house', 'roof', 'arch', 'portal'],
  GRASS = ['tree', 'bush', 'mushroom', 'field']
// Landing harder than this, from 0 to 1, gets the heavy sound.
const HARD = 0.7
// Anything lighter is a small step down, which the next footstep covers.
const SOFT = 0.15
// Wind starts just above a run and is at its loudest here.
const FAST = 42

// Watches the runner once a frame and sounds what changed. Things that happen at a single
// place in the code, such as a jump, are played from there instead.
export function createMovementSounds({
  player,
  pos,
  powerState,
  abilities,
  transition,
  fieldFloor,
  groundTint,
}) {
  const tint = new T.Color()
  let was = null

  // Which foot is down changes at each footfall, as `footfall` in gait.js counts them.
  const stride = () => Math.floor(player.phase / Math.PI - 0.72)
  const look = () => ({
    spawns: transition.spawns,
    ground: !!player.ground,
    flight: player.flight,
    prepared: player.prepared,
    swimming: player.swimming,
    climb: !!player.climb,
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
    if (ground === fieldFloor && !ground.piece) {
      const { r, g, b } = groundTint(pos.x, pos.z, tint)
      return g > r ? 'step_grass' : r > b * 1.35 ? 'step_sand' : 'step_stone'
    }
    if (STONE.includes(ground.kind)) return 'step_stone'
    return GRASS.includes(ground.kind) ? 'step_grass' : 'step_wood'
  }

  function flightSounds(now) {
    if (now.flight !== was.flight) {
      if (now.flight === 'opening') play('suit_open')
      else if (now.flight === 'chute') play(player.dome ? 'chute_open' : 'glider_open')
      else if (!now.flight && !now.swimming) play('gear_close')
    } else if (now.prepared !== was.prepared && !now.flight)
      play(now.prepared ? 'suit_ready' : 'gear_close')
  }

  function waterSounds(now) {
    if (now.swimming && !was.swimming) play('splash', { gain: 0.35 + 0.65 * player.impact })
    else if (!now.swimming && was.swimming && player.takeoff?.breach) play('surface')
    else if (now.swimming && now.stride !== was.stride)
      play('stroke', { gain: 0.45 + 0.55 * clamp(player.stroke, 0, 1) })
  }

  function footSounds(now, speed) {
    if (!now.ground || now.swimming || now.climb) return
    if (!was.ground) {
      const { impact } = player
      if (impact < SOFT) return
      play(impact > HARD ? 'land_hard' : 'land_soft', { gain: 0.5 + 0.5 * impact })
      play(underfoot(), { gain: 0.6 + 0.4 * impact })
    } else if (now.stride !== was.stride && speed > 1 && !now.surfing && !player.sliding)
      play(underfoot(), { gain: clamp(0.45 + (0.55 * speed) / RUN, 0, 1) })
  }

  function powerSounds(now) {
    if (now.surfing !== was.surfing) play(now.surfing ? 'run_start' : 'run_end')
    if (now.full && !was.full) play('flow_full')
    if (!now.flow && was.flow) play('flow_end')
    if (now.banked && !was.banked) play('jump_banked')
  }

  function loops(now, speed) {
    const { hover, airCharge, flowTime } = powerState
    const rush = clamp((Math.hypot(speed, player.vy) - RUN) / (FAST - RUN), 0, 1)
    if (rush) hold('wind', rush, 0.85 + 0.35 * rush)
    if (now.runTime > was.runTime && !now.ground) hold('wall_run')
    if (player.sliding && now.ground)
      hold('slide', clamp(speed / WALK, 0, 1), clamp(0.8 + speed / 60, 0.8, 1.3))
    if (now.surfing) hold('super_run', now.ground ? 1 : 0.5)
    if (hover || airCharge) hold('charge', 1, 1 + 0.5 * abilities.fraction)
    if (flowTime > 0) hold('flow_hum')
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
