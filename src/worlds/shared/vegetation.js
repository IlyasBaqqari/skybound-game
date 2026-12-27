import { streets, islandPaths, atLava } from '../solara-isles/isles.js'
import { byPath } from '../saffron-rift/rift.js'
import { nearRoad } from '../highland-park/valley.js'
import * as T from 'three'

export function createVegetation({
  geometry,
  stands,
  platforms,
  session,
  route,
  surface,
  water,
  region,
  mountain,
  airSchool,
}) {
  const { rand } = geometry
  const { height } = surface
  const { wet } = water
  const { highlandDetail } = mountain

  function vegetation() {
    // World files place their own plants.
    if (region.file) return
    stands.clear()
    const solids = platforms.slice()
    const near = (x, z, r) =>
      solids.some((p) => Math.abs(p.x - x) < p.w / 2 + r && Math.abs(p.z - z) < p.d / 2 + r)
    function onRoad(x, z) {
      if (session.mode) return route.some((p) => Math.hypot(p.x - x, p.z - z) < 9)
      return nearRoad(x, z)
    }
    const species = Array.from({ length: 10 }, () => [])
    function plant(x, z, h, type) {
      const y = height(x, z)
      if (session.mode && (wet(x, z) || (session.mode > 3 && session.mode !== 16 && y > 60))) return
      if (
        !session.mode &&
        !region.worldIndex &&
        (wet(x, z) || y > 88 || (z < -90 && highlandDetail(x, z).distance < 4))
      )
        return
      species[type].push([x, y - h * 0.05, z, h])
      if (type < 6)
        platforms.push({ x, z, y: y + h * 0.63, w: h * 0.084, d: h * 0.084, kind: 'tree' })
    }
    if (region.isles) {
      for (let i = 0; i < 25200; i++) {
        const x = (rand() - 0.5) * 973,
          z = (rand() - 0.5) * 973,
          y = height(x, z)
        if (y < 6.9 || y > 101 || atLava(x, z) || Math.hypot(x - 392, z - 399) < 12) continue
        const tree = i % 3 === 0
        if (
          near(x, z, tree ? 3 : 1.3) ||
          Math.abs(height(x + 1, z) - y) + Math.abs(height(x, z - 1) - y) > 0.93
        )
          continue
        if (tree) {
          if (
            streets.some((path) =>
              path.some((p) => Math.abs(x - p.x) < 4 && Math.abs(z - p.z) < 4),
            ) ||
            islandPaths.some((path) =>
              path.some((p) => Math.abs(x - p.x) < 3.5 && Math.abs(z - p.z) < 3.5),
            )
          )
            continue
          const orchard = Math.hypot(x - 285, z - 278) < 69
          const t = orchard
            ? 4
            : y < 14 || rand() < 0.32
              ? i % 2
              : rand() < 0.17
                ? 3
                : rand() < 0.5
                  ? 5
                  : 2
          plant(x, z, 6 + rand() * (y > 27 ? 15 : 10), t)
        } else plant(x, z, 0.64 + rand() * 2.35, 6 + (i % 4))
      }
      for (const [x, z] of [
        [381, 400],
        [398, 386],
        [368, 393],
        [400, 407],
        [386, 373],
        [360, 380],
      ])
        plant(x, z, 12 + rand() * 5, 0)
    } else if (region.rift) {
      for (let i = 0; i < 8000; i++) {
        const x = (rand() - 0.5) * 648,
          z = (rand() - 0.5) * 648,
          y = height(x, z)
        const tree = i % 4 === 0
        if (
          y < 5.6 ||
          y > 79 ||
          Math.hypot(x, z) < 112 ||
          Math.hypot(x + 258, z - 256) < 12 ||
          byPath(x, z) ||
          near(x, z, tree ? 3 : 1)
        )
          continue
        if (Math.abs(height(x + 1, z) - y) + Math.abs(height(x, z + 1) - y) > 1.12) continue
        if (tree) {
          if (y < 13 || (x > 180 && z < -176)) plant(x, z, 6 + rand() * 9, rand() < 0.86 ? 0 : 3)
          else if (rand() < 0.47) plant(x, z, 2 + rand() * 3, 2)
        } else {
          const crystal = Math.hypot(x - 76, z - 246) < 87
          plant(
            x,
            z,
            crystal ? 1 + 4 * rand() : 0.48 + rand() * 1.65,
            crystal ? 9 : rand() < 0.4 ? 8 : i % 3 ? 6 : 7,
          )
        }
      }
      for (const [x, z] of [
        [-270, 245],
        [-245, 262],
        [-240, 250],
        [-268, 232],
        [-217, 249],
      ])
        plant(x, z, 9 + rand() * 5, 0)
    } else {
      if (!session.mode) {
        for (const [x, z] of [
          [25, 119],
          [55, 125],
          [89, 116],
        ])
          plant(x, z, 5.6, 2)
        for (let i = 0; i < 90; i++) {
          const a = i * 2.4,
            r = 56 + Math.sin(i * 35) * 6
          const x = 62 + r * Math.cos(a) * 1.14,
            z = 120 + r * Math.sin(a) * 0.87
          if (z > 154 || nearRoad(x, z) || near(x, z, 4) || Math.abs(z - 120) < 9) continue
          plant(x, z, 3.7 + 2.2 * Math.sin(i), i % 3)
        }
      }
      if (!session.mode)
        for (let i = 0; i < 105; i++) {
          const a = i * 2.4,
            x = -220 + Math.cos(a) * (65 + 7 * Math.sin(i)),
            z = 10 + Math.sin(a) * 61
          if (near(x, z, 4) || nearRoad(x, z) || wet(x, z)) continue
          plant(x, z, 5 + 2 * Math.sin(i * 2), i % 4)
        }
      if (!session.mode)
        for (const [x, z, h, t] of [
          [-9, -7, 8, 2],
          [11, -10, 8, 0],
          [-15, -18, 8, 4],
          [15, -22, 7, 3],
          [-14, 6, 7, 0],
          [16, 4, 7, 2],
          [-29, -34, 8, 5],
        ])
          plant(x, z, h, t)
      for (let i = 0; i < (session.mode ? 2000 : 6500); i++) {
        const x = (rand() - 0.5) * (session.mode ? 305 : 646),
          z = (rand() - 0.5) * (session.mode ? 285 : 646)
        const forest = !session.mode && Math.hypot((x + 128) * 1.12, z + 116) < 94
        const desert = session.mode === 2 || (!session.mode && Math.hypot(x + 216, z - 135) < 72)
        const pine = forest || z < -168 || session.mode === 3
        const tree = i % 4 === 0 || (forest && i % 3 === 0)
        if (
          !session.mode &&
          (Math.hypot(x + 255, z + 242) < 24 ||
            Math.hypot(x - 66, z - 180) < 18 ||
            (Math.abs(x - 164) < 36 && Math.abs(z + 80) < 36) ||
            (Math.abs(x + 38) < 34 && Math.abs(z + 246) < 36))
        )
          continue
        if (airSchool() && route.slice(1).some((p) => Math.hypot(x - p.x, z - p.z) < 44)) continue
        if (
          near(x, z, tree ? 3 : 0.42) ||
          onRoad(x, z) ||
          (!session.mode && Math.hypot(x + 21, z + 2) < 6)
        )
          continue
        if (tree) {
          if (
            !session.mode &&
            !forest &&
            (Math.sin(x * 0.057) + Math.cos(z * 0.05) < -0.48 || Math.hypot(x, z) < 36)
          )
            continue
          if (desert) {
            plant(x, z, 1 + rand() * 2, 9)
            continue
          }
          plant(
            x,
            z,
            (pine ? 8 : 5) + rand() * (forest ? 11 : 7),
            pine
              ? Math.floor(rand() * 2)
              : session.mode === 2
                ? 3 + Math.floor(rand() * 2)
                : 2 + Math.floor(rand() * 4),
          )
        } else
          plant(
            x,
            z,
            desert ? 1 + rand() : 0.45 + rand() * 0.9,
            desert ? 9 : 6 + Math.floor(rand() * 3),
          )
      }
      if (session.mode === 16)
        for (let i = 0; i < 900; i++) {
          const x = rand() * 260 - 56,
            z = -320 + rand() * 159
          const y = height(x, z)
          if (
            y < 38 ||
            wet(x, z) ||
            near(x, z, 3) ||
            onRoad(x, z) ||
            (Math.abs(x - 1) < 14 && z > -276)
          )
            continue
          if (Math.abs(y - height(x + 1, z)) + Math.abs(y - height(x, z + 1)) > 1.85) continue
          plant(x, z, 4 + rand() * 7, i % 2)
        }
      // Concentrate tall pines on both sides of the mountain approach.
      if (!session.mode)
        for (let i = 0; i < 580; i++) {
          const t = rand(),
            side = (rand() - 0.5) * 100,
            x = -148 + 110 * t + side,
            z = -98 - 148 * t + side * 0.7
          if (t > 0.79 || near(x, z, 3) || onRoad(x, z)) continue
          plant(x, z, 7 + rand() * 13, i % 2)
        }
    }
    const place = new T.Matrix4(),
      size = new T.Vector3()
    for (let t = 0; t < 10; t++) {
      const count = species[t].length
      if (!count) continue
      const data = new Float32Array(count * 16)
      species[t].forEach(([x, y, z, h], i) =>
        place
          .makeRotationY(rand() * 6.28)
          .scale(size.set(h, h, h))
          .setPosition(x, y, z)
          .toArray(data, i * 16),
      )
      stands.add({ world: region.worldIndex, species: t, data, count })
    }
  }
  return { vegetation }
}
