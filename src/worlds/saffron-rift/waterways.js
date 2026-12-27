import { matter } from '../../core/art.js'
import { hull, turned } from '../../core/shapes.js'
const { cos, sin, PI, hypot, abs, max } = Math
import { teal, bronze, indigo, gilt, ivory, ember, umber } from './palette.js'

export function sandVault(kit) {
  const { g, mesh, stone, cyl, power, solid, arch, line, wall } = kit
  // Sand Vault: a broken hypostyle hall, then a vault through the inner nave.
  const tomb = []
  for (let k of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const x = -82 + 14 * k,
        z = -236 + k * (i - 3.5) * 10
      tomb.push([x, z, 43 + (k < 0 ? i : 7 - i) * 1.46, 6, 'masonry'])
      const u = x + k * 11
      solid(u, 58.325, z, 3.8, 3.8).radius = 1.9
      solid(u, 59.675, z, 5, 10, 'bridge', 58.325)
      const column = mesh(
        g,
        turned(
          [
            [2.3, 16.4],
            [2.3, 15.8],
            [1.5, 14.4],
            [1.62, 14],
            [1.62, 13.4],
            [1.42, 13.1],
            [1.62, 6],
            [1.66, 1.7],
            [2, 1.3],
            [2.1, 0.7],
            [2.3, 0.6],
            [2.3, -1],
          ],
          20,
        ),
        ivory,
        u,
        42,
        z,
      )
      column.userData.matter = matter.stone
      cyl(teal, u, 55.7, z, 1.7, 1.7, 0.36, 20)
      stone(0xcf9468, u, 59, z, 5, 1.35, 10)
    }
  const vault = line(null, tomb, 'masonry', false)
  wall(-82, -274, 61, 23, 2)
  for (const i of [7, 8]) {
    power(vault[i], 'dash')
    vault[i].dashTo = vault[15 - i]
  }
  for (let j = 0; j < 3; j++) arch(-82, 42, -252 + j * 16, 11, 0, j === 1 ? teal : indigo)
}

export function copperMine(kit) {
  const { g, box, group, height, stone, gem, pad, power, arrow, jetty } = kit
  // The corkscrew haul road descends through the open pit to the flooded mine.
  const pit = []
  for (let i = 0; i < 22; i++) {
    const r = 51 - i * 1.55,
      a = i * 0.368 + 0.63
    const x = 223 - r * cos(a),
      z = 235 - r * sin(a)
    const p = pad(x, z, max(7, 49 - 1.93 * i), 7.8, i % 4 ? 'timber' : 'rock')
    pit.push(p)
    if (i % 4 === 1) {
      const b = a - 0.12,
        u = 223 - (r + 2) * cos(b),
        v = 235 - (r + 2) * sin(b)
      stone(umber, u, p.y + 2.1, v, 0.27, 4.3, 0.27)
      gem(gilt, u, p.y + 4.3, v, 0.52)
    }
    if (i) arrow(pit[i - 1], p, ivory)
  }
  for (const i of [10, 17, 21]) power(pit[i], 'jump')
  jetty(223, 235, pit[21], 3)
  for (let j = 0; j < 3; j++) {
    const x = 223 + 54 * cos(j * 2),
      z = 235 + 54 * sin(j * 2)
    const crane = group(g, x, height(x, z), z)
    crane.rotation.y = -j * 2
    for (const k of [-1, 1]) box(crane, umber, k * 1.35, 8, 0, 0.5, 16, 0.5)
    for (let i = 0; i < 8; i++)
      box(crane, bronze, 0, i * 2 + 1, 0, 0.21, 3.45, 0.27).rotation.z = (i % 2 ? 1 : -1) * 0.94
    box(crane, gilt, -6, 16, 0, 23, 0.85, 1.65)
    box(crane, indigo, -16, 9, 0, 0.11, 14, 0.11)
    box(crane, umber, -16, 2, 0, 3, 2, 2.6)
  }
}

export function blueLocks(kit) {
  const { stone, hoop, pad, solid, line, jetty } = kit
  // Broken floodgates, a slalom between chains and gate wheels.
  const locks = []
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    locks.push([
      -82 + 39 * cos(a),
      229 + 27 * sin(a),
      10.3 + 1.55 * cos(a * 3),
      8,
      i % 3 ? 'timber' : 'span',
    ])
  }
  const lockRun = line('Lockstep', locks.slice(1, 15), 'timber')
  jetty(-125, 215, lockRun[7], 3)
  jetty(-51, 257, lockRun[0], 3)
  for (const [x, z, y] of [locks[0], locks[15]]) pad(x, z, y, 8, 'timber')
  pad(-74, 202, 9.8, 7, 'timber', 6, false)
  for (const k of [-1, 1]) {
    const x = -82 + k * 11
    solid(x, 17, 229, 3, 4)
    stone(umber, x, 8, 229, 3, 18, 4)
    hoop(bronze, x, 14, 231.3, 4, 0.56)
    for (let j = 0; j < 4; j++) stone(umber, x, 14, 231.3, 0.33, 8, 0.35).rotation.z = (j * PI) / 4
  }
  solid(-82, 16.625, 229, 25, 4, 'bridge', 15.375)
  stone(teal, -82, 16, 229, 25.05, 1.25, 4.05)
}

