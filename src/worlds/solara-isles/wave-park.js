import * as T from 'three'
import { drape, turned } from '../../core/shapes.js'
const { sin, cos, PI } = Math
const yellow = 0xf4c04c,
  aqua = 0x7fdcd0,
  ink = 0x27475a,
  cream = 0xfaf0dc
export const hasLagoon = (level) => [8, 13, 16, 20, 21, 26].includes(level)
// An alpine tarn in its own catchment. The dry rim separates the high
// water plane from the sea even on the coarsest part of the terrain mesh.
const lake = 184,
  shore = -272
export const tarn = { from: 29, to: 155, shore, reach: 26 }
const { smoothstep: fade, lerp } = T.MathUtils
function basinRadius(x, z) {
  return Math.hypot(Math.max(0, tarn.from - x, x - tarn.to), z - shore)
}
export function inTarn(x, z) {
  return basinRadius(x, z) < tarn.reach
}
export const lakeLevel = lake
function lineX(z) {
  const t = fade(-z, 158, 266)
  return 1 + 6 * sin(2 * PI * t)
}
export function tidalHeight(x, z, base) {
  if (z > -131) return base
  const d = basinRadius(x, z)
  const noise = sin(x * 0.13 + z * 0.17) * cos(z * 0.12) + 0.32 * sin(z * 0.39 - x * 0.21)
  const crag = sin(x * 0.09 + z * 0.035) * 0.5 + 0.5
  const rim = lake + 4 + (18 + crag * 24 + noise * 9) * fade(d, 24, 40)
  let y = Math.max(base, lerp(rim, base, fade(d + noise * 4, 43, 115)))
  // Carve an open run from the third landing into the western saddle.
  const along = fade(-z, 158, 263),
    across = Math.abs(x - lineX(z))
  const trail = 21.84 + along * (lake - 21.52)
  const bank = fade(across, 6, 22)
  const shoulder = fade(-z, 131, 155) * (1 - fade(across, 18, 62)) * (1 - fade(-z, 277, 311))
  y = lerp(y, trail + (19 + 12 * noise + crag * 13) * bank, shoulder)
  if (z > -159 && Math.abs(x - 1) < 17) y = Math.min(y, 21.84 * fade(-z, 138, 156))
  if (d < 31) {
    const ridge = lake + 0.35 + fade(x, 9, 26) * (4 + 3 * noise)
    y = lerp(y, ridge, 1 - fade(d, 26, 31))
    y = lerp(y, lake - 8 + noise * 1.7, 1 - fade(d + noise * 1.55, 15, 24))
    // Islands on alternate sides of the flags break up the lake crossing.
    for (const [u, v] of [
      [47, 6],
      [89, -7],
      [143, 17],
    ]) {
      const r = Math.hypot(x - u, z - shore - v)
      if (r < 10) y = Math.max(y, lake + 9 + noise * 2 - r * 1.85)
    }
  }
  return y
}
export function paintAscent(c) {
  // Course marks live on the same triangles as the slope.
  c.save()
  for (const offset of [0, -5.7, 5.7]) {
    c.beginPath()
    for (let z = -157; z >= -266; z--) c.lineTo(lineX(z) + offset, z)
    c.lineWidth = offset ? 0.44 : 12.4
    c.strokeStyle = offset ? '#ffd641' : '#187a88'
    c.stroke()
  }
  for (let z = -163; z > -265; z += -6) {
    const x = lineX(z)
    c.beginPath()
    c.moveTo(x - 1.55, z + 0.66)
    c.lineTo(x, z)
    c.lineTo(x + 1.55, z + 0.66)
    c.strokeStyle = '#e7fffc'
    c.lineWidth = 0.32
    c.stroke()
  }
  c.restore()
}
// Every riding surface is a circular arc, measured from its tangent at sea level.
// Only a grounded crossing of this tangent starts a ride.
export function waterPark() {
  const ramps = [],
    tours = [],
    buoys = []
  let ride = null,
    air = null
  function reset() {
    ride = air = null
  }
  function build(level, isles, kit) {
    reset()
    ramps.length = tours.length = buoys.length = 0
    if (!isles && !hasLagoon(level)) return
    const {
      blocks,
      group,
      box,
      mesh,
      platforms,
      route,
      platform,
      collectible,
      practice,
      gate,
      token,
      runPickup,
    } = kit
    function ramp(x, z, dx, dz, degrees, w = 15, y = 5) {
      const max = (degrees * PI) / 180,
        r = 16
      ramps.push({ x, z, dx, dz, r, max, w, y, open: isles })
      const g = group(blocks, x, y, z)
      g.rotation.y = Math.atan2(-dz, dx)
      const n = Math.ceil(degrees / 3)
      for (let j = 0; j < n; j++) {
        const a = (max * j) / n,
          b = (max * (j + 1)) / n
        const u = (r * (sin(a) + sin(b))) / 2,
          v = r * (1 - (cos(a) + cos(b)) / 2),
          len = 2 * r * sin((b - a) / 2)
        const panel = group(g, u, v, 0)
        panel.rotation.z = (a + b) / 2
        paintPanel(panel, j, len, w)
        const width = r * (sin(b) - sin(a))
        platforms.push({
          x: x + dx * u,
          z: z + dz * u,
          y: y + r * (1 - cos(b)),
          w: dx ? width : w,
          d: dz ? width : w,
          kind: 'ramp',
        })
      }
      rampPosts(g, max, r, w)
      if (!isles) blocks.userData.linkFixed?.(blocks.children.length - 1)
    }
    function rampPosts(g, max, r, w) {
      for (const side of [-1, 1])
        for (let j = 1; j <= 5; j++) {
          const a = (max * j) / 5,
            h = r * (1 - cos(a)) + 0.98
          box(g, ink, r * sin(a), h / 2 - 1, side * (w / 2 - 0.65), 0.58, h, 0.58)
        }
    }

    function paintPanel(panel, j, len, w) {
      box(panel, j % 6 < 3 ? 0x2f8d9b : 0x2a7f90, 0, -0.18, 0, len + 0.009, 0.36, w)
      for (const side of [-1, 1]) {
        box(panel, j % 4 > 1 ? ink : yellow, 0, 0.045, side * (w / 2 - 0.26), len, 0.11, 0.55)
        if (j % 6 === 2)
          box(panel, cream, 0, 0.02, side * 0.76, 0.26, 0.045, 1.8).rotation.y = side * 0.55
      }
    }
    function buoyGate(p, across, main) {
      const g = group(blocks, p.x, p.y, p.z)
      if (!isles) blocks.userData.linkGate?.(p, blocks.children.length - 1)
      if (across) g.rotation.y = Math.PI / 2
      const c = main ? yellow : aqua
      for (const k of [-1, 1]) {
        const u = k * 5.6
        mesh(
          g,
          turned(
            [
              [0.1, 4.5],
              [0.12, 1.5],
              [0.3, 1.3],
              [0.62, 1.05],
              [0.9, 0.62],
              [1, 0.2],
              [0.86, -0.3],
            ],
            16,
          ),
          c,
          u,
          0,
          0,
        )
        mesh(g, new T.TorusGeometry(0.98, 0.16, 8, 20).rotateX(PI / 2), ink, u, 0.16, 0)
        for (const [from, to, tone] of [
          [0, 0.36, c],
          [0.36, 0.64, cream],
          [0.64, 1, c],
        ])
          mesh(
            g,
            drape(6, 1, (q, v) => {
              const t = from + (to - from) * v
              return [
                -k * q * (1.9 - 0.5 * (1 - Math.abs(t * 2 - 1))),
                4.45 - t * 1.05,
                0.14 * sin(q * 5) * q,
              ]
            }),
            tone,
            u,
            0,
            0,
          )
      }
      if (main) mesh(g, new T.TorusGeometry(5.41, 0.178, 8, 40, PI), yellow, 0, 1, 0)
    }
    function seaSlaloms() {
      // Two long slaloms through open sea. Keep the chargers on the racing
      // line, with less than eight seconds of running between successive ones.
      const strings = [
        [
          'Sunbreak',
          [
            [318, 454],
            [285, 449],
            [250, 457],
            [215, 465],
            [177, 451],
            [140, 444],
            [107, 452],
            [71, 461],
            [33, 458],
            [-1, 448],
            [-41, 450],
            [-77, 457],
          ],
        ],
        [
          'Outer Reef',
          [
            [-463, 177],
            [-459, 146],
            [-465, 108],
            [-461, 74],
            [-455, 43],
            [-450, 9],
            [-459, -24],
            [-463, -58],
            [-455, -92],
            [-453, -128],
          ],
        ],
      ]
      strings.forEach(([name, coords], i) => {
        const points = coords.map(([x, z], j) => {
          const p = { x, z, y: 5, w: 9, d: 9, kind: 'waterGate', wave: true }
          const charger = j % 3 === 0 || j === coords.length - 1
          if (charger) buoys.push(p)
          buoyGate(p, !i, charger)
          // Preserve the two end slice IDs, but make riders take the banks.
          if (i === 0) {
            if (j === 0) token(355, 454, 5 + 16 - Math.sqrt(60))
            else if (j === coords.length - 1) token(-117, 457, 5 + 16 - Math.sqrt(60))
            else token(x + (charger ? 3.1 : 0), z)
          }
          return p
        })
        practice(name, 'Super Run · Chain the yellow pickups between floating flags', points)
        tours.push(points)
      })
      // Ramps spend the run, so each has a fresh pickup at its foot.
      for (const [x, z, dx, dz, degrees] of [
        [-103, 457, -1, 0, 90],
        [341, 454, 1, 0, 68],
        [-453, -150, 0, -1, 90],
        [-463, 198, 0, 1, 74],
      ]) {
        ramp(x, z, dx, dz, degrees)
        buoys.push({ x: x - 7 * dx + 4.5 * dz, z: z - 7 * dz + 4.5 * dx, y: 5 })
      }
    }
    function hurdle(p, aim, bend, dx, dz) {
      const [u, v] = aim(68, bend)
      const boom = { x: u, z: v, y: 6.05, w: dx ? 0.72 : 16, d: dx ? 16 : 0.72, kind: 'hurdle' }
      platforms.push(boom)
      p.boom = boom
      const first = blocks.children.length
      for (let n = -4; n <= 4; n++) {
        const [a, b] = aim(68, bend + n * 1.76)
        box(blocks, n % 2 ? cream : 0xea6440, a, 5.76, b, dx ? 0.67 : 1.76, 0.58, dz ? 0.67 : 1.76)
      }
      blocks.userData.linkSurface?.(boom, first)
    }
    function tidalAscent(last) {
      // A full charge falls short of the summit. Thread the fuel gates for
      // seven extra seconds apiece, then bank east across the lake.
      last.waterStart = true
      runPickup(last.x, last.y, last.z - 3.6)
      for (let j = 1; j < 8; j++) {
        const z = [0, -171, -184, -196, -210, -224, -237, -251][j],
          x = lineX(z),
          y = tidalHeight(x, z, 0)
        const p = { x, y, z, w: 13, d: 9, wave: true, kind: 'slopeGate', order: 24 + j }
        route.push(p)
        if (j === 3 || j === 5) runPickup(x, y, z, { refill: true })
        else collectible(x, y, z)
        gate(p, j === 4 ? yellow : aqua)
      }
    }
    function lakeCrossing() {
      const dock = platform(1, 2.72, shore, 16, 17, 'bridge', false, lake - 2)
      Object.assign(dock, {
        order: 32,
        kind: 'check',
        heading: -PI / 2,
        waterStart: true,
        waveLanding: true,
      })
      route.push(dock)
      gate(dock, aqua, true)
      runPickup(dock.x + 3.6, dock.y, dock.z)
      const bends = [0, -6, -9, -1, 8, 5, 0]
      for (let j = 1; j < 8; j++) {
        const p = {
          x: 2 + 16 * j,
          y: lake,
          z: shore + bends[j - 1],
          w: 11,
          d: 11,
          wave: true,
          kind: 'waterGate',
          order: 32 + j,
        }
        route.push(p)
        buoyGate(p, true, j === 4)
        collectible(p.x, p.y, p.z)
      }
      ramp(121, shore, 1, 0, 68, 22, lake)
    }
    function leapFinish() {
      // The ramp spends the run and throws the rider onto the suspended span.
      const finish = {
        x: 153.5,
        y: lake + 17,
        z: shore,
        w: 22,
        d: 24,
        kind: 'finish',
        bottom: lake + 15,
        order: 40,
      }
      route.push(finish)
      platforms.push(finish)
      const span = group(blocks, finish.x, finish.y, shore)
      blocks.userData.linkSurface?.(finish, blocks.children.length - 1)
      box(span, ink, 0, -1, 0, 22, 2, 24)
      box(span, 0x2f8d9b, 0, -0.12, 0, 22.1, 0.24, 24.1)
      for (const s of [-1, 1]) {
        box(span, yellow, s * 10.8, -0.22, 0, 0.49, 0.54, 24.2)
        for (const k of [-1, 1]) {
          const x = k * 9.8,
            z = s * 11.3
          box(span, ink, x, -6, z, 0.72, 22, 0.72)
          box(span, yellow, x, 3.7, z, 0.86, 3, 0.86)
          box(span, cream, x, 3.8, z - s * 1.6, 0.18, 1.6, 3.2)
        }
        box(span, yellow, 0, 0.018, s * 10, 20, 0.045, 0.33)
      }
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 3; j++)
          box(
            span,
            (i + j) % 2 ? cream : ink,
            5.8 + j * 0.94,
            0.029,
            i * 1.125 - 8.4375,
            0.94,
            0.045,
            1.125,
          )
      // Rings follow the leap off the lip.
      for (const [x, h] of [
        [138, 15.5],
        [143, 19],
        [148, 18.5],
      ])
        collectible(x, lake + h, shore)
    }
    function waterLegs(mixed) {
      const bay = [
        [-142, 136, 0, -1, 57, 17],
        [-142, -7, 1, 0, 63, 20],
        [1, -7, 0, -1, 68, 22],
      ]
      const legs = mixed
        ? level === 26
          ? [
              [-143, 143, 0, -1, 57, 17],
              [-143, 0, 1, 0, 68, 22],
            ]
          : [[0, 143, 0, -1, 68, 22]]
        : level === 20
          ? bay.slice(0, 2)
          : bay
      return legs
    }
    function landingDeck(a, b, top, joinClimb, start) {
      return joinClimb
        ? platforms.find((o) => o !== start && o.x === 0 && o.z === 0 && o.y === 22)
        : platform(a, top, b, 17, 17, 'alpine', false)
    }
    if (isles) return seaSlaloms()
    // Split Spire and the final trials alternate water legs and ridge routes.
    const mixed = [8, 13, 26].includes(level)
    const climb = mixed ? route.splice(0) : null
    const legs = waterLegs(mixed)
    if (mixed) for (const p of climb) p.order += 8 * legs.length
    const start = platform(legs[0][0], 5.72, legs[0][1], 15, 15, 'bridge', false)
    let last = start
    const closing = level === 13 ? climb.at(-1) : null
    if (closing) legs.push([closing.x, closing.z, -1, 0, 68, 22])
    function buildLeg(i, [x, z, dx, dz, angle, top]) {
      const relay = level === 13 && i === 1
      if (relay) {
        route.push(...climb)
        last = closing
        last.relayLaunch = true
      }
      const first = route.length
      const heading = Math.atan2(-dx, -dz),
        len = 143
      const aim = (s, t = 0) => [x + dx * s - dz * t, z + dz * s + dx * t]
      last.heading = heading
      last.waterStart = true
      function launch() {
        if (relay) {
          // Super Run fires first, so gold comes last. It waits for violet.
          kit.dashPickup(x + dx * 0.7, last.y, z + dz * 0.7, { first: true })
          runPickup(x + dx * 5.4, last.y, z + dz * 5.4, { after: 'dash' })
        } else runPickup(x + dx * 3.6, last.y, z + dz * 3.6)
        const [rx, rz] = aim(relay ? 95 : len - 28)
        ramp(rx, rz, dx, dz, angle, i === 2 ? 12 : 17)
        if (relay) {
          mesh(blocks, new T.TorusGeometry(6, 0.24, 8, 44), 0xb08ae0, x - 124, 26, z).rotation.y =
            heading
          for (const u of [116, 123, 130]) collectible(x - u, 26, z)
        }
        for (const k of [-1, 1]) {
          const [u, v] = aim(4, k * 2)
          box(blocks, yellow, u, last.y + 0.051, v, dx ? 3 : 0.4, 0.095, dz ? 3 : 0.4)
        }
      }
      function gateDistance(j) {
        if (relay && j > 4) return 68 + (j - 4) * 8
        return 16 + j * 13
      }
      function slalom() {
        for (let j = 1; j < 8; j++) {
          const bend =
            level === 21
              ? Math.sin(((j - 1) * PI) / 3) * [6, -8, 10][i]
              : Math.sin(((j - 1) * PI) / 6) * (level === 20 ? 0 : [0, 9, -11][i])
          const [a, b] = aim(gateDistance(j), bend)
          const p = {
            x: a,
            z: b,
            y: 5,
            w: 10,
            d: 10,
            kind: 'waterGate',
            wave: true,
            order: first + j,
            heading,
          }
          route.push(p)
          buoyGate(p, !!dx, j === 4)
          if ((level === 21 || level === 13 || level === 26) && j === 4)
            hurdle(p, aim, bend, dx, dz)
          if (j !== 1) collectible(a, 5, b)
        }
      }
      function finishLeg() {
        const [a, b] = aim(len)
        const final = relay || (i === legs.length - 1 && [20, 21].includes(level))
        const p = landingDeck(
          a,
          b,
          top,
          mixed && !relay && (closing || i === legs.length - 1),
          start,
        )
        Object.assign(p, {
          order: first + 8,
          kind: final ? 'finish' : 'check',
          waveLanding: true,
          heading: mixed && !relay ? 0 : heading,
        })
        gate(p, final ? yellow : aqua, !!dx)
        route.push(p)
        last = p
      }
      launch()
      slalom()
      finishLeg()
    }
    for (const [i, leg] of legs.entries()) buildLeg(i, leg)
    if (climb && !closing) route.push(...climb)
    else if (level === 16) {
      tidalAscent(last)
      lakeCrossing()
      leapFinish()
    }
    return start
  }
  return {
    ramps,
    tours,
    buoys,
    build,
    reset,
    get riding() {
      return !!ride
    },
    get flying() {
      return !!air
    },
    get vertical() {
      return air?.a >= 1.56
    },
    get tilt() {
      return ride ? ride.sign * ride.a : 0
    },
    enter(pos, vx, vz) {
      for (const r of ramps) {
        const u = (pos.x - r.x) * r.dx + (pos.z - r.z) * r.dz
        if (u < -0.85 || u > 0.48 || Math.abs(pos.y - r.y) > 0.11 || vx * r.dx + vz * r.dz < 17)
          continue
        const side = (pos.z - r.z) * r.dx - (pos.x - r.x) * r.dz
        if (Math.abs(side) > r.w / 2 - 0.38) continue
        ride = { ...r, side, a: 0, sign: 1 }
        return true
      }
      return false
    },
    advance(pos, dt, dx, dz, jump) {
      const p = ride
      const speed = 24
      p.a = T.MathUtils.clamp(p.a + (p.sign * speed * dt) / p.r, 0, p.max)
      p.side = T.MathUtils.clamp(
        p.side + dt * 6 * (dz * p.dx - dx * p.dz),
        0.4 - p.w / 2,
        p.w / 2 - 0.4,
      )
      pos.set(
        p.x + p.dx * p.r * sin(p.a) - p.dz * p.side,
        p.y + p.r * (1 - cos(p.a)),
        p.z + p.dz * p.r * sin(p.a) + p.dx * p.side,
      )
      const forward = p.sign * speed * cos(p.a)
      const launch = jump || p.a === p.max || p.a === 0
      const v = {
        x: forward * p.dx,
        y: p.sign * speed * sin(p.a),
        z: forward * p.dz,
        tilt: p.a * p.sign,
        launch,
      }
      if (launch) {
        if (jump) v.y = Math.max(11, v.y) + 3
        else if (p.sign > 0 && (p.open || p.max >= 1.56)) {
          v.x *= 1.1
          v.y *= 1.1
          v.z *= 1.1
        }
        if (p.sign > 0) air = p
        ride = null
      }
      return v
    },
    // A vertical lip conserves speed. With no steering, catch the same
    // transition on descent and return the rider to the water.
    catchReturn(pos, vy) {
      if (!air || vy >= 0) return false
      const p = air
      if (pos.y > p.y + p.r * (1 - cos(p.a)) + 0.24) return false
      air = null
      if (
        p.max < 1.56 ||
        p.a !== p.max ||
        Math.hypot(
          pos.x - p.x - p.dx * p.r + p.dz * p.side,
          pos.z - p.z - p.dz * p.r - p.dx * p.side,
        ) > 1.2
      )
        return false
      p.sign = -1
      ride = p
      return true
    },
  }
}
