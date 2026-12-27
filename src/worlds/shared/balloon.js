import * as T from 'three'

// The basket hangs 3.6 below the origin and the envelope rises 2 above it.
export function makeBalloon({ mesh, box, navy }, root, color) {
  const gores = 12
  for (let i = 0; i < gores; i++) {
    const profile = [
      // Closed at the mouth, since nothing is drawn inside.
      [0, -2.05],
      [0.44, -2.2],
      [0.72, -1.7],
      [1.2, -1.05],
      [1.6, -0.3],
      [1.76, 0.45],
      [1.62, 1.15],
      [1.18, 1.7],
      [0.6, 1.97],
      [0, 2.04],
    ].map((p) => new T.Vector2(...p))
    mesh(
      root,
      new T.LatheGeometry(profile, 3, (i * Math.PI * 2) / gores, (Math.PI * 2) / gores),
      i % 3 === 0 ? 0xfff0cf : i % 3 === 1 ? color : 0x2c6f86,
      0,
      0,
      0,
    )
  }
  for (const k of [-1, 1])
    for (const l of [-1, 1]) {
      const rope = mesh(
        root,
        new T.CylinderGeometry(0.018, 0.018, 0.95, 5),
        navy,
        k * 0.34,
        -2.6,
        l * 0.34,
      )
      rope.rotation.z = -k * 0.06
    }
  box(root, 0xa9683a, 0, -3.25, 0, 0.84, 0.6, 0.84, 0.1)
  box(root, 0x6f4327, 0, -2.94, 0, 0.94, 0.12, 0.94, 0.05)
}
