import * as T from 'three'

export function createSkyRaces({ session, markers, decks, rings, race, route, geometry, blocks }) {
  const { gateHoop, gate } = markers
  const { collectible, platform, flag } = decks
  const { box, orange, mint, mesh, white, group, navy } = geometry

  // Lay a banked line between runway and landing. The exit pad still
  // accepts a landing from any side. Each hoop owns its gold collectible.

  function slalom(a, b, side) {
    const x = b.x - a.x,
      z = b.z - a.z,
      len = Math.hypot(x, z)
    const heading = Math.atan2(-x, -z),
      long = len > 165
    const width = Math.min(28, len * (session.mode === 4 ? 0.102 : 0.15))
    const high = a.y + (b.liftOff ? 35 : 0)
    b.airLine = []
    b.airIndex = 0
    b.runway = a
    for (const [i, t] of (long ? [0.24, 0.47, 0.69] : [0.33, 0.65]).entries()) {
      const offset = width * side * Math.sin(Math.PI * t) * (long && i === 2 ? 0.32 : 1)
      const h = high + (b.liftOff ? -1 : 4) - len * t * 0.29
      const hoop = {
        x: a.x + x * t - (offset * z) / len,
        z: a.z + z * t + (offset * x) / len,
        y: h,
        radius: session.mode === 4 ? 14 : session.mode === 5 ? 11.5 : 10.5,
        aerial: true,
        hoop: true,
        kind: 'hoop',
      }
      gateHoop(hoop, heading, false)
      collectible(hoop.x, h - 1.12, hoop.z)
      hoop.bonus = rings.at(-1)
      b.airLine.push(hoop)
    }
  }

  function skyRace(level) {
    const mirror = level === 5 ? -1 : 1
    const sequence = [
      [0, 0],
      [0, -12],
      [0, -24],
      [0, -36],
    ]
    const targets =
      level === 4
        ? [
            [42, -238],
            [219, -60],
            [34, 130],
            [-196, 14],
          ]
        : [
            [-50, -221],
            [148, -96],
            [41, 113],
            [-182, 12],
            [-222, -188],
          ]
    for (let j = 0; j < targets.length; j++) {
      const [x, z] = targets[j]
      const a = [1.32, 2.9, -1.75, -0.3, -1.55][j]
      for (let n = 0; n < 8 && sequence.length <= targets.length * 8; n++) {
        if (n === 0) {
          sequence.push([x, z])
          continue
        }
        const turn = a + Math.sin(n * 0.83) * 0.49
        const [px, pz] = sequence.at(-1)
        const r =
          (n === 1 ? (level === 4 ? 14 : 11.5) : 4) /
            Math.max(Math.abs(Math.sin(turn)), Math.abs(Math.cos(turn))) +
          7.5
        sequence.push([px + Math.sin(turn) * r, pz - Math.cos(turn) * r])
      }
    }
    const launchHeight = level === 4 ? 368 : 507
    const descent = level === 4 ? 86 : 79
    race.start.y = launchHeight
    race.start.heading = 0
    platform(0, launchHeight, 0, 11, 11, 'alpine', false)

    const end = level === 5 ? 40 : 32
    for (let i = 1; i <= end; i++) {
      const [raw, z] = sequence[i],
        x = raw * mirror,
        stage = Math.floor((i + 4) / 8)
      const landing = i % 8 === 4,
        launch = i % 8 === 3,
        hub = i % 8 === 0
      const y = launchHeight - descent * stage + (landing ? 0 : Math.sin((i * Math.PI) / 4) * 1.15)
      const w = landing ? (level === 4 ? 28 : 23) : launch ? 11 : hub ? 10 : 8
      const p = platform(x, y, z, w, w, 'alpine', !landing && !hub)
      p.order = i
      p.aerial = landing
      route.push(p)
      if (launch) {
        for (const k of [-1, 1]) {
          const stripe = box(blocks, orange, x + k * 4.8, y + 0.035, z, 0.4, 0.07, 10)
          blocks.userData.attachPart?.(p, stripe)
        }
      }
      if (hub) p.kind = i === end && level === 4 ? 'finish' : 'check'
      if (hub || landing) gate(p, landing ? 0xffb73d : p.kind === 'finish' ? orange : mint)
      if (landing) {
        slalom(route[i - 2], p, stage % 2 ? 1 : -1)
        for (let ring = 0; ring < 3; ring++) {
          const meshRing = mesh(
            blocks,
            new T.RingGeometry(3 + ring * 2, 3.65 + ring * 2, 48),
            ring % 2 ? white : orange,
            x,
            y + 0.07,
            z,
          )
          meshRing.rotation.x = -Math.PI / 2
          blocks.userData.attachPart?.(p, meshRing)
        }
      }
      if (i < end) {
        const [u, v] = sequence[i + 1]
        p.heading = Math.atan2(x - u * mirror, z - v)
        const arrow = group(blocks, x, y + 0.1, z)
        blocks.userData.attachPart?.(p, arrow)
        arrow.rotation.y = p.heading
        for (const k of [-1, 1])
          box(arrow, launch ? orange : navy, k * 0.58, 0, -w * 0.32, 1.48, 0.04, 0.35).rotation.y =
            -k * 0.52
      }
    }
    if (level === 5) canyonDive(route.at(-1))
  }
  // A low, fast S-turn down the east gorge. Keep the last landing of the
  // original race as a checkpoint so retries start on the lip of the gorge.
  const gorge = [
    [296, 101, -159],
    [285, 87, -111],
    [254, 74, -78],
    [243, 61, -35],
    [268, 48, 3],
    [280, 35, 46],
    [256, 21, 88],
    [214, 5, 109],
  ]

  function canyonDive(launch) {
    let prev = launch
    launch.takeoff = true
    for (const [i, [x, y, z]] of gorge.entries()) {
      const end = i === gorge.length - 1,
        save = !end && i % 2 === 1
      const p = {
        x,
        y,
        z,
        order: 44 + i * 4,
        aerial: true,
        dive: true,
        kind: end ? 'finish' : save ? 'check' : 'gate',
      }
      prev.heading = Math.atan2(prev.x - x, prev.z - z)
      if (end) {
        Object.assign(p, { pool: true, poolRadius: 33, w: 66, d: 66 })
        for (const r of [8, 16, 24])
          mesh(
            blocks,
            new T.RingGeometry(r, r + 1.15, 64),
            r === 16 ? white : orange,
            x,
            y + 0.13,
            z,
          ).rotation.x = -Math.PI / 2
        for (let j = 0; j < 8; j++)
          flag(x + 35 * Math.sin((j * Math.PI) / 4), y, z + 35 * Math.cos((j * Math.PI) / 4))
      } else {
        p.hoop = true
        p.radius = i === 0 ? 13 : 10.5
        gateHoop(p, prev.heading, save)
        collectible(x, y - 1.1, z)
        p.bonus = rings.at(-1)
      }
      route.push(p)
      prev = p
    }
    const arrow = group(blocks, launch.x, launch.y + 0.09, launch.z)
    blocks.userData.attachPart?.(launch, arrow)
    arrow.rotation.y = launch.heading
    for (const side of [-1, 1])
      for (const offset of [1, 2.6]) {
        box(arrow, orange, side * 0.68, 0, -offset, 1.8, 0.06, 0.55).rotation.y = -side * 0.6
      }
  }

  function canyonBed(x, z, y) {
    if (x < 130) return y
    // Carve a continuous ravine under the racing line, opening out into a bay.
    let ax = 274,
      az = -204,
      ay = 112
    for (const [bx, by, bz] of gorge) {
      const dx = bx - ax,
        dz = bz - az
      const t = T.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1)
      const dist = Math.hypot(x - ax - t * dx, z - az - t * dz)
      const bed = T.MathUtils.lerp(ay, by, t) - 38
      y = T.MathUtils.lerp(Math.min(y, bed), y, T.MathUtils.smoothstep(dist, 18, 52))
      ax = bx
      az = bz
      ay = by
    }
    return T.MathUtils.lerp(-10, y, T.MathUtils.smoothstep(Math.hypot(x - ax, z - az), 42, 75))
  }
  return { slalom, skyRace, canyonBed }
}
