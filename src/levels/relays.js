import { types } from '../player/abilities.js'
import * as T from 'three'

export function createRelays({ race, decks, route, geometry, blocks, abilities, markers }) {
  const { platform, collectible } = decks
  const { group, box, navy, orange, mint, white, mesh } = geometry
  const { gate } = markers

  function superCourse(level) {
    const turns = level === 6 ? [0, 1, 2, 1] : level === 7 ? [0, -1, 0, 1] : [0, 1, 0, -1, -1]
    const skin = level === 6 ? 'alpine' : level === 7 ? 'rock' : 'ruin'

    race.start.y = 22
    race.start.heading = 0
    platform(0, race.start.y, 0, 10, 10, skin, false)
    let prev = race.start
    const end = level === 8 ? 40 : 32
    for (let i = 1; i <= end; i++) {
      const leg = Math.floor((i - 1) / 8),
        step = ((i - 1) % 8) + 1
      const move = level === 6 || (level === 8 && leg % 2 === 0) ? 'jump' : 'dash'
      const main = turns[leg],
        next = turns[leg + 1] ?? main
      const angle = (T.MathUtils.lerp(main, next, Math.max(0, step - 5) / 3) * Math.PI) / 2
      const launch = step === 3,
        landing = step === 4,
        hub = step === 8
      const lift = move === 'jump' ? [3.5, 12, 19, 25, 27][leg] : [0.2, 0.6, 1.25, 1.85][leg]
      const gap = move === 'dash' ? [20, 21.5, 23, 24][leg] : 2
      const size = landing ? 13 : launch ? 10 : hub ? 11 : 8
      const distance = landing ? (prev.w + size) / 2 + gap : 13
      const x = prev.x + distance * Math.sin(angle),
        z = prev.z - distance * Math.cos(angle)
      const y = prev.y + (landing ? lift : 1.05 * Math.sin((step * Math.PI) / 2))
      const p = platform(x, y, z, size, size, skin, !landing && !hub && !launch)
      prev.heading = -angle
      p.order = i
      route.push(p)
      const color = Number.parseInt(types[move].color.slice(1), 16)
      const arrow = group(blocks, prev.x, prev.y + 0.12, prev.z)
      blocks.userData.attachPart?.(prev, arrow)
      arrow.rotation.y = -angle
      if (prev !== race.start)
        for (const k of [-1, 1]) {
          box(
            arrow,
            landing ? color : navy,
            k * 0.58,
            0,
            -prev.w * 0.31,
            1.48,
            0.04,
            0.35,
          ).rotation.y = -k * 0.52
        }
      if (launch) abilities.place(move, x, y, z, p)
      if (landing) {
        p.required = move
        prev.launch = move === 'jump' ? 'Jump ' + lift + ' m up' : 'Dash ' + gap + ' m from edge'
        for (const k of [-1, 1]) box(arrow, color, k * 4.7, 0, 0, 0.42, 0.05, 10)
        box(arrow, color, 0, 0, -4.54, 9.6, 0.05, 0.44)
        gate(p, color, Math.abs(main) === 1)
        for (let h = 3; h < lift; h += 4)
          for (const side of [-1, 1]) {
            box(blocks, color, x, y - h, z + (side * size) / 2, size, 0.22, 0.08)
            box(blocks, color, x + (side * size) / 2, y - h, z, 0.08, 0.22, size)
          }
      }
      if (hub) {
        p.kind = i === end ? 'finish' : 'check'
        gate(p, i === end ? orange : mint, Math.abs(next) === 1)
      }
      prev = p
    }
  }
  // Cliffside relays use four takeoff zones. Each landing has room for a
  // range of charge times, measured from the stripe near the front edge.

  function airRelay(level) {
    const hard = level === 12
    const turns = level === 9 ? [0, 1, 0, -1] : level === 10 ? [0, -1, -2, -1] : [0, 1, 2, 3, 2]
    const skin = level === 9 ? 'rock' : level === 10 ? 'alpine' : level === 12 ? 'ruin' : 'alpine'
    race.start.y = hard ? 142 : 32
    race.start.heading = 0
    platform(0, race.start.y, 0, 11, 11, skin, false)
    let prev = race.start
    const end = hard ? 40 : 32
    for (let i = 1; i <= end; i++) {
      const leg = Math.floor((i - 1) / 8),
        n = ((i - 1) % 8) + 1
      const kind =
        leg === 4
          ? 'dash'
          : level === 9
            ? 'dash'
            : level === 10
              ? 'jump'
              : (leg + level) % 2
                ? 'jump'
                : 'dash'
      const boost = kind === 'jump',
        launch = n === 3,
        landing = n === 4,
        hub = n === 8
      const flightLeg = hard && leg % 2 === 0 && leg < 4,
        flightEnd = flightLeg && hub
      const wallGap = hard && !flightLeg && leg < 4 && n === 6
      const main = turns[leg],
        next = turns[leg + 1] ?? main
      const bend = hard && !flightLeg ? Math.max(0, n - 6) / 2 : Math.max(0, n - 5) / 3
      const angle = (T.MathUtils.lerp(main, next, bend) * Math.PI) / 2
      const forwardX = Math.sin(angle),
        forwardZ = -Math.cos(angle)
      const rise = boost
        ? (hard ? [20, 24, 27, 28] : [6, 12.5, 22, 28])[leg]
        : (hard ? [1.1, 1.4, 1.75, 2, 2.75] : [0.3, 0.7, 1.4, 2])[leg]
      const gap = boost ? 2 : (hard ? [21, 22, 23, 24, 24] : [20, 21.5, 23, 24])[leg]
      const size = flightEnd
        ? 18
        : landing
          ? hard
            ? 10
            : 13
          : launch
            ? 10
            : hub || (flightLeg && n === 7)
              ? 11
              : hard
                ? 7.5
                : 9
      const span = flightEnd ? 144 : wallGap ? 24 : landing ? (prev.w + size) / 2 + gap : 13
      const x = prev.x + forwardX * span,
        z = prev.z + forwardZ * span
      const y =
        prev.y +
        (flightEnd ? -58 : landing ? rise : wallGap ? 0 : 0.9 * Math.sin((n * Math.PI) / 2))
      const p = platform(x, y, z, size, size, skin, !landing && !launch && !hub)
      p.order = i
      route.push(p)
      prev.heading = -angle
      const color = boost ? 0x32bcff : 0xbd6aff
      const arrow = group(blocks, prev.x, prev.y + 0.1, prev.z)
      blocks.userData.attachPart?.(prev, arrow)
      arrow.rotation.y = -angle
      const half = prev === race.start ? 5 : prev.w / 2
      for (const k of [-1, 1]) {
        box(
          arrow,
          landing ? color : flightEnd ? orange : navy,
          k * 0.55,
          0,
          -half * 0.58,
          1.45,
          0.05,
          0.35,
        ).rotation.y = -k * 0.52
      }
      if (launch) abilities.place(kind, x, y, z, p)
      if (landing) {
        p.required = kind
        p.airMove = true
        prev.launch = boost ? 'Super Jump · ' + rise + ' m' : 'Dash · ' + gap + ' m gap'
        for (const k of [-1, 1]) box(arrow, color, k * 4.7, 0, 0, 0.38, 0.055, 10)
        box(arrow, color, 0, 0, -4.45, 9.7, 0.055, 0.55)
        gate(p, color, Math.abs(main) % 2 === 1)
        if (boost) {
          for (let h = 2; h < rise; h += 4) {
            box(arrow, color, 0, rise - h, -half - gap + 0.02, 4, 0.2, 0.09)
            for (const side of [-1, 1])
              box(
                arrow,
                white,
                side * 0.45,
                rise - h + 0.5,
                -half - gap + 0.04,
                1.2,
                0.2,
                0.14,
              ).rotation.z = -side * 0.6
          }
        } else {
          // A low crossbeam marks the clearance needed to reach the next shelf.
          const mid = half + gap * 0.55
          box(arrow, navy, 0, rise - 0.45, -mid, 9, 0.46, 0.55)
          box(arrow, color, 0, rise - 0.19, -mid, 9, 0.08, 0.56)
          for (const k of [-1, 1]) {
            box(arrow, navy, k * 4.3, rise - 5, -mid, 0.35, 11, 0.5)
            box(arrow, color, k * 4.3, rise + 0.6, -mid, 0.4, 1.4, 0.52)
          }
        }
      }
      if (wallGap) {
        // Narrow sidewall, set back from the edge so that a parallel approach
        // engages it without a head-on collision.
        const side = leg === 1 ? 1 : -1
        const wallZ = prev.z + side * 3.65
        const wall = platform((x + prev.x) / 2, y + 9, wallZ, 16, 2, 'rock', false)
        prev.railSide = side
        wall.striped = true
        for (let j = -3; j <= 3; j++) {
          box(blocks, mint, wall.x + 2.2 * j, y + 1.95, wallZ - side * 1.04, 2.03, 0.32, 0.1)
          collectible(wall.x + 2.2 * j, y + 0.6, wallZ - side * 1.34)
        }
      }
      if (flightEnd) {
        prev.takeoff = true
        p.aerial = true

        for (const k of [-1, 1]) box(arrow, orange, k * 4.8, 0, 0, 0.52, 0.05, 10)
        for (let j = 1; j <= 3; j++) {
          const ring = mesh(
            blocks,
            new T.RingGeometry(j * 2, j * 2 + 0.52, 48),
            j % 2 ? white : orange,
            x,
            y + 0.05,
            z,
          )
          ring.rotation.x = -Math.PI / 2
        }
      }
      if (hub) {
        p.kind = i === end ? 'finish' : 'check'
        gate(p, i === end ? orange : mint, Math.abs(next) % 2 === 1)
      }
      prev = p
    }
  }
  return { superCourse, airRelay }
}
