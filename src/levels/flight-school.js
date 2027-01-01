import * as T from 'three'

export function createFlightSchool({ race, decks, geometry, blocks, markers, rings, route }) {
  const { platform, collectible, flag } = decks
  const { box, orange, mesh, white } = geometry
  const { gateHoop, gate } = markers

  // An uninterrupted descent. Only the start and finish have solid floors.

  function flightSchool(canopyOnly) {
    race.start.y = canopyOnly ? 74 : 125
    race.start.heading = 0
    race.start.takeoff = true
    platform(0, race.start.y, 0, 16, 14, 'alpine', false).takeoff = true
    for (const k of [-1, 1]) box(blocks, orange, k * 6, race.start.y + 0.06, 0, 0.45, 0.1, 13)
    const path = canopyOnly
      ? [
          [0, 64, -30],
          [-10, 54, -51],
          [-33, 44, -58],
          [-52, 35, -46],
          [-72, 25, -48],
          [-88, 15, -67],
        ]
      : [
          [0, 108, -58],
          [29, 90, -116],
          [89, 71, -142],
          [154, 52, -115],
          [189, 32, -59],
          [181, 5, 26],
        ]
    let a = race.start
    for (const [j, [x, y, z]] of path.entries()) {
      const end = j === path.length - 1,
        save = !end && j % 2 === 1
      const p = end
        ? canopyOnly
          ? platform(x, y, z, 27, 27, 'alpine', false)
          : { x, y, z, w: 65, d: 65, pool: true, poolRadius: 30 }
        : { x, y, z, hoop: true, radius: canopyOnly ? 10 : 18 }
      p.aerial = true
      p.kind = end ? 'finish' : save ? 'check' : 'gate'
      p.order = (j + 1) * 4
      a.heading = Math.atan2(a.x - x, a.z - z)
      if (!end) {
        gateHoop(p, a.heading, save)
        collectible(x, y - 1, z)
        p.bonus = rings.at(-1)
        for (const side of [-1, 1]) {
          const u = x + side * p.nz * (p.radius + 14),
            v = z - side * p.nx * (p.radius + 14)
          const tower = platform(u, y * (side > 0 ? 0.72 : 0.83), v, 8, 8, 'ruin', false)
          flag(u, tower.y, v)
        }
      } else {
        const first = blocks.children.length
        for (let k = 1; k <= 3; k++)
          mesh(
            blocks,
            new T.RingGeometry(k * (canopyOnly ? 3 : 10), k * (canopyOnly ? 3 : 10) + 0.8, 56),
            k === 2 ? white : orange,
            x,
            y + 0.13,
            z,
          ).rotation.x = -Math.PI / 2
        if (p.pool) blocks.userData.linkGate?.(p, first)
        if (canopyOnly) gate(p, orange)
      }
      route.push(p)
      a = p
    }
  }

  function cloudCircuit() {
    race.start.y = 245
    race.start.heading = 0
    race.start.takeoff = true
    platform(0, race.start.y, 0, 12, 14, 'alpine', false).takeoff = true
    for (const k of [-1, 1]) box(blocks, orange, k * 5.4, race.start.y + 0.05, 0, 0.55, 0.1, 13)
    const path = [
      [0, 211, -90],
      [34, 182, -172],
      [117, 153, -214],
      [209, 124, -186],
      [250, 98, -113],
      [233, 72, -26],
      [169, 46, 30],
      [82, 11, 46],
    ]
    let last = race.start
    for (const [j, [x, y, z]] of path.entries()) {
      const end = j === 7,
        save = j % 2 === 1 && !end
      const p = end
        ? platform(x, y, z, 31, 31, 'rock', false)
        : { x, y, z, hoop: true, radius: j === 0 ? 16 : 14 }
      p.aerial = true
      p.kind = end ? 'finish' : save ? 'check' : 'gate'
      p.order = 4 * (j + 1)
      last.heading = Math.atan2(last.x - x, last.z - z)
      route.push(p)
      if (end) {
        gate(p, orange, true)
        for (let k = 1; k <= 4; k++)
          mesh(
            blocks,
            new T.RingGeometry(k * 3, k * 3 + 0.87, 64),
            k % 2 ? white : orange,
            x,
            y + 0.08,
            z,
          ).rotation.x = -Math.PI / 2
      } else {
        gateHoop(p, last.heading, save)
        collectible(x, y - 1.1, z)
        p.bonus = rings.at(-1)
      }
      last = p
    }
    // Tall stone fins flank the racing line, leaving the gate openings clear.
    for (const p of route.slice(0, -1))
      for (const side of [-1, 1]) {
        const x = p.x + side * p.nz * 43,
          z = p.z - side * p.nx * 43
        const h = p.y * (side > 0 ? 0.74 : 0.87)
        platform(x, h, z, 13, 14, 'alpine', false)
        flag(x, h, z)
      }
  }
  return { flightSchool, cloudCircuit }
}
