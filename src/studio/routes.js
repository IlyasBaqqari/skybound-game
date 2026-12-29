import * as T from 'three'
import { mechanics } from '../core/mechanics.js'
import { RUN, WALK } from '../player/speeds.js'
import { variant } from './assets.js'
import { collider } from '../worlds/format/colliders.js'

// Small modular route. Every piece is an ordinary editable object.
export function trainingRoute(point, heading, gap, rise) {
  const result = []
  const dx = Math.round(Math.sin(heading)),
    dz = Math.round(Math.cos(heading))
  const add = (kind, i, height = 0) => {
    const x = point.x + dx * i * (gap + 5),
      z = point.z + dz * i * (gap + 5)
    const y = point.y + i * rise + height
    const base = variant(kind === 'Collectible' ? kind : 'Platform', kind)
    const o = {
      ...base,
      id: crypto.randomUUID(),
      name: base.name + ' · ' + (i + 1),
      x,
      y,
      z,
      yaw: (heading * 180) / Math.PI,
    }
    if (kind !== 'Collectible') o.y -= o.h
    result.push(o)
  }
  for (let i = 0; i < 6; i++) {
    add(i === 3 ? 'check' : i === 5 ? 'finish' : 'deck', i)
    if (i && i !== 3 && i !== 5) add('Collectible', i)
  }
  return result
}

// The same launch rule as groundJump in jumps.js. Its curve runs between two
// fixed speeds. An edge jump also adds speed along the ground.
function launches() {
  const { movement, jump } = mechanics,
    lift = (speed) =>
      T.MathUtils.lerp(jump.walking, jump.running, T.MathUtils.smoothstep(speed, WALK, RUN))
  const { walk, run } = movement
  return [
    ['Walk', walk, lift(walk), 0xffdd6a],
    ['Run', run, lift(run), 0x61f6cd],
    ['Edge', run + jump.edgeSpeed, lift(run) + jump.edgeBonus, 0xff8766],
  ]
}

export function jumpGuide(from, to) {
  const gravity = mechanics.gravity.normal
  const a = collider(from),
    b = collider(to)
  const rise = b.y - a.y,
    dx = b.x - a.x,
    dz = b.z - a.z
  const x = Math.sign(dx) * Math.max(0, Math.abs(dx) - (a.w + b.w) / 2)
  const z = Math.sign(dz) * Math.max(0, Math.abs(dz) - (a.d + b.d) / 2)
  const gap = Math.hypot(x, z)
  const start = new T.Vector3(
    a.x + T.MathUtils.clamp(dx / 2, -a.w / 2, a.w / 2),
    a.y + 0.05,
    a.z + T.MathUtils.clamp(dz / 2, -a.d / 2, a.d / 2),
  )
  if (x) start.x = a.x + (Math.sign(x) * a.w) / 2
  if (z) start.z = a.z + (Math.sign(z) * a.d) / 2
  const dir = new T.Vector3(x, 0, z).normalize()
  const group = new T.Group()
  const description = ['Gap ' + gap.toFixed(1) + ' m · Rise ' + rise.toFixed(1) + ' m']
  for (const [name, speed, vy, color] of launches()) {
    const discriminant = vy * vy - 2 * gravity * rise
    const t = (vy + Math.sqrt(Math.max(0, discriminant))) / gravity
    const range = t * speed
    description.push(
      name +
        ': ' +
        (discriminant < 0 ? 'too high' : range.toFixed(1) + ' m' + (range < gap ? ' · short' : '')),
    )
    if (!gap) continue
    const points = Array.from({ length: 41 }, (_, i) => {
      const s = (t * i) / 40,
        p = start.clone().addScaledVector(dir, s * speed)
      p.y += vy * s - (gravity / 2) * s * s
      return p
    })
    group.add(
      new T.Line(new T.BufferGeometry().setFromPoints(points), new T.LineBasicMaterial({ color })),
    )
  }
  return {
    group,
    description: description.join(' / ') + ' · Ideal arcs only, excluding assists and obstacles.',
  }
}
