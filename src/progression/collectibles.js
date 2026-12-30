import { nextWorld, worlds } from '../worlds/registry.js'
import { mechanics } from '../core/mechanics.js'
import { toast } from '../ui/hud.js'
import { play, playStreak } from '../effects/sound.js'
import { boltColor, ringColor } from '../worlds/shared/tokens.js'

// Older levels always use rings.
export const pickupSound = (region, level) => region.pickup ?? (level ? 'ring' : region.token)

export function createPickups({
  effects,
  powerState,
  runIncline,
  session,
  race,
  park,
  recovery,
  endSurf,
  tide,
  pos,
  player,
  seaFloor,
  collectRun,
  bolts,
  abilities,
  update,
  rings,
  region,
  portal,
  controls,
  closet,
  finds,
  collect,
}) {
  const { requestRespawn } = recovery

  function pickups(dt) {
    effects.flowFlash = Math.max(0, effects.flowFlash - dt)
    if (powerState.surfTime > 0) {
      const downhill = Math.max(0, -runIncline())
      powerState.surfTime -= dt * (1 - 0.2 * downhill) * mechanics.superRun.drain
      if (powerState.surfTime <= 1e-8) {
        if (session.mode === 16 && race.nextGate > 24 && !park.flying) requestRespawn(true)
        endSurf()
        // Running out in the air keeps the run's gravity until landing.
        // A charge held on the ground doesn't count as the air.
        powerState.coasting =
          !player.ground && !powerState.hover?.from && !player.swimming && !player.flight
      }
    }
    tide.step(
      dt,
      pos,
      player.ground === seaFloor,
      powerState.surfTime > 0,
      !session.mode && !player.flight && !powerState.dash && !powerState.hover,
      collectRun,
    )
    finds.step(pos, player.ground)
    for (const b of bolts) {
      b.cooldown -= dt
      if (
        b.cooldown <= 0 &&
        Math.abs(pos.y + 1 - b.y) < 1.7 &&
        Math.hypot(pos.x - b.o.position.x, pos.z - b.o.position.z) < 1.6
      ) {
        abilities.gain(mechanics.flow.boltPoints)
        tide.reveal()
        collect.take(b.o.position, boltColor, 'bolt')
        play('bolt')
        effects.flowFlash = 0.78
        b.cooldown = 24
      }
      b.o.visible = b.cooldown <= 0
    }
  }

  function takeRing(r) {
    if (!r.visible) return
    r.visible = false
    race.score++
    collect.take(r.position, r.area?.color ?? ringColor)
    update()
    if (r.area) r.area.found++
    const { goal, token } = worlds[region.worldIndex]
    playStreak(pickupSound(region, session.mode))
    if (race.score === rings.length)
      toast('All ' + (session.mode ? 'ring' : token) + 's collected!')
    if (session.mode) return
    const opens = nextWorld(region.worldIndex) !== undefined
    if (opens && race.score === goal) {
      portal.reveal()
      controls.drag = null
    }
    closet.collect(r)
    portal.update(closet.counts)
    if (!opens && race.score === goal) toast(goal + ' ' + token + 's · Outer ring charged')
  }

  function collectRings() {
    if (race.won) return
    const landed = player.ground && player.contact < 0.36
    const { reach, landedReach, superJumpReach } = mechanics.pickups
    const radius =
      powerState.boostJump && !powerState.dash ? superJumpReach : landed ? landedReach : reach
    const vertical = powerState.dash ? 4 : 2.12
    for (const r of rings) {
      if (!r.visible || Math.abs(pos.y + 1 - r.position.y) > vertical) continue
      if ((pos.x - r.position.x) ** 2 + (pos.z - r.position.z) ** 2 <= radius * radius) takeRing(r)
    }
  }
  return { pickups, takeRing, collectRings }
}
