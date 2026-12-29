import * as T from 'three'

// Cuts a land shape as a stroke digs into it. Building the shape again takes too long to do
// for every step, so this only trims the faces the stroke has just reached. The shape is
// built again properly once the stroke is over.
const spare = 30000
const lerp = (a, b, t) => a + (b - a) * t

export function createTrimmer() {
  const local = new T.Box3(),
    turn = new T.Matrix4()

  // Leave room at the end of each list for the pieces that faces are cut into.
  function roomy(geometry) {
    const { userData, attributes } = geometry
    if (userData.used !== undefined) return
    const { count } = attributes.position
    userData.used = count
    for (const [name, from] of Object.entries(attributes)) {
      const list = new Float32Array((count + spare) * from.itemSize)
      list.set(from.array)
      geometry.setAttribute(name, new T.BufferAttribute(list, from.itemSize))
    }
    geometry.setDrawRange(0, count)
  }

  // Take what `hole` has dug inside `box` out of a shape's mesh. False when it needs building
  // again instead.
  return function trim(mesh, hole, box) {
    const { geometry } = mesh
    if (geometry.index) return false
    roomy(geometry)
    mesh.updateWorldMatrix(true, false)
    const { userData } = geometry,
      lists = Object.values(geometry.attributes),
      place = geometry.attributes.position.array,
      m = mesh.matrixWorld.elements,
      { min, max } = local.copy(box).applyMatrix4(turn.copy(mesh.matrixWorld).invert()),
      finest = Math.min(0.8, hole.radius * 0.22),
      start = userData.used,
      gone = []
    // A point is all its numbers in one list, with where it is in the world on the end.
    const size = lists.reduce((sum, { itemSize }) => sum + itemSize, 0)
    function read(n) {
      const p = []
      for (const { array, itemSize } of lists)
        for (let i = 0; i < itemSize; i++) p.push(array[n * itemSize + i])
      const [x, y, z] = place.subarray(n * 3)
      p.push(
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
      )
      return p
    }
    const between = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)),
      away = (p) => hole.away(p[size], p[size + 1], p[size + 2]),
      far = (a, b) =>
        Math.hypot(a[size] - b[size], a[size + 1] - b[size + 1], a[size + 2] - b[size + 2])
    // What is left of a face: itself when nothing was dug, or a list of smaller ones.
    function cut(face, depth = 0) {
      const [a, b, c] = face,
        lo = [0, 1, 2].map((i) => Math.min(a[size + i], b[size + i], c[size + i])),
        hi = [0, 1, 2].map((i) => Math.max(a[size + i], b[size + i], c[size + i]))
      if (!hole.reaches(...lo, ...hi)) return face
      if (Math.max(far(a, b), far(b, c), far(c, a)) > finest && depth < 6) {
        const [ab, bc, ca] = [between(a, b, 0.5), between(b, c, 0.5), between(c, a, 0.5)],
          parts = [
            [a, ab, ca],
            [ab, b, bc],
            [ca, bc, c],
            [ab, bc, ca],
          ],
          left = parts.map((part) => cut(part, depth + 1))
        if (left.every((part, i) => part === parts[i])) return face
        return left.flatMap((part, i) => (part === parts[i] ? [part] : part))
      }
      const values = face.map(away)
      if (values.every((v) => v > 0)) return face
      if (values.every((v) => v <= 0)) return []
      const kept = []
      for (let i = 0; i < 3; i++) {
        const n = (i + 1) % 3
        if (values[i] > 0) kept.push(face[i])
        if (values[i] > 0 === values[n] > 0) continue
        // Worked out from the same end for both faces along an edge.
        let [inside, outside] = values[i] > 0 ? [face[i], face[n]] : [face[n], face[i]]
        for (let step = 0; step < 7; step++) {
          const middle = between(inside, outside, 0.5)
          if (away(middle) > 0) inside = middle
          else outside = middle
        }
        kept.push(inside)
      }
      return kept.length === 4
        ? [
            [kept[0], kept[1], kept[2]],
            [kept[0], kept[2], kept[3]],
          ]
        : [kept]
    }
    for (let n = 0; n < start; n += 3) {
      const k = n * 3
      if (
        (place[k] < min.x && place[k + 3] < min.x && place[k + 6] < min.x) ||
        (place[k] > max.x && place[k + 3] > max.x && place[k + 6] > max.x) ||
        (place[k + 2] < min.z && place[k + 5] < min.z && place[k + 8] < min.z) ||
        (place[k + 2] > max.z && place[k + 5] > max.z && place[k + 8] > max.z) ||
        (place[k + 1] < min.y && place[k + 4] < min.y && place[k + 7] < min.y) ||
        (place[k + 1] > max.y && place[k + 4] > max.y && place[k + 7] > max.y) ||
        (place[k] === place[k + 3] &&
          place[k + 1] === place[k + 4] &&
          place[k + 2] === place[k + 5])
      )
        continue
      const face = [read(n), read(n + 1), read(n + 2)],
        left = cut(face)
      if (left === face) continue
      if ((userData.used + left.length * 3) * 3 > place.length) return false
      gone.push(n)
      for (const part of left)
        for (const p of part) {
          let from = 0
          for (const { array, itemSize } of lists) {
            for (let i = 0; i < itemSize; i++) array[userData.used * itemSize + i] = p[from++]
          }
          userData.used++
        }
    }
    if (!gone.length) return true
    const { position } = geometry.attributes
    for (const n of gone) {
      // All three corners in one spot, so nothing is drawn.
      for (let i = 3; i < 9; i++) place[n * 3 + i] = place[n * 3 + (i % 3)]
      position.addUpdateRange(n * 3, 9)
    }
    for (const list of lists) {
      if (userData.used > start)
        list.addUpdateRange(start * list.itemSize, (userData.used - start) * list.itemSize)
      list.needsUpdate = userData.used > start || list === position
    }
    geometry.setDrawRange(0, userData.used)
    return true
  }
}
