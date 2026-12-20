import { makeRunner } from './outfits.js'
import { dashGhost, afterimages } from '../effects/charge.js'
import * as T from 'three'

export function createAvatar({ geometry, scene }) {
  const { group } = geometry

  const runner = group(scene)
  const { body, limbs, wear, paint } = makeRunner()
  runner.add(body)
  const guide = dashGhost(body, limbs)
  const motionTrail = afterimages(scene, body)
  scene.add(guide)
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({ color: 0x132946, transparent: true, opacity: 0.32 }),
  )
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const shadowCenter = new T.Vector3()
  return { runner, body, limbs, wear, paint, guide, motionTrail, shadow, shadowCenter }
}
