import { cloud } from '../../core/shapes.js'
import { riverX, waterline } from './valley.js'

export function createMountain({
  decks,
  surface,
  roadBridge,
  mountain,
  fieldFloor,
  geometry,
  blocks,
  wood,
  lowClouds,
}) {
  const { collectible, platform } = decks
  const { height } = surface
  const { peakX, peakZ, mountainPath, stations, highland, stationDistances, breaks, pathLength } =
    mountain
  const { group, box, navy, mint, orange, rand, mesh, white } = geometry

  function canyon() {
    for (let i = 0; i < 32; i++) {
      const z = 73 + i * 4,
        x = riverX(z)
      if (i % 3 === 0 && Math.abs(z - 135) < 54) collectible(x, 5, z)
      for (const side of [-1, 1]) {
        const u = x + side * (10 + Math.cos(z * 0.12) * 2)
        if (i % 2 === 0 && [91, 137, 179].every((bridge) => Math.abs(bridge - z) > 6.5)) {
          const y = height(u, z)
          platform(u, y + 1.15, z, 5.8, 6.5, 'rock', y + 1.15 >= waterline)
        }
      }
    }
    for (const z of [91, 179]) {
      const x = riverX(z)
      for (let i = -2; i <= 2; i++) {
        const u = x + i * 8.4
        platform(u, 18 - Math.abs(i) * 0.5, z, 7, 5, 'bridge', i !== 0)
      }
    }
    roadBridge(-216, 137, 24, 56)
  }

  function summit() {
    const cx = peakX,
      cz = peakZ
    mountainPath.length = 0
    const routeNames = ['Pine shelf', 'West saddle', 'Eagle ridge', 'Ice pass', 'Summit']
    stations.forEach((p, i) => {
      const y = height(p.x, p.z)
      const save = {
        x: p.x,
        y,
        z: p.z,
        summit: i + 1,
        kind: 'lookout',
        surface: fieldFloor,
        name: routeNames[i],
      }
      mountainPath.push(save)
      const g = group(blocks, p.x, y, p.z)
      const dir = highland.getTangentAt(stationDistances[i])
      g.rotation.y = Math.atan2(dir.x, dir.z)
      for (const k of [-1, 1]) {
        box(g, navy, 3 * k, 1.6, 0, 0.14, 3.8, 0.14)
        box(g, mint, 3 * k, 2.96, 0, 0.27, 1.4, 0.27)
        box(g, orange, k * 2.43, 3.16, 0, 1.1, 0.66, 0.06)
      }
    })
    for (let i = 0; i < breaks.length; i++) {
      const t = breaks[i],
        mid = highland.getPointAt(t)
      const dir = highland.getTangentAt(t)
      if (i % 3 === 0) {
        // Narrow, split timber bridges across the deeper cuts.
        for (const side of [-1, 1]) {
          const p = highland.getPointAt(t + (side * 3.8) / pathLength)
          const w = Math.abs(dir.x) > 0.8 ? 5.6 : 3.8,
            d = Math.abs(dir.z) > 0.8 ? 5.6 : 3.8
          platform(p.x, 10, p.z, w, d, 'bridge', true, p.y - 10)
        }
      } else if (i % 3 === 1) {
        platform(mid.x, 12, mid.z, 3.5, 3.5, 'rock', true, mid.y - 11.8)
      } else {
        const p = highland.getPointAt(t - 7 / pathLength)
        platform(p.x, 2, p.z, 4.4, 4.4, 'pad', false, p.y - 1.55).autoStep = true
        collectible(mid.x, mid.y + 2.5, mid.z)
      }
    }
    for (let i = 1; i < 90; i++) {
      const t = i / 90
      if (
        breaks.some((b) => Math.abs(b - t) * pathLength < 10) ||
        stationDistances.some((b) => Math.abs(b - t) * pathLength < 6)
      )
        continue
      const p = highland.getPointAt(t),
        dir = highland.getTangentAt(t)
      const x = p.x + dir.z * 2.2,
        z = p.z - dir.x * 2.2,
        y = height(x, z)
      if (i % 3 === 0) collectible(p.x, height(p.x, p.z), p.z)
      box(blocks, wood, x, y + 0.54, z, 0.14, 1.25, 0.14)
      box(blocks, orange, x, y + 1.13, z, 0.18, 0.27, 0.18)
      if (i % 4 === 0) {
        const g = group(blocks, p.x, height(p.x, p.z) + 0.15, p.z)
        g.rotation.y = Math.atan2(-dir.x, -dir.z)
        g.rotation.x = dir.y
        for (const k of [-1, 1])
          box(g, orange, k * 0.5, 0, 0, 1.24, 0.04, 0.28).rotation.y = -k * 0.52
      }
    }
    for (let i = 0; i < 3; i++)
      for (const k of [-1, 1])
        box(blocks, orange, cx + k * 0.6, 162.04, cz + 1 + i, 1.48, 0.05, 0.34).rotation.y =
          k * 0.55
    lowClouds.children.forEach((m) => m.geometry.dispose())
    lowClouds.clear()
    // Clouds leave a window to the valley and the eastern town.
    for (let i = 0; i < 40; i++) {
      const a = rand() * 6.28,
        r = 64 + rand() * 128
      if (Math.cos(a) > 0.02 && Math.sin(a) > -0.39) continue
      const x = cx + Math.sin(a) * r,
        z = cz + Math.cos(a) * r
      for (let j = -1; j <= 1; j++) {
        const puff = mesh(lowClouds, cloud(), white, x + j * 10, 128 + rand() * 9, z)
        puff.scale.set(15, 5 + rand() * 6, 13)
        puff.rotation.y = i + j * 2
      }
    }
  }
  return { canyon, summit }
}
