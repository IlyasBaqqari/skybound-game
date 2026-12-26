import * as T from 'three'

// The basket hangs 3.5 below the origin and the envelope rises 2 above it.
export function makeBalloon({ mesh, box, navy }, root, color) {
  const outline = [
    [0.46, -2.2],
    [0.65, -1.66],
    [1.52, -0.46],
    [1.72, 0.4],
    [1.54, 1.19],
    [0.98, 1.78],
    [0, 2],
  ].map((p) => new T.Vector2(...p))
  for (let i = 0; i < 12; i++) {
    const panel = new T.LatheGeometry(outline, 2, (i * Math.PI) / 6, Math.PI / 6)
    mesh(root, panel, i % 2 ? 0xfff7d7 : color, 0, 0, 0)
  }
  for (const k of [-1, 1]) box(root, navy, k * 0.36, -2.6, 0, 0.05, 1, 0.05)
  box(root, 0xb8672e, 0, -3.2, 0, 0.87, 0.65, 0.87)
}
