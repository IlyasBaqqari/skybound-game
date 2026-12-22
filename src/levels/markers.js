import * as T from 'three'

export function createMarkers({ geometry, blocks }) {
  const { mesh, white, navy, box, orange, group, mint } = geometry

  function finishMark(p) {
    // Keep the visual footprint exactly inside the collider.
    if (p.pool) {
      for (let j = 0; j < 48; j++) {
        const a = (j * Math.PI) / 24
        const m = mesh(
          blocks,
          new T.RingGeometry(p.poolRadius - 1.65, p.poolRadius, 3, 1, a, Math.PI / 24),
          j % 2 ? white : navy,
          p.x,
          p.y + 0.19,
          p.z,
        )
        m.rotation.x = -Math.PI / 2
      }
      return
    }
    const nx = Math.max(6, Math.round(p.w / 1.35)),
      nz = Math.max(6, Math.round(p.d / 1.35))
    const w = (p.w - 0.32) / nx,
      d = (p.d - 0.32) / nz
    box(blocks, orange, p.x, p.y + 0.11, p.z, p.w, 0.045, p.d)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        box(
          blocks,
          (i + j) % 2 ? white : navy,
          p.x + w * (i + 0.5 - nx / 2),
          p.y + 0.14,
          p.z + d * (j + 0.5 - nz / 2),
          w,
          0.025,
          d,
        )
      }
  }

  function gate(p, c, across = false) {
    for (const k of [-1, 1]) {
      const x = p.x + (across ? 0 : k * (p.w / 2 - 0.42)),
        z = p.z + (across ? k * (p.d / 2 - 0.42) : 0)
      box(blocks, navy, x, p.y + 2, z, 0.23, 4, 0.23)
      box(blocks, c, x, p.y + 3, z, 0.33, 2, 0.33)
    }
  }

  function gateHoop(p, heading, save) {
    const g = group(blocks, p.x, p.y, p.z)
    g.rotation.y = heading
    p.nx = -Math.sin(heading)
    p.nz = -Math.cos(heading)
    const color = save ? mint : 0xff991d
    for (const [r, t, c] of [
      [p.radius + 0.6, 0.6, navy],
      [p.radius, 0.42, color],
      [p.radius + 1.3, 0.14, white],
    ]) {
      mesh(g, new T.TorusGeometry(r, t, 8, 64), c, 0, 0, 0)
    }
    for (let a = 0; a < 12; a++) {
      const tab = group(g)
      tab.rotation.z = (a * Math.PI) / 6
      box(
        tab,
        a % 3 ? white : color,
        0,
        p.radius + 0.5,
        0,
        a % 3 ? 0.36 : 1.2,
        a % 3 ? 1.6 : 3.1,
        1.4,
      )
    }
  }
  return { finishMark, gate, gateHoop }
}
