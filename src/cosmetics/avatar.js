import { makeRunner } from './outfits.js'
import { dashGhost } from '../effects/charge.js'
import { createSpeedAura } from '../effects/speed-aura.js'
import { createPoses } from '../player/poses.js'
import * as T from 'three'

export function createAvatar({ geometry, scene }) {
  const { group } = geometry

  const runner = group(scene)
  const { body, chest, limbs, wear, paint, articulate, pose, light } = makeRunner()
  runner.add(body)
  const guide = dashGhost(body)
  scene.add(guide)
  const speedAura = createSpeedAura(scene, body)
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x132946, transparent: true, opacity: 0.32 }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const shadowCenter = new T.Vector3()
  return {
    runner,
    body,
    chest,
    limbs,
    wear,
    paint,
    articulate,
    light,
    poses: createPoses({ body, limbs, pose }),
    guide,
    speedAura,
    shadow,
    shadowCenter,
  }
}
