import { MathUtils, Vector3 } from 'three'

const { damp, lerp, smoothstep } = MathUtils
export const baseFov = (aspect) => (aspect < 1 ? 72 : 56)

// The game loop advances the lens and follow pose separately. Portal cinematics
// can hold the lens while the bank still settles towards the ground slope.
export class FollowCamera {
  constructor(camera, { height, localPlatforms, inside }) {
    this.camera = camera
    this.height = height
    this.localPlatforms = localPlatforms
    this.inside = inside
    this.zoomPose = 0
    this.shoulder = 0
    this.bankPitch = 0
    this.aim = new Vector3()
    this.sample = new Vector3()
  }

  updateLens(dt, { speed, intensity, hover, armed, fraction, running, zoom }) {
    const { camera } = this
    const portrait = camera.aspect < 1
    const boost = 3 * smoothstep(speed, 0, 9) + 15 * intensity
    const wide = baseFov(camera.aspect) + boost + (running ? 21 : 0) - zoom
    const tight = (portrait ? 46 : 34) - (portrait ? 16 : 13) * fraction
    const rate = hover ? 21 : 10
    this.zoomPose = damp(this.zoomPose, hover ? 1 : 0, rate, dt)
    // A vertical charge stays centred even when chained from a dash.
    const offset = hover && armed === 'dash' ? 1.94 - 0.42 * fraction : 0
    this.shoulder = hover && !offset ? 0 : damp(this.shoulder, offset, rate, dt)
    camera.fov = damp(camera.fov, hover ? tight : wide, rate, dt)
    camera.updateProjectionMatrix()
  }

  follow(dt, { pos, camY, yaw, pitch, impact, flight, pull, incline }) {
    const { camera, zoomPose, shoulder, aim } = this
    const distance =
      (flight ? 11 : camera.aspect < 1 ? 7.8 : 6.4) * (1 + 1.12 * pull + 0.105 * zoomPose)
    this.bankPitch = damp(this.bankPitch, incline, 12, dt)
    const angle = lerp(pitch - this.bankPitch * 0.82, 0.074, zoomPose) + 0.014 * shoulder
    const orbit =
      this.bankPitch > 0.1 ? Math.max(-1.12, angle) : Math.max(-0.19, Math.min(1.42, angle))
    const radius = distance * Math.cos(orbit)
    camera.position.set(
      pos.x + radius * Math.sin(yaw),
      camY + 1.73 - impact * 0.14 + distance * Math.sin(orbit),
      pos.z + radius * Math.cos(yaw),
    )
    // Turn farther in portrait so the runner's raised arms leave the ghost visible.
    const aimTurn = shoulder * lerp(0.073, 0.041, smoothstep(camera.aspect, 0.48, 1.4))
    camera.position.x += shoulder * Math.cos(yaw)
    camera.position.z -= shoulder * Math.sin(yaw)
    camera.position.y -= zoomPose * 0.715
    aim.set(pos.x, pos.y + 1.4, pos.z)
    this.avoidObstructions()
    camera.rotation.set(-angle, yaw + aimTurn, 0, 'YXZ')
    return aim
  }

  obstructed(point) {
    if (point.y < this.height(point.x, point.z) + 0.25) return true
    for (const p of this.localPlatforms(point)) {
      if (p.kind === 'tree') continue
      if (p.bottom !== undefined ? point.y < p.bottom : p.kind === 'bridge' && point.y < p.y - 1)
        continue
      if (point.y < p.y + 0.16 && this.inside(p, point)) return true
    }
    return false
  }

  avoidObstructions() {
    const { aim, camera, sample, zoomPose } = this
    for (let i = 1; i <= 22; i++) {
      sample.copy(aim).lerp(camera.position, i / 22)
      if (!this.obstructed(sample)) continue
      const fraction = Math.max(0.07, (i - 1) / 22)
      sample.copy(aim).lerp(camera.position, fraction)
      camera.position.copy(sample)
      // In a tight space, keep the runner from filling the entire view.
      if (zoomPose > 0.01) {
        const widen =
          (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) / fraction) * 180) / Math.PI
        camera.fov = lerp(camera.fov, Math.min(85, widen), zoomPose)
        camera.updateProjectionMatrix()
      }
      break
    }
  }
}
