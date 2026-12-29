import * as T from 'three'

// Finds which copy in a list of instances a ray meets. Far plants are drawn
// simply or not at all, so this reads the list rather than what is on screen.
const caster = new T.Raycaster(),
  probe = new T.Mesh(),
  matrix = new T.Matrix4(),
  ball = new T.Sphere()
probe.matrixAutoUpdate = false

export const hidden = (data, n) => !data[n * 16 + 4] && !data[n * 16 + 5] && !data[n * 16 + 6]

function around({ shape, data, count }) {
  const all = new T.Sphere().makeEmpty()
  for (let n = 0; n < count; n++)
    if (!hidden(data, n))
      all.union(ball.copy(shape.boundingSphere).applyMatrix4(matrix.fromArray(data, n * 16)))
  return all
}
// Clear `bounds` on the list whenever a copy moves.
// `skip` says which copies the ray goes through.
export function hitCopies(list, ray, skip = () => false) {
  const { shape, data, count } = list
  if (!shape.boundingSphere) shape.computeBoundingSphere()
  list.bounds ??= around(list)
  if (!ray.intersectsSphere(list.bounds)) return null
  caster.ray.copy(ray)
  probe.geometry = shape
  let best = null
  for (let n = 0; n < count; n++) {
    if (hidden(data, n)) continue
    matrix.fromArray(data, n * 16)
    ball.copy(shape.boundingSphere).applyMatrix4(matrix)
    if (!ray.intersectsSphere(ball)) continue
    probe.matrixWorld.copy(matrix)
    const [found] = caster.intersectObject(probe, false)
    if (found && (!best || found.distance < best.distance) && !skip(n)) best = { ...found, n }
  }
  return best
}
