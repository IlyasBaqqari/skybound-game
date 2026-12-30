import * as T from 'three'
import { of } from '../../core/art.js'

// How a step on a course looks. Worlds and levels share these. An invisible
// step still counts, so any platform, prop or bit of land can be one.
export const gateStyles = {
  auto: 'Automatic',
  posts: 'Posts',
  arch: 'Arch',
  hoop: 'Flight ring',
  chequered: 'Chequered finish',
  flags: 'Flags',
  pad: 'Glowing pad',
  beacon: 'Light beam',
  none: 'Invisible',
}
export const gateColours = { start: 0x28ffd2, step: 0x7fd9ff, check: 0xffb44a, end: 0xff7ba5 }
const markColours = { start: 0x28ffd2, step: 0x28ffd2, check: 0xffb44a, end: 0x28ffd2 }

// Steps on open ground stand straight on it. Only these looks have a floor of their own.
const padded = ['pad', 'chequered']
export const groundPads = ({ routes = [], objects }) =>
  routes
    .flatMap(({ steps }) => steps.filter(({ gate }) => padded.includes(gate)))
    .map(({ id }) => objects.find((o) => o.id === id && o.kind === 'Route step'))
    .filter(Boolean)

export const roleOf = (steps, i) =>
  !i ? 'start' : i === steps.length - 1 ? 'end' : steps[i].checkpoint ? 'check' : 'step'

// Where a step is and which way it faces, from its piece. The way on decides
// the direction unless the step has its own.
export function layoutSteps(route, find) {
  const parts = route.steps.flatMap((step) => {
    const o = find(step.id)
    return o ? [{ step, o }] : []
  })
  return parts.map(({ step, o }, i) => {
    const top = o.kind === 'Platform' || o.kind === 'Prop' ? o.y + o.h : o.y,
      free = o.kind === 'Route step',
      other = parts[i + 1]?.o ?? parts[i - 1]?.o,
      sign = parts[i + 1] ? 1 : -1,
      style = step.gate ?? 'auto'
    return {
      id: step.id,
      x: o.x,
      // A flight ring stands on its lowest point.
      y: o.kind === 'Prop' ? o.y : top,
      z: o.z,
      w: o.w,
      h: o.kind === 'Prop' ? o.h : 0,
      d: o.d,
      turn: T.MathUtils.degToRad(o.yaw),
      free,
      deck: o.kind === 'Platform',
      style,
      role: roleOf(
        parts.map((p) => p.step),
        i,
      ),
      save: !!step.checkpoint,
      color: step.color ?? null,
      hoopRadius: Math.max(1.6, Math.min(o.w, o.d) / 2),
      heading:
        free && o.yaw
          ? T.MathUtils.degToRad(o.yaw)
          : other
            ? Math.atan2(-(other.x - o.x) * sign, -(other.z - o.z) * sign)
            : T.MathUtils.degToRad(o.yaw),
    }
  })
}

// Has the player reached this step? Platforms use the game's own deck check. A checkpoint on
// open ground counts from well around its pad, so nobody has to aim for it.
const beside = 0.6,
  around = 6
export function reaches(p, pos) {
  const x = pos.x - p.x,
    z = pos.z - p.z
  if (p.style === 'hoop') {
    const along = x * Math.sin(p.heading) + z * Math.cos(p.heading),
      across = x * Math.cos(p.heading) - z * Math.sin(p.heading),
      up = pos.y + 0.9 - (p.y + p.h + p.hoopRadius)
    return Math.abs(along) < 1.6 && Math.hypot(across, up) < p.hoopRadius + 0.4
  }
  const c = Math.cos(p.turn),
    s = Math.sin(p.turn),
    room = p.free && p.save ? around : beside
  return (
    Math.abs(x * c - z * s) < p.w / 2 + room &&
    Math.abs(x * s + z * c) < p.d / 2 + room &&
    pos.y > p.y - 1.25 &&
    pos.y < p.y + p.h + 4.75
  )
}

