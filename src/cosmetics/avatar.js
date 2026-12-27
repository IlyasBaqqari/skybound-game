import { makeRunner } from './outfits.js'
import { dashGhost } from '../effects/dash-ghost.js'
import { createSpeedAura } from '../effects/speed-aura.js'
import { castShadow } from './shadow.js'
import { createPoses } from '../player/poses.js'
import * as T from 'three'

export function createAvatar({ geometry, scene }) {
  const { group } = geometry

  const runner = group(scene)
  const { body, chest, limbs, wear, paint, articulate, pose, light, soak, suit, head, trunk } =
    makeRunner()
  runner.add(body)
  const guide = dashGhost(body)
  scene.add(guide)
  const speedAura = createSpeedAura(scene, body)
  // Portals and tours hide this to hide the shadow.
  const shadow = new T.Object3D()
  const shadowCenter = new T.Vector3()
  return {
    runner,
    body,
    chest,
    limbs,
    head,
    trunk,
    wear,
    paint,
    articulate,
    light,
    soak,
    suit,
    poses: createPoses({ body, limbs, pose }),
    guide,
    speedAura,
    shadow,
    drawShadow: castShadow({ body, limbs, joints: { head, torso: trunk } }),
    shadowCenter,
  }
}
