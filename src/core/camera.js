import { MathUtils, Vector3 } from 'three'
import { touches } from './angled-shapes.js'
import { mechanics } from './mechanics.js'

const { damp, lerp, smoothstep } = MathUtils
const corners = [
  [-1, 0.6],
  [1, 0.6],
  [-1, -0.7],
  [1, -0.7],
]
export const baseFov = (aspect) =>
  aspect < 1 ? mechanics.camera.portraitFov : mechanics.camera.fov

// The game loop advances the lens and follow pose separately. Portal cinematics
// can hold the lens while the bank still settles towards the ground slope.
export class FollowCamera {
  constructor(camera, { height, solid, localPlatforms, inside, water }) {
    this.camera = camera
    this.height = height
    this.solid = solid
    this.localPlatforms = localPlatforms
    this.inside = inside
    this.water = water
    this.zoomPose = 0
    this.shoulder = 0
    this.bankPitch = 0
    this.tilt = 0
    this.tiltPose = 0
    this.reach = 1
    this.aim = new Vector3()
    this.sample = new Vector3()
  }

  updateLens(dt, { speed, intensity, hover, airCharge, armed, fraction, running, zoom }) {
    const { camera } = this
    const portrait = camera.aspect < 1
    const { movingFov, speedFov, superRunFov } = mechanics.camera
    const boost = movingFov * smoothstep(speed, 0, 9) + speedFov * intensity
    const wide = baseFov(camera.aspect) + boost + (running ? superRunFov : 0) - zoom
    const tight = (portrait ? 46 : 34) - (portrait ? 16 : 13) * fraction
    const rate = hover ? 21 : 10
    this.zoomPose = damp(this.zoomPose, hover ? 1 : 0, rate, dt)
    // A vertical charge stays centred even when chained from a dash.
    const offset = hover && armed === 'dash' ? 1.94 - 0.42 * fraction : 0
    this.shoulder = hover && !offset ? 0 : damp(this.shoulder, offset, rate, dt)
    // A charge in mid-air narrows the view partway and leaves the player free to look.
    const goal = hover ? tight : airCharge ? lerp(wide, tight, 0.6) : wide
    camera.fov = damp(camera.fov, goal, rate, dt)
    camera.updateProjectionMatrix()
  }

  follow(dt, { pos, camY, yaw, pitch, impact, flight, pull, incline, blast = 0, tilt = 0 }) {
    const { camera, zoomPose, shoulder, aim } = this
    const settings = mechanics.camera
    const { flightDistance, portraitDistance } = settings
    const distance =
      (flight ? flightDistance : camera.aspect < 1 ? portraitDistance : settings.distance) *
      (1 + 1.12 * pull + 0.105 * zoomPose + 1.5 * blast)
    this.bankPitch = damp(this.bankPitch, incline, 12, dt)
    // Rise as well as retreat after a wall hit, to look down on the blast.
    const level = lerp(pitch - this.bankPitch * 0.82, 0.074, zoomPose) + 0.014 * shoulder
    // A dash aimed up or down swings the camera round to look along it.
    this.tiltPose = damp(this.tiltPose, tilt ? 1 : 0, 9, dt)
    if (tilt) this.tilt = damp(this.tilt, tilt, 14, dt)
    else if (this.tiltPose < 0.01) this.tilt = 0
    const seen = lerp(level, 0.074 - this.tilt, this.tiltPose)
    const angle = lerp(seen, Math.max(seen, 0.42), blast)
    const lowest = lerp(-0.19, -1.12, this.tiltPose)
    const orbit =
      this.bankPitch > 0.1 ? Math.max(-1.12, angle) : Math.max(lowest, Math.min(1.42, angle))
    const radius = distance * Math.cos(orbit)
    camera.position.set(
      pos.x + radius * Math.sin(yaw),
      camY + settings.height - impact * 0.14 + distance * Math.sin(orbit),
      pos.z + radius * Math.cos(yaw),
    )
    // Turn farther in portrait so the runner's raised arms leave the ghost visible.
    const aimTurn = shoulder * lerp(0.073, 0.041, smoothstep(camera.aspect, 0.48, 1.4))
    camera.position.x += (shoulder + settings.side) * Math.cos(yaw)
    camera.position.z -= (shoulder + settings.side) * Math.sin(yaw)
    camera.position.y -= zoomPose * 0.715
    // Looking at the surface over a diver keeps the bed and banks out of the way.
    aim.set(pos.x, Math.max(pos.y + 1.4, this.driest(pos)), pos.z)
    if (settings.avoidsWalls) this.avoidObstructions(dt)
    camera.position.y = Math.max(camera.position.y, this.driest(camera.position))
    camera.rotation.set(-angle, yaw + aimTurn, 0, 'YXZ')
    this.setNear()
    return aim
  }

  // Looks for walls and ground just in front of the lens, out to the corners of the view.
  setNear() {
    const { camera, sample } = this
    const { open, tight } = mechanics.camera.near
    let near = this.reach > 0.999 ? open : tight
    for (const [x, y] of corners)
      if (
        near === open &&
        this.obstructed(
          sample.set(x, y, -1).applyQuaternion(camera.quaternion).add(camera.position),
        )
      )
        near = tight
    if (camera.near === near) return
    camera.near = near
    camera.updateProjectionMatrix()
  }

  // The lowest the camera can be at a point without going under water.
  driest({ x, z }) {
    const { water } = this
    return water?.wet(x, z) ? water.waterAt(x, z) + mechanics.camera.overWater : -Infinity
  }

  obstructed(point) {
    // World files can have land overhead, so ask about the point itself.
    const solid = this.solid()
    if (solid) {
      if (solid(point.x, point.y, point.z)) return true
    } else if (point.y < this.height(point.x, point.z, point.y) + 0.25) return true
    for (const p of this.localPlatforms(point)) {
      if (p.kind === 'tree') continue
      if (p.faces) {
        if (touches(p, point.x, point.y, point.z, 0.18)) return true
        continue
      }
      if (p.bottom !== undefined ? point.y < p.bottom : p.kind === 'bridge' && point.y < p.y - 1)
        continue
      if (point.y < p.y + 0.16 && this.inside(p, point)) return true
    }
    return false
  }

  avoidObstructions(dt) {
    const { aim, camera, sample, zoomPose } = this
    const blocked = (part) => this.obstructed(sample.copy(aim).lerp(camera.position, part))
    let open = 1
    for (let i = 1; i <= 22; i++) {
      if (!blocked(i / 22)) continue
      // Find the exact spot, so the camera doesn't hop between steps along a wall.
      open = (i - 1) / 22
      for (let half = 1 / 44; half > 0.001; half /= 2) if (!blocked(open + half)) open += half
      break
    }
    // Ease in and out, or grazing the edge of a wall makes it flicker between the two.
    open = Math.max(0.07, open)
    this.reach = damp(this.reach, open, open < this.reach ? 18 : 6, dt)
    // Easing in can't leave it under the ground, as when they tumble past the foot of a hill.
    if (open < this.reach) {
      const { x, y, z } = sample.copy(aim).lerp(camera.position, this.reach)
      if (y < this.height(x, z, y) + mechanics.camera.near.tight) this.reach = open
    }
    if (this.reach > 0.999) return
    camera.position.lerpVectors(aim, camera.position, this.reach)
    // In a tight space, keep the runner from filling the entire view.
    if (zoomPose > 0.01) {
      const widen =
        (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) / this.reach) * 180) / Math.PI
      camera.fov = lerp(camera.fov, Math.min(85, widen), zoomPose)
      camera.updateProjectionMatrix()
    }
  }
}