// Draws one step into a group. The game and Studio share it, so what you see
// while editing is what players get.
// Beams are there to be seen from afar, so fog doesn't hide them. Studio shows gates as they are,
// and worlds merge them into the scenery, where the matter says the same.
const beams = new Map()
function clear(material) {
  const key = material.color.getHex()
  if (!beams.has(key)) beams.set(key, Object.assign(material.clone(), { fog: false }))
  return beams.get(key)
}
export function buildGate(parent, p, { box, mesh, group, navy, white }) {
  const free = p.free && padded.includes(p.style),
    color = p.color ? new T.Color(p.color).getHex() : markColours[p.role]
  const place = (heading) => {
    const g = group(parent, p.x, p.y + p.h, p.z)
    g.rotation.y = heading
    return g
  }
  if (p.style === 'none') return
  if (free) {
    const pad = mesh(
      place(p.turn),
      new T.CylinderGeometry(0.5, 0.54, 0.12, 28),
      p.style === 'pad' ? color : 0x1c4b55,
      0,
      0,
      0,
    )
    pad.scale.set(p.w, 1, p.d)
  }
  const g = place(p.heading),
    // Across the way the player is going, out to the edges of the piece whichever way it's turned.
    skew = p.heading - p.turn,
    wide = Math.min(
      p.w / Math.max(0.001, Math.abs(Math.cos(skew))),
      p.d / Math.max(0.001, Math.abs(Math.sin(skew))),
    ),
    half = Math.min(wide, 40) / 2 - 0.42,
    { style } = p
  if (style === 'posts' || (style === 'auto' && p.role !== 'step'))
    for (const k of [-1, 1]) {
      box(g, navy, k * half, 2, 0, 0.23, 4, 0.23)
      box(g, color, k * half, 3, 0, 0.33, 2, 0.33)
    }
  if (style === 'arch') {
    for (const k of [-1, 1]) {
      box(g, navy, k * half, 2.6, 0, 0.42, 5.2, 0.42)
      box(g, color, k * half, 0.5, 0, 0.7, 1, 0.7)
    }
    box(g, color, 0, 5.4, 0, half * 2 + 0.9, 0.9, 0.5)
    box(g, white, 0, 5.4, 0.02, half * 2 - 0.2, 0.3, 0.52)
  }
  if (style === 'flags')
    for (const k of [-1, 1]) {
      box(g, navy, k * half, 2.2, 0, 0.16, 4.4, 0.16)
      const flag = mesh(
        g,
        new T.CylinderGeometry(0.75, 0.75, 0.08, 3, 1).rotateX(Math.PI / 2).rotateZ(-Math.PI / 2),
        color,
        k * half + 0.45,
        3.75,
        0,
      )
      flag.scale.set(1.1, 0.8, 1)
    }
  if (style === 'chequered') {
    const nx = Math.min(16, Math.max(4, Math.round(p.w / 1.35))),
      nz = Math.min(16, Math.max(4, Math.round(p.d / 1.35))),
      floor = place(p.turn)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        box(
          floor,
          (i + j) % 2 ? white : navy,
          (p.w - 0.3) * ((i + 0.5) / nx - 0.5),
          0.09,
          (p.d - 0.3) * ((j + 0.5) / nz - 0.5),
          (p.w - 0.3) / nx,
          0.04,
          (p.d - 0.3) / nz,
        )
    for (const k of [-1, 1]) {
      box(g, navy, k * half, 2, 0, 0.23, 4, 0.23)
      box(g, color, k * half, 3, 0, 0.33, 2, 0.33)
    }
  }
  // A small light set into a platform. The whole platform counts, however big it is.
  if (style === 'pad' && !p.free) {
    const light = Math.min(2.2, p.w * 0.5, p.d * 0.5)
    mesh(place(p.turn), new T.CylinderGeometry(0.5, 0.54, 0.08, 28), color, 0, 0.04, 0).scale.set(
      light,
      1,
      light,
    )
  }
  if (style === 'beacon') {
    const beam = of('light', mesh(g, new T.CylinderGeometry(0.16, 0.16, 26, 8), color, 0, 13, 0))
    beam.material = clear(beam.material)
    mesh(g, new T.TorusGeometry(1.1, 0.12, 6, 28).rotateX(Math.PI / 2), color, 0, 0.12, 0)
  }
  if (style === 'hoop') {
    for (const [r, t, c] of [
      [p.hoopRadius + 0.6, 0.6, navy],
      [p.hoopRadius, 0.42, color],
      [p.hoopRadius + 1.3, 0.14, white],
    ])
      mesh(
        g,
        new T.TorusGeometry(r, t * Math.min(1, p.hoopRadius / 6), 8, 56),
        c,
        0,
        p.hoopRadius,
        0,
      )
  }
}
