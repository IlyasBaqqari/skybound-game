import * as T from 'three'
import { addBend } from '../core/curves.js'
// A section spans two gates. Each tuple gives the entry heading in quarter
// turns, the first and second transfer, then the local architecture.
// Positive numbers are climbs in metres, negatives are dash gaps.
// Only these marked transfers use stored powers. The sequence is written
// in firing order. The newest power fires first, so the approach has its pickups in reverse.
// Two jumps in a row meet on a ledge halfway up.
const pair = { moves: ['jump', 'jump'], rise: 56, gap: 11.6 }
const crossing = { moves: ['dash', 'dash'], rise: 1.6, gap: 44 }
const vault = { moves: ['jump', 'dash'], rise: 27, gap: 19 }
const finale = { moves: ['jump', 'dash', 'dash'], rise: 27, gap: 44 }
const plans = {
  17: [28, [0, 14, 'wall'], [1, 22, 9], [2, 25, 'edge'], [1, 28, 'wall']],
  18: [44, [0, 18, 'edge'], [-1, 'wall', 24], [0, 27, 'wall'], [1, 28, 16], [1, 'flight', 25]],
  19: [39, [0, -20, 'edge'], [1, -21, -20], [2, 'wall', -23], [1, -24, 'wall']],
  22: [
    44,
    [0, 'edge', 'wall'],
    [1, 'curve', 'edge'],
    [2, 'wall', 'edge'],
    [1, 'edge', 'wall'],
    [2, 'wall', 'edge'],
    [3, 'curve', 'edge'],
  ],
  23: [
    186,
    [0, 'flight', 'edge'],
    [1, 'wall', 'edge'],
    [2, 'flight', 'wall'],
    [3, 'edge', 'wall'],
    [2, 'wall', 'edge'],
    [1, 'flight', 'edge'],
  ],
  24: [
    74,
    [0, 20, 'wall'],
    [-1, 'flight', 22],
    [0, 25, 'wall'],
    [1, 26, 'edge'],
    [2, 'flight', 14],
    [2, 'wall', pair],
    [1, 'flight', 26],
  ],
  25: [
    104,
    [0, -21, -23],
    [1, -22, -23],
    [2, 'flight', -22],
    [3, 'wall', -22],
    [2, -24, 'wall'],
    [3, 'flight', -22],
    [4, crossing, 'wall'],
    [5, vault, -24],
  ],
  13: [
    22,
    [0, 26, 'wall'],
    [1, -22, 27],
    [2, 'flight', 'wall'],
    [1, 26, -23],
    [0, vault, 'edge'],
    [0, 'flight', -22],
    [-1, 'wall', 'edge'],
  ],
  26: [
    22,
    [0, 26, 'wall'],
    [0, -22, 28],
    [1, 'flight', -23],
    [2, 'curve', 26],
    [3, 'wall', crossing],
    [2, vault, -23],
    [2, 'flight', 'wall'],
    [1, finale, 28],
  ],
}
export function trial(level, kit) {
  const {
    start,
    platform,
    blocks,
    box,
    chevron,
    gate,
    route,
    abilities,
    group,
    mesh,
    wall,
    collectible,
  } = kit
  const [base, ...legs] = plans[level]
  const master = level > 21 || level === 13
  const amber = 0xff9129,
    mint = 0x2ff7c9,
    blue = 0x38bfff,
    violet = 0xc270ff,
    ink = 0x162e49
  const styles = ['rock', 'alpine', 'ruin', 'masonry']
  const style = styles[level % 4]
  start.y = base
  if (level === 26) {
    const pier = platform(0, 2.4, 0, 17, 14, 'bridge', false, base - 2.4)
    pier.bottom = base - 2.5
    for (const side of [-1, 1])
      for (const x of [-7.9, 7.9]) box(blocks, ink, x, 10, side * 6.6, 0.57, 20, 0.57)
  } else platform(0, base, 0, 12, 12, style, false)
  let prev = start
  for (const [j, leg] of legs.entries()) {
    let direction = leg[0],
      next = legs[j + 1]?.[0]
    for (let i = 1; i <= 8; i++) {
      const move = i === 4 ? leg[1] : i === 6 ? leg[2] : null
      const combo = move?.moves
      const power = combo
        ? combo[0]
        : typeof move === 'number'
          ? move > 0
            ? 'jump'
            : 'dash'
          : null
      const dock = level === 13 && j === legs.length - 1 && i === 8
      const flight = dock || move === 'flight',
        bend = move === 'curve',
        rail = move === 'wall'
      const check = i === 8,
        end = check && j === legs.length - 1
      const angle =
        ((next !== undefined && i >= 7
          ? T.MathUtils.lerp(direction, next, (i - 6) / 2)
          : direction) *
          Math.PI) /
        2
      const dx = Math.round(Math.sin(angle) * 1e5) / 1e5,
        dz = -Math.round(Math.cos(angle) * 1e5) / 1e5
      const liftOff =
        flight &&
        ((level === 24 && j === 6) || (level === 25 && j === 5) || (level === 26 && j === 6))
      const diagonal = level === 25 && power === 'dash' && !combo && i === 6 && j % 2
      const size = dock
        ? 24
        : combo
          ? 16
          : flight
            ? 20
            : check
              ? 11
              : power || rail || bend
                ? 10
                : i === 3 || i === 5
                  ? 10
                  : master
                    ? 7.8
                    : 8.6
      const gap = combo ? move.gap : power === 'dash' ? -move : 2.6
      const len = dock
        ? (prev.y - 5.72) * 2.45
        : power
          ? (prev.w + size) * 0.5 + gap
          : flight
            ? 122
            : rail
              ? 25
              : move === 'edge'
                ? 17.2
                : prev.aerial
                  ? 20
                  : 12.8
      const side = (i + j) % 2 ? 1 : -1
      let x = prev.x + len * dx - (diagonal ? dz * 7 : 0),
        z = prev.z + len * dz + (diagonal ? dx * 7 : 0)
      const y = dock
        ? 5.72
        : prev.y +
          (combo
            ? move.rise
            : liftOff
              ? -14
              : flight
                ? -49
                : power === 'jump'
                  ? move
                  : power === 'dash'
                    ? level === 25
                      ? 1.4 + 0.64 * ((i + j) % 4)
                      : 1.2 + 0.42 * (j % 4)
                    : rail || bend
                      ? 0
                      : 0.85 * Math.sin(i * Math.PI * 0.5))
      if (bend) {
        const exit = addBend(prev, angle, 1, kit)
        x = exit.x
        z = exit.z
        direction++
      } else if (rail) wall(prev, { x, z }, side)
      const p = platform(
        x,
        y,
        z,
        size,
        size,
        dock ? 'bridge' : check ? 'alpine' : i === 2 || i === 7 ? 'rock' : style,
        !check && !power && !flight && !bend && !rail,
      )
      route.push(p)
      p.order = route.length
      prev.heading = diagonal ? Math.atan2(prev.x - x, prev.z - z) : -angle
      const tint =
        power === 'jump'
          ? blue
          : power
            ? violet
            : flight || move === 'edge'
              ? amber
              : rail || bend
                ? mint
                : ink
      const g = group(blocks, prev.x, prev.y + 0.094, prev.z)
      if (prev !== start) blocks.userData.attachPart?.(prev, g)
      g.rotation.y = prev.heading
      const half = prev === start ? 6 : prev.w / 2
      chevron(g, tint, 0, -half * 0.56, 0.62, 1.61, 0.05, 0.39, 0.51)
      if (move) box(g, tint, 0, 0, -half + 0.46, half * 1.87, 0.07, 0.39)
      if (combo) {
        p.sequence = combo
        p.required = power
        const title = combo.map((k) => (k === 'jump' ? 'Jump' : 'Dash')).join(' → ')
        for (const [index, kind] of combo.toReversed().entries()) {
          const source = route.at(-1 - combo.length + index)
          source.relay = p
          source.firstPower = !index
          source.launch =
            index < combo.length - 1
              ? 'Store ' + (kind === 'jump' ? 'Jump' : 'Dash') + ' · Keep it'
              : title
          const color = kind === 'jump' ? blue : violet
          abilities.placeLaunch(kind, source)
          for (const k of [-1, 1]) {
            box(
              blocks,
              color,
              source.x + k * (source.w / 2 - 0.35),
              source.y + 0.05,
              source.z,
              0.36,
              0.08,
              source.d,
            )
            box(
              blocks,
              color,
              source.x,
              source.y + 0.05,
              source.z + k * (source.d / 2 - 0.35),
              source.w - 0.92,
              0.08,
              0.36,
            )
          }
        }
        // A trail of rings rises above the launch stripe, then spans the gap.
        const jumps = combo.filter((k) => k === 'jump').length
        for (let step = 0; step < jumps; step++) {
          const out = step ? half + 8 : 4
          for (let h = 4; h < 28; h += 5)
            collectible(prev.x + dx * out, prev.y + 28 * step + h, prev.z + dz * out)
        }
        if (jumps > 1) {
          const out = half + 5.8
          const ledge = platform(
            prev.x + dx * out,
            prev.y + move.rise / 2,
            prev.z + dz * out,
            7,
            7,
            style,
            false,
          )
          ledge.heading = prev.heading
          ledge.launch = 'Second Jump · Full charge'
        }
        for (const [index, kind] of combo.entries()) {
          const h = combo.slice(0, index + 1).filter((k) => k === 'jump').length * 29
          const dist = (index - jumps + 1) * 27
          const u = kind === 'jump' ? (index ? half + 8 : 4) : dist - 6
          const v = h + (kind === 'jump' ? 0 : 4)
          const hoop = mesh(
            g,
            new T.TorusGeometry(4, 0.15, 6, 36),
            kind === 'jump' ? blue : violet,
            0,
            v,
            -u,
          )
          if (kind === 'jump') hoop.rotation.x = Math.PI / 2
          else
            for (let n = -10; n <= 10; n += 5)
              collectible(prev.x + dx * (u + n), prev.y + v, prev.z + dz * (u + n))
        }
        for (const k of [-1, 1]) box(blocks, tint, x + k * 7.6, y + 0.064, z, 0.44, 0.1, 15.7)
      } else if (power) {
        p.required = power
        if (power === 'dash') prev.dashTo = p
        prev.launch =
          power === 'jump' ? 'Super Jump · ' + move + ' m up' : 'Dash · ' + gap + ' m gap'
        abilities.placeLaunch(power, prev)
        for (const k of [-1, 1]) box(g, tint, k * (half - 0.28), 0, 0, 0.38, 0.064, half * 2)
        if (power === 'dash') {
          const middle = half + gap * 0.5
          // Signal arches sit outside the dash path. Their rings can be picked
          // up throughout the dash, including along a rising trajectory.
          for (const s of [-1, 1]) {
            box(g, ink, s * 5, -1, -middle, 0.62, 16, 0.62)
            box(g, tint, s * 5, 5.7, -middle, 0.7, 2, 0.7)
          }
          for (const f of [0.33, 0.66])
            collectible(
              prev.x - Math.sin(prev.heading) * (half + f * gap),
              prev.y + 2,
              prev.z - Math.cos(prev.heading) * (half + f * gap),
            )
        } else {
          for (let h = 4; h < move; h += 5) {
            box(g, tint, 0, h, -half - gap + 0.06, 5, 0.21, 0.1)
            collectible(prev.x, prev.y + h, prev.z)
          }
        }
      }
      if (flight) {
        prev.takeoff = p.aerial = true
        if (liftOff) {
          p.liftOff = true
          prev.launch = 'Ready suit → Super Jump'
          abilities.placeLaunch('jump', prev)
          for (const k of [-1, 1]) box(g, blue, k * 4.45, 0, 0, 0.45, 0.06, 10)
          for (let h = 5; h <= 26; h += 5) collectible(prev.x, prev.y + h, prev.z)
        }
        kit.slalom(prev, p, j % 2 ? 1 : -1)
        for (let k = 1; k < 4; k++)
          mesh(
            blocks,
            new T.RingGeometry(2 * k, 2 * k + 0.44, 40),
            k === 2 ? 0xffffff : amber,
            x,
            y + 0.06,
            z,
          ).rotation.x = -Math.PI / 2
      }
      if (check) p.kind = end && !dock ? 'finish' : 'check'
      if (i % 4 === 0) gate(p, check ? (end && !dock ? amber : mint) : tint, Math.abs(dx) > 0.7)
      prev = p
    }
  }
}
