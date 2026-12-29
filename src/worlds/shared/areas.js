// Named 3D regions. x and z are the centre, y is the floor, and w, h and d are
// full sizes in metres. Freeform outlines store points from -0.5 to 0.5.
function local(zone, p) {
  const a = ((zone.yaw || 0) * Math.PI) / 180,
    dx = p.x - zone.x,
    dz = p.z - zone.z
  return [
    (dx * Math.cos(a) - dz * Math.sin(a)) / zone.w,
    (dx * Math.sin(a) + dz * Math.cos(a)) / zone.d,
  ]
}
export function covers(zone, p) {
  const [u, v] = local(zone, p)
  if (Math.abs(u) > 0.5 || Math.abs(v) > 0.5) return false
  if (zone.shape === 'circle') return u * u + v * v <= 0.25
  if (zone.shape !== 'polygon') return true
  let inside = false
  const { points } = zone
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i],
      [bx, bz] = points[j]
    if (az > v !== bz > v && u < ((bx - ax) * (v - az)) / (bz - az) + ax) inside = !inside
  }
  return inside
}
export function contains(zone, p) {
  return p.y >= zone.y && p.y <= zone.y + zone.h && covers(zone, p)
}
// Footprint in world metres, for the map and the editor.
export function outline(zone) {
  const points =
    zone.shape === 'polygon'
      ? zone.points
      : zone.shape === 'circle'
        ? Array.from({ length: 48 }, (_, i) => {
            const t = (i * Math.PI) / 24
            return [Math.cos(t) / 2, Math.sin(t) / 2]
          })
        : [
            [-0.5, -0.5],
            [0.5, -0.5],
            [0.5, 0.5],
            [-0.5, 0.5],
          ]
  const a = ((zone.yaw || 0) * Math.PI) / 180
  return points.map(([u, v]) => ({
    x: zone.x + u * zone.w * Math.cos(a) + v * zone.d * Math.sin(a),
    z: zone.z - u * zone.w * Math.sin(a) + v * zone.d * Math.cos(a),
  }))
}

// The existing worlds describe places by centre and radius. Give each one a
// real height range that holds its own collectibles and the ground beneath it.
export function worldZones(areas, rings, height) {
  return areas.flatMap((area, index) => {
    if (!area.radius) return []
    let low = height(area.x, area.z),
      high = low
    for (const r of rings)
      if (
        r.area === area &&
        Math.hypot(r.position.x - area.x, r.position.z - area.z) <= area.radius
      ) {
        low = Math.min(low, r.position.y)
        high = Math.max(high, r.position.y)
      }
    const y = Math.floor(low - 6)
    return {
      id: 'area:' + index,
      name: area.name,
      color: area.color,
      shape: 'circle',
      x: area.x,
      y,
      z: area.z,
      w: area.radius * 2,
      h: Math.ceil(high + 14) - y,
      d: area.radius * 2,
      yaw: 0,
    }
  })
}
