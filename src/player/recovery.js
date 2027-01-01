import { OPEN_SUIT, OPEN_CHUTE, hardFall } from './flight-limits.js'
import { hideFlow } from '../ui/flow-text.js'
import { createRagdoll, HIP_HEIGHT } from './ragdoll.js'
import { mechanics } from '../core/mechanics.js'
import { play } from '../effects/sound.js'
import * as T from 'three'

// How much harder than the gentlest crash a fall sounds, as multiples of the drop that causes one.
// It's all there by `full`, and a longer fall moves more ground from `deep` to `deepest`.
const CRASH = { full: 3, deep: 1.5, deepest: 5 }

export function createRecovery({
  player,
  suit,
  canopy,
  dome,
  ready,
  spread,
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
}) {
  const { body, limbs, runner } = avatar
  const { below } = collision
  const ragdoll = createRagdoll({ avatar, pos, collision, surface, water, onSplash: spray.impact }),
    hit = new T.Vector3()
  const { peakX, peakZ } = mountain

  // A landing keeps the wingsuit readied. Crashes and respawns pack it away.
  function clearFlight(keepReady = false) {
    player.flight = ''
    player.deploy = 0
    player.lean = player.steep = player.bank = player.bankRate = 0
    player.dome = false
    player.prepared = keepReady && player.prepared
    ready.visible = player.prepared
    suit.visible = canopy.visible = dome.visible = false
    body.visible = true
    body.position.set(0, 0, 0)
    body.rotation.set(0, 0, 0)
    body.scale.setScalar(1)
    for (const { leg, arm } of limbs) {
      leg.rotation.set(0, 0, 0)
      arm.rotation.set(0, 0, 0)
    }
  }

  function nearSummit(x, z) {
    if (region.file)
      return !!race.summitSave && Math.hypot(x - race.summitSave.x, z - race.summitSave.z) < 130
    return region.isles
      ? Math.hypot(x + 276, z + 278) < 136
      : region.rift
        ? Math.hypot(x, z) < 116
        : Math.hypot(x - peakX, z - peakZ) < 144
  }

  // `drop` is how far they fell, in metres.
  function hitGround(drop) {
    const over = drop / hardFall(powerState),
      weight = T.MathUtils.smoothstep(over, 1, CRASH.full),
      deep = T.MathUtils.smoothstep(over, CRASH.deep, CRASH.deepest)
    play('crash', { gain: 0.5 + 0.5 * weight, rate: 1.08 - 0.13 * weight })
    if (deep) play('crash_deep', { gain: 0.25 + 0.75 * deep })
  }

  // Falls tumble, lava sinks, and a Super Run into a wall goes off like a bomb.
  function wreck(cause = 'fall', facing = null) {
    if (race.won) return
    const burning = cause === 'lava',
      burst = cause === 'wall'
    player.chain = abilities.points = 0
    calmFlow()
    park.reset()
    powerState.hover = powerState.powerHold = null
    powerState.hoverSpent = abilities.lent = false
    powerState.airCharge = powerState.leap = false
    powerState.banked = 0
    powerState.dash = null
    powerState.boostJump = powerState.autoChute = false
    hideFlow()
    if (!burst) ragdoll.start(hit.set(player.vx, burning ? 0 : player.vy, player.vz))
    clearFlight()
    resetInput()
    // An explosion goes off away from the wall, over whatever they were standing on.
    const out = facing ?? new T.Vector3(-player.vx, 0, -player.vz).normalize(),
      floor = below()
    player.ground = null
    player.crash = { time: 0, burning, burst, out, floor }
    if (!burst) ragdoll.pose()
    if (burst) body.visible = false
    if (burning || burst) play(burning ? 'lava' : 'blast')
    else hitGround(player.apex - floor)
    player.vx = player.vy = player.vz = 0
    effects.flowFlash = powerState.surfTime = 0
    feedback(burning ? 'Lava' : burst ? 'Wall hit' : 'Hard landing', 1.45)
  }

  // Long enough to see the wall, the blast and the fires it leaves behind.
  const BLAST = 2.2

  // How far lava takes them down, and over how long.
  const LAVA = { depth: 1.58, time: 1.91, over: 2.02 }

  function tumble(dt) {
    const { crash } = player
    crash.time += dt
    if (crash.burst) {
      if (crash.time > BLAST) transition.wipe = dt
      return
    }
    const sunk = crash.burning
      ? crash.floor - LAVA.depth * T.MathUtils.smoothstep(crash.time, 0.12, LAVA.time)
      : null
    ragdoll.step(dt, sunk)
    const { least, most, still, water: pool } = mechanics.falling.tumble,
      soaked = ragdoll.soaked(),
      dips = soaked ? water.waterAt(pos.x, pos.z) - mechanics.camera.dips : -Infinity
    if (!crash.burning) {
      // The camera and the shadow go with them, and back up if they float.
      ragdoll.hips(hit)
      pos.x = hit.x
      pos.z = hit.z
      pos.y = soaked ? hit.y : T.MathUtils.clamp(pos.y, hit.y - HIP_HEIGHT, hit.y)
    }
    ragdoll.pose()
    player.camY = T.MathUtils.damp(player.camY, Math.max(pos.y, dips), 10, dt)
    const settled = crash.time > least && ragdoll.speed(dt) < still,
      over = crash.burning
        ? crash.time > LAVA.over
        : soaked
          ? soaked > pool.afloat
          : settled || crash.time > most
    if (over) transition.wipe = dt
  }

  function calmFlow() {
    powerState.flowTime = 0
    powerState.floating = powerState.coasting = powerState.dashCarry = abilities.flowing = false
  }

  // Pass true when the player failed, rather than asked. Failing empties Flow.
  function requestRespawn(failed) {
    if (transition.wipe || player.crash || race.won) return
    transition.failed = failed === true
    if (transition.failed) abilities.points = 0
    transition.wipe = 1 / 120
  }

  // Out of the bottom of a world with nothing under it. It counts as a fall, not a crash,
  // and ends where they last stood.
  function fallAway() {
    if (transition.wipe || player.crash || race.won) return
    notice('Fell too far', 1.2)
    requestRespawn(true)
    transition.fell = true
  }

  function spawn(afterCrash = false) {
    transition.fell = transition.failed = false
    effects.victoryLeft = 0
    spray.clear()
    takeoff.clear()
    collect.clear()
    calmFlow()
    chase.bankPitch = 0
    park.reset()
    powerState.grade = powerState.tip.pitch = powerState.tip.roll = 0
    player.leap = player.soar = null
    player.placed = true
    // Settles every spring, so nothing of the last lean carries over.
    avatar.articulate(0, { limp: true })
    abilities.flash = 0
    chargeFX.reset()
    powerState.hover = powerState.powerHold = null
    powerState.hoverSpent = abilities.lent = false
    powerState.airCharge = powerState.leap = false
    powerState.banked = 0
    powerState.deferredRelease = false
    powerState.dash = null
    powerState.boostJump = powerState.autoChute = false
    abilities.charge = null
    abilities.loseBorrow()
    if (abilities.inLevel) abilities.clear()
    // A world's essential ones are ready again too, so a missed jump can be retried at once. One
    // whose power is still held stays away.
    for (const p of abilities.items)
      if (abilities.inLevel || p.essential) {
        p.cooldown = 0
        p.claimed = false
      }
    transition.wipe = 0
    transition.spawns = (transition.spawns ?? 0) + 1
    transition.returning = false
    player.pivot = null
    controls.lastForward = null
    controls.sprintKey = ''
    // A route checkpoint keeps the run going after a fall.
    const kept = !session.mode && trials.attempt?.saved ? trials.attempt : null
    if (kept) kept.next = kept.saved.next
    trials.attempt = kept
    trials.practiceGate = null
    player.swimming = player.cutAway = false
    clearFlight()
    // A run that ends in a wall goes back to where it began.
    const rerun = player.crash?.burst && !session.mode && !region.level ? powerState.runStart : null
    powerState.runStart = null
    player.crash = null
    effects.flowFlash = effects.approach = powerState.surfTime = 0
    tide.clearTrail()

    player.pace = 0
    hideFlow()
    player.climb = player.wall = null
    player.runTime = player.edgeTime = player.kickLock = effects.actionTime = 0
    player.chain = player.impact = player.wallTime = 0
    player.contact = 1
    player.kicked = player.sliding = player.slipping = player.repelled = false
    player.wedge = player.slopeKick = null
    player.loose = player.slidePose = player.climbing = 0
    const p = rerun
      ? rerun
      : kept
        ? kept.saved.point
        : afterCrash && !session.mode && race.summitSave && nearSummit(pos.x, pos.z)
          ? race.summitSave
          : afterCrash && !session.mode && !region.level && player.safe
            ? player.safe
            : race.checkpoint
    if (session.mode) {
      race.nextGate = gateAfter(race.checkpoint.order || 0)
      for (const p of route) if (p.airLine) p.airIndex = 0
    }
    if (p.kind === 'portal' || p.surface?.kind === 'portal') portal.suppressUntilExit()
    const heading =
      session.mode || p.kind === 'portal' || p.facing || rerun
        ? p.heading || 0
        : p === race.start
          ? 0
          : player.yaw
    pos.set(p.x, p.y, p.z + (p === race.start && !p.facing && !region.worldIndex ? 1.25 : 0))
    if (region.worldIndex) trials.descent.settle(pos)
    player.camY = p.y
    player.apex = pos.y
    player.ground = p.surface || p
    player.safe = { x: pos.x, y: pos.y, z: pos.z, surface: player.ground }
    player.vx = player.vz = player.vy = player.buffer = 0
    player.yaw = runner.rotation.y = heading
    player.pitch = 0.225
    player.grace = 0.11
    if (p.hoop) {
      player.ground = null
      player.grace = 0
      if (session.mode === 27) {
        canopy.visible = true
        canopy.scale.setScalar(1)
        player.flight = 'land'
        player.deploy = OPEN_CHUTE
        player.vy = -3
        player.vx = -7 * Math.sin(player.yaw)
        player.vz = -7 * Math.cos(player.yaw)
        return
      }
      player.flight = 'glide'
      player.deploy = OPEN_SUIT
      player.prepared = suit.visible = true
      spread(1)
      const { wingsuitSpeed, wingsuitSink } = mechanics.flight
      player.vx = -wingsuitSpeed * Math.sin(player.yaw)
      player.vz = -wingsuitSpeed * Math.cos(player.yaw)
      player.vy = -wingsuitSink
    }
  }
  return { clearFlight, nearSummit, wreck, tumble, requestRespawn, fallAway, spawn }
}
