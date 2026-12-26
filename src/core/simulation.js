import { atLava, lavaY } from '../worlds/solara-isles/isles.js'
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
  fieldFloor,
  region,
  transition,
  recovery,
  trials,
  suit,
  gates,
  checkPracticeGates,
}) {
  const { releasePower } = charging
  const { waterAt, wet } = water
  const { wreck } = recovery
  const { checkProgress } = gates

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
    if (race.won) {
      effects.victoryLeft = Math.max(0, effects.victoryLeft - dt)
      if (!effects.victoryLeft) {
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
      if (portal.busy) {
        resetInput()
        return
      }
    }
    movePlayer(dt)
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
    const heat =
      region.lavaAt?.(pos.x, pos.z) ??
      (region.isles && !session.studioBlank && atLava(pos.x, pos.z) ? lavaY : -Infinity)
    if (mechanics.lava.burns && pos.y <= heat && !transition.wipe && !player.crash) {
      pos.y = heat
      player.camY = pos.y
      wreck('lava')
    }
    if (!session.studioBlank && !transition.wipe && !player.crash && !race.won) {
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