export function prismBeds(kit) {
  const { height, rand, gem, power, line } = kit
  // Iridescent salt chimneys, with a cut through the crystal garden.
  const crystals = []
  for (let i = 0; i < 14; i++) {
    const a = (i * PI) / 7
    const gap = [3, 4, 10, 11].includes(i)
    const x = gap ? 11 * Math.sign(cos(a)) : 32 * cos(a)
    const z = gap ? 9.8 * Math.sign(sin(a * 2)) : 16 * sin(a * 2)
    crystals.push([76 + x, 246 + z, 37.1 + 4.5 * (1 - cos(a)), gap ? 6.4 : 7.5, 'salt'])
  }
  const thread = line('Glass Thread', crystals, 'salt')
  // The crossing of the figure eight is broken. Dash across either way.
  for (const j of [3, 4, 10, 11]) {
    power(thread[j], 'dash')
    thread[j].dashTo = thread[j < 7 ? 7 - j : 21 - j]
  }
  growCrystals()
  function growCrystals() {
    for (let i = 0; i < 95; i++) {
      const x = 76 + rand() * 94 - 47,
        z = 246 + rand() * 92 - 46
      if (
        crystals.some(([u, v]) => hypot(x - u, z - v) < 9) ||
        (abs(x - 76) < 9 && abs(z - 246) < 19)
      )
        continue
      for (let j = 0; j < 3; j++) {
        const h = 2 + rand() * 10
        const crystal = gem(
          [0x7fd3d6, 0x9a78c4, 0xf0c4d8][j],
          x + j,
          height(x, z) + h * 0.34,
          z,
          h * 0.63,
        )
        crystal.scale.x = crystal.scale.z = 0.18
        crystal.rotation.z = (j - 1) * 0.33
      }
    }
  }
}

export function sailport(kit) {
  const { g, mesh, pad, sail, dome, line, jetty } = kit
  function boat(x, y, z, w, l, c, turn) {
    for (const [tone, drop, k] of [
      [c, 0, 1],
      [ivory, 0.06, 1.035],
    ]) {
      const o = mesh(
        g,
        hull(w * k, k > 1 ? 0.3 : 2.6, l * (k > 1 ? 1.02 : 1)),
        tone,
        x,
        y + drop,
        z,
      )
      o.rotation.y = turn
      o.userData.matter = matter.wood
    }
  }
  // Sailport: hop along hulls and loading jetties across the lagoon.
  const harbor = []
  for (let i = 0; i < 16; i++) {
    const n = i < 8 ? i : 15 - i
    const x = 196 + n * 12,
      z = -76 + (i < 8 ? 1 : -1) * (12 + 7 * sin(n * 0.81))
    harbor.push([x, z, 9 + 1.66 * sin(n * 1.25), 8, 'timber', 7])
    if (i % 3 === 1) {
      sail(x + 2.9, harbor[i][2], z, 12, i * 0.45, i % 2 ? ember : teal)
      boat(x, harbor[i][2] - 0.34, z, 7.8, 12.5, i % 2 ? bronze : 0x3f6f78, PI / 2)
    }
  }
  // A moored ferry in the centre of the harbour, reachable from the piers.
  const ferry = pad(238, -76, 8.2, 8, 'timber', 11, false)
  sail(241, ferry.y, -74, 12, 0, teal)
  boat(238, ferry.y - 0.34, -76, 9, 18, ember, 0)
  const port = line('Corsair', harbor.slice(0, 8), 'timber')
  jetty(195, -47, port[0], 3)
  const starboard = line('Port Return', harbor.slice(8), 'timber')
  jetty(281, -101, starboard[0], 3)
  for (const k of [-1, 1])
    for (let j = -2; j <= 2; j++) {
      const x = 238 + j * 12,
        z = -76 + k * 36
      pad(x, z, 14, 9, 'roof', 9, false)
      dome(x, 14, z, 3)
    }
}

export function moonwell(kit) {
  const { pad, power, arch, jetty } = kit
  // Descend through the well, then leap from the lowest shelf.
  for (let i = 0; i < 12; i++) {
    const a = i * 0.49,
      r = 28 - i * 1.5
    const p = pad(-137 + r * cos(a), 90 + r * sin(a), 24 - i * 1.39, 6.5, 'span')
    if (i === 11) {
      power(p, 'jump')
      jetty(-137, 90, p, 2)
    }
  }
  for (let j = 0; j < 5; j++)
    arch(-137 + 27 * cos(j * 1.257), 23, 90 + 27 * sin(j * 1.257), 7, -j * 1.257 - PI / 2, indigo)
}
