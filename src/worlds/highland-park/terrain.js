import * as T from 'three'

export function createHighlandTerrain() {
  // One continuous high-resolution terrain surface. The trail is cut into its
  // contours before the geometry and the physics height samples are generated.
  const peakX = -38,
    peakZ = -214
  const mountainWaypoints = [
    [-148, -98, 38],
    [-127, -123, 39],
    [-105, -147, 42],
    [-113, -164, 46],
    [-134, -190, 51],
    [-130, -223, 58],
    [-108, -252, 64],
    [-82, -280, 71],
    [-49, -294, 76],
    [-12, -284, 82],
    [14, -260, 88],
    [25, -230, 94],
    [18, -206, 99],
    [4, -221, 105],
    [0, -245, 110],
    [-20, -262, 116],
    [-53, -263, 122],
    [-77, -248, 127],
    [-87, -217, 131],
    [-70, -196, 137],
    [-62, -219, 144],
    [-46, -238, 150],
    [-28, -230, 157],
    [-38, -214, 162],
  ].map(([x, z, y]) => new T.Vector3(x, y, z))
  const highland = new T.CatmullRomCurve3(mountainWaypoints)
  highland.arcLengthDivisions = 1500
  const pathLength = highland.getLength()
  const traverse = Array.from({ length: 181 }, (_, i) => highland.getPointAt(i / 180))
  const stationDistances = [0.13, 0.345, 0.54, 0.765, 1]
  const stations = stationDistances.map((t) => highland.getPointAt(t))
  const breaks = [0.065, 0.19, 0.278, 0.409, 0.478, 0.608, 0.69, 0.823, 0.912]
  const mountainPath = []

  function highlandDetail(x, z) {
    let d = Infinity,
      t = 0,
      y = 0,
      closest = 0
    for (let i = 1; i < traverse.length; i++) {
      const a = traverse[i - 1],
        b = traverse[i]
      if (Math.abs(a.x - x) > 18 || Math.abs(a.z - z) > 18) continue
      const dx = b.x - a.x,
        dz = b.z - a.z
      const f = T.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
      const q = (a.x + dx * f - x) ** 2 + (a.z + dz * f - z) ** 2
      if (q < d) {
        d = q
        t = (i - 1 + f) / 180
        y = a.y + (b.y - a.y) * f
        closest = i
      }
    }
    return { distance: Math.sqrt(d), t, y, closest }
  }

  function alpineHeight(x, z, base) {
    const u = x - peakX,
      v = z - peakZ
    const r = Math.hypot(u * 0.92, v),
      a = Math.atan2(v, u)
    const blend = T.MathUtils.smoothstep(r, 87, 154)
    const rib = Math.sin(6 * a + 0.032 * r) * 0.064 + Math.sin(11 * a - 0.024 * r) * 0.036
    const irregular =
      Math.sin(x * 0.16 + z * 0.08) * 2.8 +
      Math.cos(z * 0.31 - x * 0.12) * 1.45 +
      Math.sin(x * 0.52 + z * 0.24) * 0.84
    const face =
      T.MathUtils.smoothstep(v, 1, 18) * (1 - T.MathUtils.smoothstep(Math.abs(u - v * 0.38), 8, 29))
    const shoulder = 1 - T.MathUtils.smoothstep(r, 10, 106)
    const radius = r * (1 + rib)
    let y = 162 - 1.23 * radius + irregular * T.MathUtils.smoothstep(r, 5, 23)
    y += 6 * Math.cos(a * 3) * Math.sin(r * 0.06)
    y -= face * shoulder * 49
    // Satellite crags and saddles break up the silhouette.
    for (const [px, pz, h, k] of [
      [-96, -232, 107, 1.48],
      [9, -251, 119, 1.54],
      [-66, -164, 76, 1.35],
      [33, -183, 77, 1.42],
    ]) {
      y = Math.max(y, h - Math.hypot(x - px, z - pz) * k + irregular)
    }
    y = T.MathUtils.lerp(Math.max(base, y), base, blend)
    const trail = highlandDetail(x, z)
    if (trail.distance < 13) {
      const width = stationDistances.some((t) => Math.abs(t - trail.t) * pathLength < 5)
        ? 4.8
        : 2.75
      const edge = T.MathUtils.smoothstep(trail.distance, width, 12)
      let cut = 0
      for (let i = 0; i < breaks.length; i++) {
        const gap = i % 3 === 0 ? 7 : 4
        const along = Math.abs(trail.t - breaks[i]) * pathLength
        cut = Math.max(
          cut,
          (1 - T.MathUtils.smoothstep(along, gap - 1.6, gap + 1.4)) * (9 + (i % 3) * 3),
        )
      }
      y = T.MathUtils.lerp(trail.y - cut, y, edge)
    }
    return T.MathUtils.lerp(162, y, T.MathUtils.smoothstep(r, 5.5, 9))
  }
  return {
    peakX,
    peakZ,
    highland,
    pathLength,
    traverse,
    stationDistances,
    stations,
    breaks,
    mountainPath,
    highlandDetail,
    alpineHeight,
  }
}
