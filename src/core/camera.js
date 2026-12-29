import { MathUtils, Vector3 } from 'three'
import { nearestFace, touches } from './angled-shapes.js'
import { mechanics } from './mechanics.js'

const { damp, lerp, smoothstep } = MathUtils
const corners = [
  [-1, 0.6],
  [1, 0.6],
  [-1, -0.7],
  [1, -0.7],
]
const out = new Vector3(),
  way = new Vector3(),
  origin = new Vector3()
export const baseFov = (aspect, lens = mechanics.camera) =>
  aspect < 1 ? lens.portraitFov : lens.fov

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
    // Set while the view is through the runner's eyes, which has its own lens.
    this.firstPerson = false
    // Set while none of its own view is drawn, when there's no need to look for walls.
    this.unseen = false
    this.returning = false
    this.aim = new Vector3()
    this.sample = new Vector3()
  }

  updateLens(dt, { speed, intensity, hover, airCharge, armed, fraction, running, zoom }) {
    const { camera, firstPerson } = this
    const eyes = mechanics.camera.firstPerson
    const portrait = camera.aspect < 1
    const { movingFov, speedFov, superRunFov } = mechanics.camera
    const boost =
      movingFov * smoothstep(speed, 0, 9) + speedFov * intensity + (running ? superRunFov : 0)
    const base = baseFov(camera.aspect, firstPerson ? eyes : undefined)
    const wide = base + boost * (firstPerson ? eyes.widen : 1) - zoom
    const tight = firstPerson
      ? eyes.chargeFov - eyes.fullChargeFov * fraction
      : (portrait ? 46 : 34) - (portrait ? 16 : 13) * fraction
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
    if (this.unseen) {
      this.returning = true
      return aim
    }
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

  // Moves a point straight out of anything solid until it has this much room all round.
  keepClear(point, room) {
    for (let round = 0; round < 3; round++) {
      for (const p of this.localPlatforms(point)) {
        if (p.kind === 'ramp' || p.kind === 'start') continue
        // Turned and tilted pieces have faces of their own to come out of.
        if (p.faces) {
          const face = nearestFace(p, point.x, point.y, point.z, room)
          if (face) point.addScaledVector(face, face.depth)
          continue
        }
        const bottom = p.bottom ?? (p.kind === 'bridge' ? p.y - 0.6 : -Infinity)
        const over = point.y - p.y,
          under = bottom - point.y
        if (over >= room || under >= room) continue
        // How far outside each pair of faces it is, and which way is out.
        const x = point.x - p.x,
          z = point.z - p.z
        out.set(Math.abs(x) - p.w / 2, Math.max(over, under), Math.abs(z) - p.d / 2)
        way.set(Math.sign(x) || 1, over >= under ? 1 : -1, Math.sign(z) || 1)
        if (p.kind === 'bend') {
          if (!this.inside(p, point)) continue
          const from = Math.hypot(x, z) || 0.001,
            side = from < p.r + 1 ? -1 : 1
          out.x = side < 0 ? p.r - from : from - p.r - 2
          way.x = (side * x) / from
          way.z = (side * z) / from
        } else if (p.radius) {
          const from = Math.hypot(x, z) || 0.001
          out.x = from - p.radius
          way.x = x / from
          way.z = z / from
        }
        const curved = p.kind === 'bend' || p.radius
        if (curved) out.z = -Infinity
        if (Math.max(out.x, out.y, out.z) >= room) continue
        if (out.x < 0 && out.y < 0 && out.z < 0) {
          // Inside it, so out by the nearest face.
          const nearest = Math.max(out.x, out.y, out.z)
          out.set(
            out.x === nearest ? room - out.x : 0,
            out.y === nearest && out.x !== nearest ? room - out.y : 0,
            out.z === nearest && out.x !== nearest && out.y !== nearest ? room - out.z : 0,
          )
        } else {
          out.max(origin)
          const away = out.length()
          if (away >= room) continue
          if (away) out.multiplyScalar(room / away - 1)
          else out.y = room
        }
        point.x += way.x * out.x
        point.y += way.y * out.y
        point.z += way.z * (curved ? out.x : out.z)
      }
      const { x, z } = point,
        reach = 0.15
      way
        .set(
          this.height(x - reach, z) - this.height(x + reach, z),
          2 * reach,
          this.height(x, z - reach) - this.height(x, z + reach),
        )
        .normalize()
      const deep = room - (point.y - this.height(x, z)) * way.y
      if (deep > 0) point.addScaledVector(way, deep)
    }
    return point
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
    // Taking over from the runner's eyes, it starts out clear of any wall.
    this.reach = this.returning ? open : damp(this.reach, open, open < this.reach ? 18 : 6, dt)
    this.returning = false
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
