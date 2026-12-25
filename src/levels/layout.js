import { trial } from './trials.js'
import { addBend } from '../core/curves.js'
import { foothills } from './foothills.js'
import * as T from 'three'

export function createCourses({
  decks,
  geometry,
  blocks,
  race,
  platforms,
  markers,
  route,
  flightSchool,
  slalom,
  abilities,
  cloudCircuit,
  airRelay,
  superCourse,
  skyRace,
}) {
  const { platform, collectible, flag } = decks
  const { box, mint, group, orange, navy, mesh, white } = geometry
  const { gate } = markers

  // Short rehearsals put the first wall and first flight between broad terraces.

  function wallLane(a, b, side) {
    const dx = Math.round((b.x - a.x) * 1e6) * 1e-6,
      dz = Math.round((b.z - a.z) * 1e6) * 1e-6,
      span = Math.hypot(dx, dz)
    const nx = (-dz / span) * side,
      nz = (dx / span) * side
    const x = (a.x + b.x) / 2 + nx * 3.65,
      z = (a.z + b.z) / 2 + nz * 3.65
    platform(x, a.y + 8, z, dx ? span - 8 : 2, dz ? span - 8 : 2, 'masonry', false).striped = true
    a.railSide = side
    a.rail = { nx, nz }
    for (let j = -3; j <= 3; j++) {
      const u = x + (dx / span) * j * 2,
        v = z + (dz / span) * j * 2
      box(
        blocks,
        mint,
        u - 1.04 * nx,
        a.y + 1.7,
        v - 1.04 * nz,
        dx ? 1.84 : 0.11,
        0.32,
        dz ? 1.84 : 0.11,
      )
      collectible(u - 1.34 * nx, a.y + 0.6, v - 1.34 * nz)
    }
  }

  function lesson(air) {
    const y = air ? 118 : 21
    race.start.y = y
    race.start.heading = air ? 0 : -Math.PI / 2
    platform(0, y, 0, 13, 13, 'rock', false)
    let prev = race.start
    for (let i = 1; i <= 16; i++) {
      const leg = i > 8 ? 1 : 0,
        n = ((i - 1) % 8) + 1,
        transfer = n === 4
      const distance = transfer ? (air ? 113 : leg ? 24 : 20) : n === 5 && air ? 21 : 13
      const curve = !air && leg && transfer
      const angle = air
        ? n === 8
          ? Math.PI / 4
          : leg
            ? Math.PI / 2
            : 0
        : leg && n > 4
          ? Math.PI
          : Math.PI * 0.5
      const { x, z } = curve
        ? addBend(prev, angle, 1, { box, blocks, platforms, collectible, group })
        : { x: prev.x + Math.sin(angle) * distance, z: prev.z - Math.cos(angle) * distance }
      const w = air && transfer ? (leg ? 24 : 30) : transfer || n === 3 ? 11 : 9
      const p = platform(
        x,
        prev.y - (air && transfer ? 47 : 0),
        z,
        w,
        w,
        air ? 'alpine' : 'rock',
        !transfer && n !== 8,
      )
      prev.heading = -angle
      const arrow = group(blocks, prev.x, prev.y + 0.12, prev.z)
      blocks.userData.attachPart?.(prev, arrow)
      arrow.rotation.y = -angle
      for (const k of [-1, 1])
        box(
          arrow,
          transfer ? (air ? orange : mint) : navy,
          k * 0.6,
          0,
          -prev.w * 0.31,
          1.4,
          0.06,
          0.36,
        ).rotation.y = -k * 0.54
      if (transfer && air) {
        p.aerial = prev.takeoff = true
        for (let r = 3; r <= 9; r += 3)
          mesh(
            blocks,
            new T.RingGeometry(r, r + 0.54, 40),
            r === 6 ? white : orange,
            x,
            p.y + 0.08,
            z,
          ).rotation.x = -Math.PI / 2
      } else if (transfer && !curve) wallLane(prev, p, -1)
      if (n === 8) p.kind = i === 16 ? 'finish' : 'check'
      if (i % 4 === 0) gate(p, i === 8 ? mint : orange, !air || leg)
      p.order = i
      route.push(p)
      prev = p
    }
  }

  function course(level) {
    if ([16, 20, 21].includes(level)) return
    if (level === 27 || level === 28) {
      flightSchool(level === 27)
      return
    }
    if (level === 13 || level >= 17) {
      trial(level, {
        slalom,
        start: race.start,
        platform,
        platforms,
        blocks,
        box,
        group,
        mesh,
        route,
        collectible,
        abilities,
        gate,
        wall: wallLane,
      })
      return
    }
    if (level >= 14) {
      lesson(level === 15)
      return
    }
    if (level === 11) {
      cloudCircuit()
      return
    }
    if (level >= 9) {
      airRelay(level)
      return
    }
    if (level >= 6) {
      superCourse(level)
      return
    }
    if (level > 3) {
      skyRace(level)
      return
    }
    foothills(level, {
      start: race.start,
      blocks,
      platforms,
      platform,
      group,
      box,
      mesh,
      flag,
      gate,
      route,
      collectible,
      wall: wallLane,
    })
  }
  return { course }
}
