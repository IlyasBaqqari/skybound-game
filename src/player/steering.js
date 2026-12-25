import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

export function createSteering({ player, powerState }) {
  function updatePace(dt, sprint, input, alignment, speed) {
    // Hold the pace through jumps. Letting go, a
    // reversal or getting blocked sheds the run-up for precision movement.
    if (!sprint) player.pace = 0
    else if (powerState.surfTime > 0) player.pace = 1
    else if (!player.pivot) {
      if (!input || alignment < 0 || (player.ground && speed < 2))
        player.pace = Math.max(0, player.pace - 5 * dt)
      else if (speed > 6 && alignment > 0.55)
        player.pace = Math.min(1, player.pace + dt / mechanics.movement.paceTime)
    }
  }
  function steerInAir(dt, input, dx, dz, speed, target, alignment) {
    // Steering is a bounded acceleration perpendicular to travel. Opposing
    // input brakes along the existing heading before any reversal.
    const strength = Math.min(1, input)
    if (speed < 7) {
      const blend = 1 - Math.exp(-6.4 * dt)
      player.vx += (dx * target - player.vx) * blend
      player.vz += (dz * target - player.vz) * blend
    } else {
      const lateral = (player.vx * dz - player.vz * dx) / speed
      const angle = (lateral * strength * dt * (speed > 11 ? 12 : 26)) / speed
      const gain = Math.max(0, alignment) * Math.min(32, Math.max(0, target - speed) * 6.4)
      const carry =
        speed +
        dt * (strength * (gain + Math.min(0, alignment) * 12) - (1 - strength) * speed * 0.85)
      const heading = Math.atan2(player.vz, player.vx) + angle
      player.vx = Math.cos(heading) * carry
      player.vz = Math.sin(heading) * carry
    }
  }
  function steerOnGround(dt, input, dx, dz, speed, target, alignment, sprint) {
    const blend = 1 - Math.exp(-16 * dt)
    const carry = !sprint || player.contact > 0.18 || input < 0.7 ? target : Math.max(speed, target)
    player.vx += (dx * carry - player.vx) * blend
    player.vz += (dz * carry - player.vz) * blend
    if (speed > target && alignment < 0.55) {
      const brake = Math.exp(-dt * 4)
      player.vx *= brake
      player.vz *= brake
    }
  }
  function steerSurf(dt, input, dx, dz) {
    const heading = input ? Math.atan2(-dx, -dz) : player.yaw
    const angle = heading - powerState.surfYaw
    const turnLimit = (player.ground ? 4.7 : 3.65) * dt
    powerState.surfYaw += T.MathUtils.clamp(
      Math.atan2(Math.sin(angle), Math.cos(angle)),
      -turnLimit,
      turnLimit,
    )
    const speed = mechanics.superRun.speed * (1 + 0.18 * T.MathUtils.clamp(powerState.grade, 0, 1))
    player.vx = -Math.sin(powerState.surfYaw) * speed
    player.vz = -Math.cos(powerState.surfYaw) * speed
    return speed
  }

  return { updatePace, steerInAir, steerOnGround, steerSurf }
}
