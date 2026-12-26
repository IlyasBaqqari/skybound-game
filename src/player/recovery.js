import { OPEN_SUIT, OPEN_CHUTE } from './flight-limits.js'
import { hideFlow } from '../ui/hud.js'
import { mechanics } from '../core/mechanics.js'
import { chime } from '../effects/sound.js'
import * as T from 'three'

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
}) {
  const { body, limbs, runner } = avatar
  const { peakX, peakZ } = mountain

  // A landing keeps the wingsuit readied. Crashes and respawns pack it away.
  function clearFlight(keepReady = false) {
    player.flight = ''
    player.deploy = 0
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
  // Verlet particles for pelvis, head, hands and feet, constrained to the torso.

  // Falls tumble, lava sinks, and a Super Run into a wall goes up in flames.
  function wreck(cause = 'fall') {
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
    const speed = Math.hypot(player.vx, player.vz)
    clearFlight()
    resetInput()
    player.ground = null
    const nodes = [
      [0, 0.7, 0],
      [0, 1.75, 0],
      [-0.65, 1, 0],
      [0.65, 1, 0],
      [-0.23, 0.12, 0],
      [0.23, 0.12, 0],
    ].map(([x, y, z], i) => {
      const p = new T.Vector3(x, y, z)
      const v = new T.Vector3((i % 2 ? 1 : -1) * 1.5, 1.5 + i * 0.3, -(speed * 0.14 + y * 2))
      return { p, old: p.clone().addScaledVector(v, -1 / 120) }
    })
    player.crash = { nodes, time: 0, burning, burst }
    if (burst) {
      body.visible = false
      chargeFX.fire('surf', 1)
      chime(196, 131, 98)
    }
    player.vx = player.vy = player.vz = 0
    effects.flowFlash = powerState.surfTime = 0
    feedback(burning ? 'Lava' : burst ? 'Wall hit' : 'Hard landing', 1.45)
  }

  // Long enough to see the wall, the blast and where it happened.
  const BLAST = 1.35

  function tumble(dt) {
    const { nodes } = player.crash
    if (player.crash.burst) {
      player.crash.time += dt
      if (player.crash.time > BLAST) transition.wipe = dt
      return
    }
    for (const { p, old } of nodes) {
      const delta = p.clone().sub(old).multiplyScalar(0.99)
      old.copy(p)
      p.add(delta)
      p.y -= mechanics.gravity.normal * dt * dt
    }
    for (let i = 0; i < 6; i++) {
      for (const [a, b, length] of [
        [0, 1, 1.05],
        [1, 2, 0.94],
        [1, 3, 0.94],
        [0, 2, 0.84],
        [0, 3, 0.84],
        [0, 4, 0.68],
        [0, 5, 0.68],
        [4, 5, 0.52],
        [2, 3, 1.28],
      ]) {
        const u = nodes[a].p,
          v = nodes[b].p,
          d = v.clone().sub(u)
        d.multiplyScalar(0.5 * (1 - length / Math.max(0.001, d.length())))
        u.add(d)
        v.sub(d)
      }
      nodes.forEach(({ p, old }, j) => {
        const min = j < 2 ? 0.32 : 0.12
        if (p.y < min) {
          p.y = min
          old.x += (p.x - old.x) * 0.18
          old.z += (p.z - old.z) * 0.18
        }
      })
    }
    const up = nodes[1].p.clone().sub(nodes[0].p).normalize()
    body.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), up)
    body.position.copy(nodes[0].p).addScaledVector(up, -0.7)
    const inv = body.quaternion.clone().invert()
    limbs.forEach(({ arm, leg }, i) => {
      for (const [joint, end] of [
        [arm, i + 2],
        [leg, i + 4],
      ]) {
        const dir = nodes[end].p
          .clone()
          .sub(body.position)
          .applyQuaternion(inv)
          .sub(joint.position)
          .normalize()
        joint.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), dir)
      }
    })
    player.camY = T.MathUtils.damp(player.camY, pos.y, 10, dt)
    player.crash.time += dt
    if (player.crash.burning)
      body.position.y -= 1.58 * T.MathUtils.smoothstep(player.crash.time, 0.12, 1.91)
    if (player.crash.time > (player.crash.burning ? 2.02 : 0.95)) transition.wipe = dt
  }

  function calmFlow() {
    powerState.flowTime = 0
    powerState.floating = powerState.coasting = powerState.dashCarry = abilities.flowing = false
  }

  // Pass true when the player failed, rather than asked. Failing empties Flow.
  function requestRespawn(failed) {
    if (transition.wipe || player.crash || race.won) return
    if (failed === true) abilities.points = 0
    transition.wipe = 1 / 120
  }

  function spawn(afterCrash = false) {
    effects.victoryLeft = 0
    spray.clear()
    calmFlow()
    chase.bankPitch = 0
    park.reset()
    powerState.grade = 0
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
    abilities.auto = null
    if (session.mode) {
      abilities.stack.length = 0
      for (const p of abilities.items) {
        p.cooldown = 0
        p.claimed = false
      }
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
    player.kicked = false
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
      race.nextGate = (race.checkpoint.order || 0) + 4
      for (const p of route) if (p.airLine) p.airIndex = 0
    }
    if (p.kind === 'portal' || p.surface?.kind === 'portal') portal.suppressUntilExit()
    for (const item of abilities.items) item.receive = false
    const heading =
      session.mode || p.kind === 'portal' || p.facing || rerun
        ? p.heading || 0
        : p === race.start
          ? 0
          : player.yaw
    pos.set(p.x, p.y, p.z + (p === race.start && !p.facing && !region.worldIndex ? 1.25 : 0))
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
      player.vx = -25 * Math.sin(player.yaw)
      player.vz = -25 * Math.cos(player.yaw)
      player.vy = -7
    }
  }
  return { clearFlight, nearSummit, wreck, tumble, requestRespawn, spawn }
}
