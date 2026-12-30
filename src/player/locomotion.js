import { createSteering } from './steering.js'
import { createJumps } from './jumps.js'
import { createWalls } from './walls.js'
import { mechanics } from '../core/mechanics.js'
import { over } from '../core/angled-shapes.js'
import { curves, contactCurve, slideCurve } from '../core/curves.js'
import { lavaLevel } from '../worlds/shared/lava.js'
import { gravityFor, hardFall } from './flight-limits.js'
import { toast } from '../ui/hud.js'
import { footfall } from './gait.js'
import { play } from '../effects/sound.js'
import * as T from 'three'

// How the body swings out from a wall as a wall run starts and ends.
const wallSpring = { stiff: 320, loose: 28, plant: 0.13 }

export function createLocomotion({
  actor,
  input,
  progress,
  signals,
  recovery,
  terrain,
  practiceRuns,
  pickupSystem,
  stepSpecial,
  surf,
  sliding,
  landing,
  turn,
  collision,
  gates,
  splash,
}) {
  const { player, avatar, pos, powerState, abilities } = actor
  const { keys, controls, autoAdvancing } = input
  const { race, session } = progress
  const { feedback, effects } = signals
  const { mountain, region, water, park, surface, seaFloor, fieldFloor } = terrain
  const { trials } = practiceRuns
  const { pickups, collectRings } = pickupSystem
  const { tumble, wreck } = recovery
  const { mountainPath, highlandDetail } = mountain
  const { mantle, finishLanding } = landing
  const {
    edgeReady,
    nearbyWall,
    HEAD_HEIGHT,
    baseAt,
    readGround,
    slopeStarts,
    gradient,
    meetRoof,
    STEP_HEIGHT,
    move,
    localPlatforms,
    inside,
    canStep,
    below,
    canRespawnHere,
    openLand,
    vaultRoom,
  } = collision
  const { height } = surface
  const { wet, waterAt, deepWater } = water
  const { gateLanding } = gates
  const { runner, body, poses } = avatar

  const { updatePace, steerInAir, steerOnGround, steerSurf } = createSteering({
    player,
    powerState,
  })
  const { groundJump, slopeJump } = createJumps({
    actor,
    progress,
    practiceRuns,
    feedback,
    terrain,
  })
  const { tryVault, runBend, runWall, wallKick } = createWalls({ actor, signals, vaultRoom })
  const {
    checkFooting,
    slide,
    slipDown,
    loseGrip,
    holdAtBank,
    clearFace,
    kickOff,
    holdKick,
    softLanding,
    poseSlide,
  } = sliding

  function updateRuns(dt) {
    if (!session.mode && race.summitStage < mountainPath.length) {
      const p = mountainPath[race.summitStage]
      if (pos.distanceTo(new T.Vector3(p.x, p.y, p.z)) < (region.rift ? 5.4 : 7.5)) {
        race.summitStage++
        race.summitSave = race.checkpoint = p
        play('checkpoint')
        toast(p.name + '  ' + race.summitStage + ' / 5')
      }
    }
    if (trials.attempt) {
      const q = trials.attempt.run.points[trials.attempt.next]
      if (!trials.attempt.level && Math.hypot(pos.x - q.x, pos.z - q.z) > (q.wave ? 60 : 47))
        trials.attempt = null
      else trials.attempt.time += dt
    }
  }
  function updateSafeGround() {
    if (player.ground) {
      player.apex = pos.y
      if (!session.mode && canRespawnHere()) {
        const p = player.ground
        if (
          p === fieldFloor ||
          (p.faces && over(p, pos.x, pos.z, -0.14)) ||
          (!p.faces &&
            Math.abs(pos.x - p.x) < p.w / 2 - 0.14 &&
            Math.abs(pos.z - p.z) < p.d / 2 - 0.14)
        )
          player.safe = { x: pos.x, y: pos.y, z: pos.z, surface: p }
      }
      // Landing at speed on the way down a hill is part of the run, not a fall.
    } else player.apex = powerState.leap ? pos.y : Math.max(player.apex, pos.y)
  }
  function projectStride(dt, follow, lastX, lastZ) {
    let stride = dt
    const distance = Math.hypot(player.vx, player.vz) * dt
    if (follow && distance > 0.001) {
      const x = lastX + player.vx * dt,
        z = lastZ + player.vz * dt
      const y = wet(x, z) ? waterAt(x, z) : height(x, z)
      const startY = player.ground === seaFloor ? player.ground.y : height(lastX, lastZ)
      const slope = (y - startY) / distance
      if (Math.abs(slope) <= mechanics.superRun.climbLimit) stride /= Math.hypot(1, slope)
    }
    return stride
  }
  // Any solid wall ends a Super Run in an explosion, however slight the touch.
  function hitWall(axis, delta = 0, way = null) {
    if (!powerState.surfTime || player.crash || player.flight || race.won) return false
    const out = new T.Vector3()
    if (way) out.set(way.x, 0, way.z)
    else if (axis) out[axis] = -Math.sign(delta)
    wreck('wall', axis || way ? out : undefined)
    return true
  }
  collision.hooks.impact = hitWall
  function tickFlow(dt) {
    if (player.ground || player.swimming || player.flight)
      powerState.floating = powerState.coasting = false
    if (powerState.flowTime) {
      powerState.flowTime = Math.max(0, powerState.flowTime - dt)
      // Running out in the air keeps the light gravity until landing.
      // A charge held on the ground doesn't count as the air.
      if (!player.ground && !powerState.hover?.from && !player.swimming && !player.flight)
        powerState.floating = true
    }
    abilities.flowing = powerState.flowTime > 0 || powerState.floating
  }
  function fadeDashSpeed(dt) {
    if (!powerState.dashCarry) return
    const speed = Math.hypot(player.vx, player.vz),
      { run } = mechanics.movement
    if (speed <= run + 0.1) {
      powerState.dashCarry = false
      return
    }
    const next = run + (speed - run) * Math.exp(-mechanics.superDash.exitFade * dt)
    player.vx *= next / speed
    player.vz *= next / speed
  }
  // Seconds of run used per metre climbed. Hills burn through it at badge level I.
  function climbDrain(slope) {
    const { climbDrain, hillDrain, steepGrade } = mechanics.superRun
    if (abilities.level('surf') > 1) return climbDrain
    return T.MathUtils.lerp(climbDrain, hillDrain, T.MathUtils.smoothstep(slope, 0.35, steepGrade))
  }
  function stopAtCliff(lastX, lastY, lastZ) {
    // Check beyond this physics tick so a steep hillside cannot become
    // an endless succession of tiny steps.
    const dist = Math.max(0.001, Math.hypot(pos.x - lastX, pos.z - lastZ))
    const lowLip =
      player.ground &&
      player.vy <= 0 &&
      fieldFloor.y - lastY <= STEP_HEIGHT &&
      height(pos.x + ((pos.x - lastX) * 0.85) / dist, pos.z + ((pos.z - lastZ) * 0.85) / dist) <=
        lastY + STEP_HEIGHT
    if (!lowLip) {
      // Running up a hill that gets too steep is a loss of grip, not a collision.
      const climbing = powerState.surfTime > 0 && player.climbing > 0
      if (!climbing && hitWall()) return
      pos.x = lastX
      pos.z = lastZ
      player.vx = player.vz = 0
      fieldFloor.y = height(lastX, lastZ)
      if (climbing) loseGrip()
    }
  }
  function canWalkOnto(p, lastY) {
    return (
      player.ground &&
      player.vy <= 0 &&
      ((p.road && Math.abs(lastY - p.y) < 0.55) || (p.y > lastY && canStep(p, lastY))) &&
      fieldFloor.y <= p.y + 0.02
    )
  }
  function checkCeiling(p, lastY) {
    const base = baseAt(p, pos)
    if (base !== undefined && lastY + HEAD_HEIGHT <= base && pos.y + HEAD_HEIGHT > base) {
      pos.y = base - HEAD_HEIGHT
      player.vy = 0
    }
  }

  // What a jump gains from running up a sloping piece. Without it the slope rises to meet the
  // runner about as fast as they leave it.
  function liftFromSlope() {
    const { piece } = fieldFloor
    if (!piece || player.ground !== fieldFloor || powerState.surfTime) return 0
    const [x, z] = gradient(0.3),
      { slopeCarry, slopeLift, slopeFade } = mechanics.jump,
      climb = Math.min(x * player.vx + z * player.vz, (piece.y - pos.y) / slopeFade)
    return T.MathUtils.clamp(climb * slopeCarry, 0, slopeLift)
  }
  function platformFloor(lastY) {
    let floor = null
    for (const p of localPlatforms()) {
      if (!inside(p)) continue
      checkCeiling(p, lastY)
      // A sloping top is ground, like a hill.
      if (p.sloped) continue
      if ((canWalkOnto(p, lastY) || (lastY >= p.y && pos.y <= p.y)) && (!floor || p.y > floor.y))
        floor = p
    }
    return floor
  }
  // How alarming a fall is, from 0 to 1. It stirs a few metres before the drop is
  // too far to land safely, then takes over. Any water catches a Super Run, and
  // deep water catches everyone. Above a half-pipe the ramp can still catch the
  // runner, so nothing stirs until they drop below its lip.
  function alarm() {
    const past = fallen() - hardFall(powerState)
    return past < -5 ? 0 : past < 0 ? 0.4 * (1 + past / 5) : 1
  }
  // How far this fall has gone so far, or nothing if whatever's below would soften it.
  function fallen() {
    if (player.ground || player.vy >= 0 || !mechanics.falling.canCrash) return 0
    if (powerState.airCharge || player.wallTime > 0 || park.flying || softLanding()) return 0
    const caught = powerState.surfTime > 0 ? wet(pos.x, pos.z) : deepWater(pos.x, pos.z)
    return caught && below() <= waterAt(pos.x, pos.z) ? 0 : player.apex - pos.y
  }
  // The whole drop, once it's clear that it ends in a crash. A jump across a chasm is
  // nothing to warn about until the runner has fallen well short.
  function checkDrop() {
    const limit = hardFall(powerState)
    player.badDrop = 0
    if (fallen() < limit - mechanics.falling.warnAhead) return
    const drop = player.apex - below()
    if (drop >= limit) player.badDrop = drop
  }
  // Panic, on top of the falling pose.
  function flail(dt) {
    checkDrop()
    player.flail = player.ground ? 0 : T.MathUtils.damp(player.flail, alarm(), 9, dt)
    if (player.flail < 0.01) {
      player.flail = player.flailTime = 0
      return
    }
    player.flailTime += dt
    poses.flail(player.flail, player.flailTime)
  }
  // Which jump this is. Small ones stay simple. Chained, charged and edge jumps each get
  // a bigger move of their own, timed to the height they'll reach.
  function takeOff() {
    const { vy } = player,
      pull = gravityFor(powerState),
      span = (2 * Math.max(0, vy)) / pull,
      height = (vy * vy) / (2 * pull)
    const { edge = false, kick = false, breach = false, chain = 0 } = player.takeoff ?? {}
    player.takeoff = null
    const { smoothstep } = T.MathUtils,
      speed = Math.hypot(player.vx, player.vz),
      light = powerState.flowTime > 0 || powerState.floating
    let kind = 'free'
    if (vy > 0) {
      if (breach) kind = 'breach'
      else if (kick) kind = 'kick'
      else if (powerState.boostJump || height > 7) kind = 'launch'
      else if (light && height > 1.8) kind = 'float'
      else if (edge) kind = 'leap'
    }
    // Speed counts most towards how big a jump looks, then the height it reaches. A chain
    // adds the last of it.
    const power = Math.min(
      1,
      0.55 * smoothstep(speed, 4, 15) +
        0.3 * smoothstep(height, 0.8, 4) +
        0.1 * Math.min(3, chain) * smoothstep(speed, 4, 9),
    )
    player.leap = {
      kind,
      span,
      power: vy > 0 ? power : 0.2 * power,
      running: smoothstep(speed, 1.5, 6),
      time: 0,
      lead: player.lead ?? 1,
    }
  }
  // `wallSide` is set afresh by every step along a wall. The pose fades in over whatever the
  // runner was doing, and carries on fading out after they've left.
  function poseWall(dt) {
    const { wallSide, wallPose } = player
    player.wallSide = 0
    if (wallSide) {
      if (wallPose.amount < 0.2) {
        wallPose.time = 0
        // The foot next to the wall is the first one on it.
        player.phase = footfall(wallSide)
      }
      wallPose.side = wallSide
      if (player.leap) player.leap.kind = 'free'
    }
    if (!wallSide && wallPose.amount < 0.004) {
      Object.assign(wallPose, { amount: 0, lean: 0, tilt: 0 })
      return
    }
    wallPose.time += dt
    wallPose.amount = T.MathUtils.damp(wallPose.amount, wallSide ? 1 : 0, wallSide ? 17 : 9, dt)
    // The lean is on a spring, so they swing out from the wall and settle.
    const { stiff, loose } = wallSpring,
      pull = (wallSide - wallPose.lean) * stiff - wallPose.tilt * loose
    wallPose.tilt += pull * dt
    wallPose.lean += wallPose.tilt * dt
    const { time } = wallPose
    poses.wallRun({
      ...wallPose,
      phase: player.phase,
      plant:
        wallSide || time < wallSpring.plant
          ? Math.sin(Math.PI * Math.min(1, time / wallSpring.plant))
          : 0,
    })
  }
  // In the air the run's own stride slows to a single huge step, so it leaves and meets the
  // ground on the right foot. Brief hops over bumps hardly show.
  function poseSuperRun(dt) {
    const { leap } = player,
      lean = powerState.tip.pitch
    player.gale = ((player.gale ?? 0) + dt * 15) % (Math.PI * 4)
    if (leap) {
      leap.time += dt
      leap.from ??= player.phase
      const { smoothstep } = T.MathUtils,
        peak = Math.ceil((leap.from - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2,
        span = Math.max(0.3, leap.span),
        // A long flight fits in more strides, always an odd number so the right foot lands.
        strides = 1 + 2 * Math.round(Math.max(0, span - 0.75) / 0.8)
      leap.t = Math.min(1, leap.time / span)
      player.phase =
        T.MathUtils.lerp(leap.from, peak, smoothstep(leap.time, 0, 0.07)) +
        Math.PI * strides * smoothstep(leap.t, strides > 1 ? 0.15 : 0.34, 0.86) +
        // The legs are already running again when they touch down.
        Math.max(0, leap.time - span * 0.9) * 14
      player.soar = { t: leap.t, amount: player.soar?.amount ?? 0 }
    }
    const { soar } = player
    if (!soar) {
      poses.superRun(player.phase, lean, player.gale)
      return
    }
    // Small steps down are run straight over.
    const wanted = leap && (leap.span > 0.1 || leap.time > 0.06) ? 1 : 0
    soar.amount = T.MathUtils.damp(soar.amount, wanted, wanted ? 34 : 22, dt)
    if (!leap && soar.amount < 0.01) player.soar = null
    poses.superLeap(player.phase, soar.t, soar.amount, lean, player.gale)
  }
  // In a Super Run the hill is the floor, so the runner stands square to it whichever way
  // they cross it. In the air they come upright again.
  function tipToHill(dt) {
    const { tip, grade } = powerState,
      speed = Math.hypot(player.vx, player.vz)
    let across = 0
    if (powerState.surfTime > 0 && player.ground === fieldFloor && speed > 1) {
      const x = (-player.vz / speed) * 0.8,
        z = (player.vx / speed) * 0.8
      across = (height(pos.x + x, pos.z + z) - height(pos.x - x, pos.z - z)) / 1.6
    }
    const rate = player.ground ? 22 : 5
    tip.pitch = T.MathUtils.damp(tip.pitch, Math.atan(grade), rate, dt)
    tip.roll = T.MathUtils.damp(
      tip.roll,
      Math.asin(across / Math.hypot(1, across, grade)),
      rate * 0.6,
      dt,
    )
  }
  function poseRunner(dt, dx, dz) {
    tipToHill(dt)
    const velocity = Math.hypot(player.vx, player.vz)
    // Dropping down a face, they turn their back to it as in a slide.
    const { fall } = player
    const dropping = player.slipping && !player.ground
    const push = dropping ? 0 : pushing(dx, dz)
    if (dropping || push || velocity > 0.2) {
      let { x, z } = dropping ? fall : { x: player.vx, z: player.vz }
      if (push) {
        // What's left of their speed runs along the wall, but they keep facing it.
        const [ax, az] = squareUp(dx, dz),
          share = (1 - push) / Math.max(1, velocity)
        x = x * share + ax * push
        z = z * share + az * push
      }
      const heading = Math.atan2(-x, -z)
      const angle = heading - runner.rotation.y
      runner.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * dt * 18
    }
    const surfing = powerState.surfTime > 0
    player.phase += (surfing ? 34 : poses.cadence(velocity)) * dt
    const grounded = !!player.ground
    if (grounded) player.lead = Math.cos(player.phase) > 0 ? 1 : -1
    body.position.set(0, 0, 0)
    body.scale.y = 1
    body.rotation.x = powerState.tip.pitch - velocity * 0.007
    body.rotation.z = player.pivot?.angle
      ? Math.sign(player.pivot.angle) * Math.sin(player.pivot.t * Math.PI) * 0.27
      : powerState.tip.roll
    if (grounded) {
      // The leg that reached for the ground takes the first step of the run.
      const { leap } = player
      if (leap?.time > 0.12 && !surfing) player.phase = footfall(leap.lead)
      player.leap = null
    } else if (!player.leap || player.takeoff) takeOff()
    if (surfing && velocity > 4) poseSuperRun(dt)
    else if (grounded) {
      player.armsUp = 0
      poses.stride(player.backwards ? -player.phase : player.phase, velocity)
      player.stood = velocity < 0.1 ? player.stood + dt : 0
      poses.rest(player.stood, dt)
      poses.beckon(player.beckoned, dt)
    } else {
      // A jump counts as moving, so the next habit waits its full time again.
      player.stood = 0
      poses.stir()
      const { leap } = player
      leap.time += dt
      poses.jump({
        ...leap,
        up: T.MathUtils.smoothstep(player.vy, -9, 7),
        t: leap.span ? leap.time / leap.span : 1,
      })
      player.armsUp = T.MathUtils.damp(player.armsUp, player.reaching ? 1 : 0, 16, dt)
      poses.reachUp(player.armsUp)
    }
    if (!surfing) poseWall(dt)
    poseSlide(dt)
    flail(dt)
  }

  // A ledge being walked into that's too high to step onto but low enough to climb without a jump.
  function ledgeOnFoot(dx, dz) {
    if (powerState.surfTime || player.pivot || player.buffer > 0) return null
    const hit = nearbyWall(dx, dz)
    if (!hit?.reachable || hit.inward < 0.55 || canStep(hit.p)) return null
    const rise = hit.p.y - pos.y
    return rise > STEP_HEIGHT && rise <= mechanics.climb.onFoot ? hit : null
  }
  // Whether this jump ends with their hands on a ledge ahead, instead of clearing it.
  function willCatch({ p, inward }) {
    const above = player.peak === null ? 0 : p.y - player.peak
    return inward > 0.55 && above > 0 && above <= mechanics.climb.reach
  }
  // A jump on the spot reaches for a ledge in front of them, if it won't clear it anyway. They
  // drift up to it on the way.
  function ledgeAhead() {
    if (player.peak === null || player.kicked) return null
    const { aside, drift } = mechanics.climb,
      yaw = runner.rotation.y,
      hit = nearbyWall(-Math.sin(yaw), -Math.cos(yaw), false, aside)
    if (!hit || hit.inward < 0.7 || !willCatch(hit)) return null
    const { nx, nz } = hit,
      into = -(player.vx * nx + player.vz * nz)
    player.reaching = true
    if (hit.gap > 0.35 && into < drift) {
      player.vx -= nx * (drift - into)
      player.vz -= nz * (drift - into)
    }
    return hit.reachable ? hit : null
  }

  // How squarely a direction points at the wall in the way, from 0 to 1.
  function pushing(dx, dz) {
    const { brace } = player,
      { from, full } = mechanics.brace
    if (!brace || powerState.surfTime || player.sliding || (player.runTime && !player.ground))
      return 0
    return T.MathUtils.smoothstep(-(brace.x * dx + brace.z * dz), from, full)
  }
  // Pushing against a wall aims straight at it, so none of the push turns into a drift along it.
  function squareUp(dx, dz) {
    const push = pushing(dx, dz)
    if (!push) return [dx, dz]
    const { x, z } = player.brace,
      ax = T.MathUtils.lerp(dx, -x, push),
      az = T.MathUtils.lerp(dz, -z, push),
      size = Math.hypot(ax, az)
    return [ax / size, az / size]
  }

  function advanceTimers(dt, input) {
    if (input || player.buffer > 0) race.started = true
    if (race.started && session.mode && !race.won) race.elapsed += dt
    effects.actionTime -= dt
    player.kickLock -= dt
  }

  const down = (a, b) => Number(keys.has(a) || keys.has(b))

  function movePlayer(dt) {
    player.yaw += (down('KeyZ') - down('KeyX')) * dt * 2.5
    const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + controls.stickX
    const back = down('KeyS', 'ArrowDown') + controls.stickZ
    const z = autoAdvancing() ? (back > 0.3 ? 0 : -1) : back - down('KeyW', 'ArrowUp')
    const input = Math.hypot(x, z)
    const dx = input ? (x * Math.cos(player.yaw) + z * Math.sin(player.yaw)) / input : 0
    const dz = input ? (z * Math.cos(player.yaw) - x * Math.sin(player.yaw)) / input : 0
    advanceTimers(dt, input)
    if (player.crash) {
      tumble(dt)
      return
    }
    player.peak = null
    player.reaching = false
    updateRuns(dt)
    tickFlow(dt)
    pickups(dt)
    abilities.tick(dt, pos, player.ground, !player.swimming && !player.flight && !powerState.hover)
    if (stepSpecial(dt, x, z, dx, dz)) {
      if (!park.riding) powerState.tip.pitch = powerState.tip.roll = 0
      player.flail = player.badDrop = 0
      player.sliding = player.slipping = false
      player.slopeKick = null
      player.slidePose = T.MathUtils.damp(player.slidePose, 0, 12, dt)
      return
    }
    checkFooting(dt)
    updateSafeGround()
    effects.approach = Math.max(0, effects.approach - dt * 9)
    if (player.climb) {
      mantle(dt)
      return
    }
    let speed = Math.hypot(player.vx, player.vz)
    const [ax, az] = squareUp(dx, dz)
    const alignment = speed ? (player.vx * ax + player.vz * az) / speed : 1
    const sprint = controls.touchSprint || keys.has(controls.sprintKey)
    updatePace(dt, sprint, input, alignment, speed)
    const { walk, jog, run } = mechanics.movement
    const target = (sprint ? T.MathUtils.lerp(jog, run, player.pace) : walk) * Math.min(1, input)
    if (player.pivot) turn(dt)
    else if (player.sliding) speed = slide(dt, input, dx, dz)
    else if ((park.flying || powerState.leap) && !player.ground) {
      // Keep the launch vector. Steering only adds a small correction in the air.
      if (input && (!park.vertical || x || z > 0)) {
        player.vx += dx * dt * 2.4
        player.vz += dz * dt * 2.4
      }
    } else if (powerState.surfTime > 0 && player.kickLock <= 0) {
      speed = steerSurf(dt, input, dx, dz)
    } else if (player.kickLock <= 0 && !player.ground) {
      steerInAir(dt, input, ax, az, speed, target, alignment)
    } else if (input && player.kickLock <= 0) {
      steerOnGround(dt, input, ax, az, speed, target, alignment, sprint)
    } else if (player.kickLock <= 0) {
      const drag = Math.exp(-17 * dt)
      player.vx *= drag
      player.vz *= drag
    }
    holdKick()
    clearFace()
    if (player.ground) {
      player.grace = player.sliding ? 0 : 0.14
      player.slopeLift = liftFromSlope()
      player.contact += dt
    } else player.airTime += dt
    player.edgeTime = Math.max(0, player.edgeTime - dt)
    if (!player.sliding && edgeReady(speed)) player.edgeTime = 0.15
    const bend = !player.ground && curves.length ? contactCurve(pos, sprint) : null
    if (
      !player.ground &&
      player.vy > -3 &&
      !park.flying &&
      !powerState.leap &&
      !powerState.surfTime
    )
      player.peak = pos.y + Math.max(0, player.vy) ** 2 / (2 * gravityFor(powerState))
    let hit
    if (player.ground && !player.sliding) hit = input > 0.5 ? ledgeOnFoot(dx, dz) : null
    else hit = (input ? null : ledgeAhead()) ?? nearbyWall(dx, dz, sprint)
    if (hit && willCatch(hit)) player.reaching = true
    // From a slide the runner can still climb onto a ledge they steer into.
    if (player.sliding && !(hit?.reachable && hit.inward > 0.2 && hit.p.y - pos.y > STEP_HEIGHT))
      hit = null
    if ((hit || bend) && player.slopeKick) player.slopeKick.free = true
    // Do not let the wall-kick grace period steal a buffered vault.
    if (player.wall && player.wall.p.y - pos.y <= HEAD_HEIGHT) player.wallTime = 0
    if (hit?.reachable) {
      // Just off an edge, a jump beats climbing a lip no higher than a step.
      const hops = player.buffer > 0 && player.grace > 0 && hit.p.y - pos.y <= STEP_HEIGHT
      if (!hops && tryVault(hit, input, speed, dx, dz)) return
    }
    if (powerState.surfTime) {
      // Walls end a Super Run, so there is nothing to run along or kick from.
      player.wallTime = 0
    } else if (!player.ground && !player.kicked && !hit?.reachable) {
      if (bend) runBend(dt, bend, sprint, speed, dx, dz)
      else if (hit?.wall) runWall(dt, hit.wall, sprint, speed, dx, dz)
    }
    fadeDashSpeed(dt)
    if (player.buffer > 0 && player.sliding) {
      kickOff()
    } else if (player.buffer > 0 && player.grace > 0) {
      if (!slopeJump()) groundJump(speed, alignment, dx, dz)
    } else if (player.buffer > 0 && player.wallTime > 0 && !player.kicked) {
      wallKick()
    }
    player.wallTime = Math.max(0, player.wallTime - dt)
    if (player.contact > mechanics.jump.chainEnds || speed < 4) player.chain = 0
    player.impact = Math.max(0, player.impact - dt * 5)
    player.buffer = Math.max(0, player.buffer - dt)
    player.grace -= dt
    const lastY = pos.y,
      lastX = pos.x,
      lastZ = pos.z
    // Project a grounded stride onto the terrain, including the descent.
    // The speed budget is measured along the slope, not in map coordinates.
    // Use the next triangle's grade directly so changes of mesh resolution
    // can't make a traversable face suddenly block the run.
    const follow =
      (powerState.surfTime > 0 || player.sliding) &&
      player.ground &&
      (player.ground === fieldFloor ||
        player.ground === seaFloor ||
        Math.abs(lastY - height(lastX, lastZ)) <= STEP_HEIGHT)
    // A slide already works out its speed over the map.
    const stride = player.sliding ? dt : projectStride(dt, follow, lastX, lastZ)
    player.brace = null
    move('x', player.vx * stride)
    if (!player.crash) move('z', player.vz * stride)
    if (player.crash) return
    if (curves.length) player.brace = slideCurve(pos, lastX, lastZ) ?? player.brace
    // Don't run back up a bank only to slide off it again, over and over. Jumping
    // onto one is fine, and slides back down. Decks above a bank are no part of it.
    if (player.ground && player.ground !== fieldFloor) player.repelled = false
    else if (
      player.ground &&
      !powerState.surfTime &&
      ((player.repelled && !surface.grid.shaped) || wet(lastX, lastZ))
    )
      player.repelled = holdAtBank(lastX, lastZ) && player.repelled
    player.vy -= gravityFor(powerState) * dt
    pos.y += player.vy * dt
    const settled = openLand.settle(lastX, lastY, lastZ)
    if (meetRoof(lastX, lastY, lastZ)) return
    readGround()
    const strideDistance = Math.hypot(pos.x - lastX, pos.z - lastZ)
    const level = waterAt(pos.x, pos.z)
    const overWater = fieldFloor.y < level && wet(pos.x, pos.z)
    const rise = (overWater ? level : fieldFloor.y) - lastY
    const slope = rise / Math.max(0.001, strideDistance)
    // True wall faces still collide in shiftAxis. A near-vertical cliff or an
    // airborne approach never enters ground grip. Water ramps have their own arc.
    // A slide only holds on to ground that falls away.
    const grip =
      follow &&
      strideDistance > 0.001 &&
      Math.abs(slope) <= mechanics.superRun.climbLimit &&
      (!player.sliding || rise <= 0)
    powerState.grade =
      grip && !player.sliding ? T.MathUtils.damp(powerState.grade, slope, 19, dt) : 0
    if (grip && rise > 0 && powerState.surfTime > 0)
      powerState.surfTime = Math.max(0.001, powerState.surfTime - rise * climbDrain(slope))
    if (
      !settled &&
      !grip &&
      // Meeting a hillside in the air during a Super Run lands on it.
      !(powerState.surfTime > 0 && slope <= mechanics.superRun.climbLimit) &&
      !powerState.leap &&
      (!session.mode || session.mode > 3) &&
      fieldFloor.y > Math.max(lastY, pos.y) + 1.15 * strideDistance + 0.001 &&
      (session.mode ||
        region.worldIndex ||
        highlandDetail(pos.x, pos.z).distance > mechanics.slope.trailReach)
    ) {
      stopAtCliff(lastX, lastY, lastZ)
      if (player.crash) return
    }
    let floor = platformFloor(lastY)
    // Where a slope starts on a deck, it's the slope they walk up.
    if (floor && slopeStarts(floor)) floor = null
    if (mechanics.lava.burns && pos.y <= lavaLevel(region, pos.x, pos.z)) return
    if (!floor && !player.ground) floor = gateLanding(lastY)
    if (player.vy <= 0 && (pos.y <= level || grip) && (!floor || floor.y < level) && overWater) {
      if (powerState.surfTime > 0) {
        seaFloor.y = level
        floor = seaFloor
      } else if (deepWater(pos.x, pos.z)) {
        splash(player.apex - level)
        return
      }
    }
    // A face too steep to slide down can't be landed on either.
    if (!floor && !player.ground && !powerState.surfTime && pos.y <= fieldFloor.y && slipDown()) {
      readGround()
    } else if (
      !floor &&
      (grip ||
        pos.y <= fieldFloor.y ||
        (player.ground === fieldFloor && player.vy <= 0 && lastY - fieldFloor.y < 0.19))
    )
      floor = fieldFloor
    if (floor) {
      if (park.flying) park.reset()
      const { canCrash } = mechanics.falling
      const drop = player.apex - floor.y
      if (
        canCrash &&
        !player.ground &&
        floor !== seaFloor &&
        drop >= hardFall(powerState) &&
        !(floor === fieldFloor && softLanding())
      ) {
        pos.y = floor.y
        wreck()
        return
      }
      finishLanding(floor)
    } else player.ground = null
    poseRunner(dt, dx, dz)
    collectRings()
    player.camY = T.MathUtils.damp(
      player.camY,
      player.ground ? pos.y : Math.max(pos.y - 1, Math.min(player.camY, pos.y + 0.6)),
      9,
      dt,
    )
  }
  return { movePlayer }
}
