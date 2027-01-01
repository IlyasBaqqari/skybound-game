import * as T from 'three'

export function createMarkers({ geometry, blocks }) {
  const { mesh, white, navy, box, post, orange, group, mint } = geometry

  function finishMark(p) {
    // Keep the visual footprint exactly inside the collider.
    if (p.pool) {
      const first = blocks.children.length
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
      blocks.userData.linkGate?.(p, first)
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
    const first = blocks.children.length
    for (const k of [-1, 1]) {
      const x = p.x + (across ? 0 : k * (p.w / 2 - 0.42)),
        z = p.z + (across ? k * (p.d / 2 - 0.42) : 0)
      post(blocks, c, x, p.y, z)
    }
    if (p.wave) blocks.userData.linkGate?.(p, first)
  }

  function gateHoop(p, heading, save) {
    const g = group(blocks, p.x, p.y, p.z)
    blocks.userData.linkGate?.(p, blocks.children.length - 1)
    g.rotation.y = heading
    p.nx = -Math.sin(heading)
    p.nz = -Math.cos(heading)
    const color = save ? mint : 0xf2a33c
    const big = p.radius + 0.5
    mesh(g, new T.TorusGeometry(big, 0.42, 10, 72), navy, 0, 0, 0)
    mesh(g, new T.TorusGeometry(p.radius, 0.2, 8, 72), color, 0, 0, 0)
    for (let a = 0; a < 8; a++) {
      const padded = a % 2 === 0
      const wrap = mesh(
        g,
        collar(big, padded ? 0.92 : 0.6, padded ? 5 : 1.5),
        padded ? color : white,
        0,
        0,
        0,
      )
      wrap.rotation.z = (a * Math.PI) / 4
    }
  }

  // A padded wrap that hugs the hoop and swells in the middle.
  function collar(ring, thick, long) {
    const arc = long / ring
    const pad = new T.TorusGeometry(ring, 1, 10, 12, arc)
    const at = pad.attributes.position
    for (let i = 0; i < at.count; i++) {
      const u = (i % 13) / 12,
        turn = u * arc,
        x = Math.cos(turn) * ring,
        y = Math.sin(turn) * ring,
        r = thick * (0.44 + 0.56 * Math.pow(Math.sin(u * Math.PI), 0.35))
      at.setXYZ(i, x + (at.getX(i) - x) * r, y + (at.getY(i) - y) * r, at.getZ(i) * r)
    }
    pad.computeVertexNormals()
    return pad.rotateZ(-arc / 2)
  }
  return { finishMark, gate, gateHoop }
}
