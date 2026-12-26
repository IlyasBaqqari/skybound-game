import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Soft shapes for the runner, and a way to sew each outfit into a few meshes.

// A box with the corners squeezed out of it. The rounder it is, the closer it
// gets to an egg, so helmets swell and small plates keep their edges.
export function pillow(w, h, d, r = 0) {
  const least = Math.min(w, h, d),
    round = Math.min(1, Math.max(r / (least * 0.42), least > 0.55 ? 0.93 : 0)),
    broad = Math.max(w, h, d)
  const power = T.MathUtils.lerp(11, least > 0.5 ? 2.7 : 3.4, round)
  const parts = broad > 0.6 && least > 0.2 ? 11 : broad > 0.14 ? 7 : 4
  const g = new T.BoxGeometry(1, 1, 1, parts, parts, parts),
    { position, normal } = g.attributes,
    grow = 1 + 0.045 * round
  const size = [w * grow * 0.5, h * grow * 0.5, d * grow * 0.5]
  for (let i = 0; i < position.count; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.tan(v * 1.5))
    const k = p.reduce((sum, v) => sum + Math.abs(v) ** power, 0) ** (-1 / power)
    const at = p.map((v) => v * k)
    position.setXYZ(i, at[0] * size[0], at[1] * size[1], at[2] * size[2])
    const n = at.map((v, a) => (Math.sign(v) * Math.abs(v) ** (power - 1)) / size[a]),
      l = Math.hypot(...n) || 1
    normal.setXYZ(i, n[0] / l, n[1] / l, n[2] / l)
  }
  return g
}

// Join everything in a group that shares a paint. Outfits hold dozens of small
// parts, and this leaves one draw for each colour.
export function sew(group) {
  const byPaint = new Map(),
    inverse = new T.Matrix4()
  group.updateWorldMatrix(true, true)
  inverse.copy(group.matrixWorld).invert()
  const emptied = []
  const gather = (node) => {
    for (const child of [...node.children]) {
      if (child.isMesh) {
        if (!byPaint.has(child.material)) byPaint.set(child.material, [])
        let g = child.geometry.clone()
        if (g.index) g = g.toNonIndexed()
        for (const name of Object.keys(g.attributes))
          if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
        g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, child.matrixWorld))
        // A mirrored part turns inside out unless its triangles are reversed.
        if (child.matrixWorld.determinant() < 0)
          for (const { array } of Object.values(g.attributes))
            for (let i = 0; i < array.length; i += 9)
              for (let k = 0; k < 3; k++)
                [array[i + 3 + k], array[i + 6 + k]] = [array[i + 6 + k], array[i + 3 + k]]
        byPaint.get(child.material).push(g)
        node.remove(child)
      } else if (!child.userData.form && !child.userData.limb) {
        gather(child)
        emptied.push(child)
      }
    }
  }
  gather(group)
  for (const node of emptied) node.removeFromParent()
  for (const [material, parts] of byPaint) group.add(new T.Mesh(mergeGeometries(parts), material))
}
