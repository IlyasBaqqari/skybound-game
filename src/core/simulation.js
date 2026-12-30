import * as T from 'three'
import { lavaLevel } from '../worlds/shared/lava.js'
import { mechanics } from './mechanics.js'
import { toast } from '../ui/hud.js'

export function createSimulation({
  portal,
  pos,
  closet,
  powerState,
  charging,
  boundaries,
  race,
  effects,
  menu,
  session,
  player,
  navigation,
  controls,
  keys,
  resetInput,
  movePlayer,
  water,
  spray,
  takeoff,
  collect,
  damp,
  fieldFloor,
  region,
  transition,
  recovery,
  trials,
  suit,
  gates,
  checkPracticeGates,
  groundTint,
  poses,
}) {
  const { releasePower } = charging
  const { waterAt, wet } = water
  const { fallAway, wreck } = recovery
  const { checkProgress } = gates

  // Dust takes the colour of the ground, or a pale grit on built surfaces.
  const dust = new T.Color(),
    grit = new T.Color(0xe9dcc4)
  let stood = null
  function dustFrom(ground, x, z) {
    if (ground === fieldFloor && !ground.piece) groundTint(x, z, dust).lerp(grit, 0.45)
    else dust.copy(grit)
    return dust
  }
  function kickDust(dt) {
    const { ground, sprung } = player
    player.sprung = null
    if (sprung) takeoff.jump(sprung, dustFrom(sprung.ground, sprung.x, sprung.z).clone())
    const landed = ground && !stood
    stood = ground
    if (!ground || player.crash || player.swimming) return
    const speed = Math.hypot(player.vx, player.vz)
    if (!landed && speed < 6) return
    if (ground === fieldFloor && wet(pos.x, pos.z) && pos.y < waterAt(pos.x, pos.z)) return
    dustFrom(ground, pos.x, pos.z)
    if (landed) spray.land(pos, player.impact, dust)
    else spray.run(pos, speed * dt, player.vx, player.vz, dust)
  }

  function step(dt) {
    if (portal.cinematic) {
      portal.tick(dt, pos, false, closet.counts)
      if (!portal.cinematic) {
        closet.afterReveal()
        if (powerState.deferredRelease) {
          powerState.deferredRelease = false
          releasePower()
        }
      }
      return
    }
    if (boundaries(dt)) return
    if (race.won || effects.victoryLeft) {
      effects.victoryLeft = Math.max(0, effects.victoryLeft - dt)
      if (race.won && !effects.victoryLeft) {
        menu()
        return
      }
    }
    if (!session.mode) {
      const still =
        player.ground === navigation.portalPad &&
        !player.crash &&
        !powerState.hover &&
        !player.climb &&
        !player.pivot &&
        !player.buffer &&
        Math.hypot(player.vx, player.vz) < 0.08 &&
        !controls.stickX &&
        !['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].some((k) => keys.has(k)) &&
        (controls.autoRun
          ? keys.has('KeyS') || keys.has('ArrowDown') || controls.stickZ > 0.3
          : !controls.stickZ && !['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'].some((k) => keys.has(k)))
      portal.tick(dt, pos, still, closet.counts)
      player.beckoned = portal.charge
      if (portal.busy) {
        resetInput()
        portal.pose(poses)
        return
      }
    } else player.beckoned = 0
    movePlayer(dt)
    kickDust(dt)
    takeoff.step(dt)
    collect.step(dt)
    const water = waterAt(pos.x, pos.z)
    spray.step(
      dt,
      pos,
      water,
      player.ground === fieldFloor && pos.y < water - 0.015 && wet(pos.x, pos.z),
      player.swimming && pos.y >= water - 1.1,
      player.vx,
      player.vz,
    )
    damp.step(dt)
    const heat = lavaLevel(region, pos.x, pos.z) ?? -Infinity
    if (mechanics.lava.burns && pos.y <= heat && !transition.wipe && !player.crash) {
      pos.y = heat
      player.camY = pos.y
      wreck('lava')
    }
    // Nobody lands in clouds or open sky, so put them back where they last stood.
    const below = region.file?.ground.below
    if (below && pos.y < below.at - 9) fallAway()
    if (!transition.wipe && !player.crash && !race.won) {
      if (region.worldIndex && !region.file)
        trials.descent.step(
          dt,
          pos,
          player.flight === 'glide' ||
            player.flight === 'land' ||
            (player.flight === 'chute' && suit.visible),
          toast,
        )
      if (session.mode) checkProgress()
      else checkPracticeGates()
    }
  }
  return { step }
}
