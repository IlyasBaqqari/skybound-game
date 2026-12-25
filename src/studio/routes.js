import * as T from 'three'
import { RUN, WALK } from '../player/speeds.js'
import { collider, variant } from './catalog.js'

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
      parts: 12,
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

export function jumpGuide(from, to) {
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
  for (const [name, speed, vy, color] of [
    ['Walk', WALK, 10.3, 0xffdd6a],
    ['Run', RUN, 8.65, 0x61f6cd],
    ['Edge', RUN + 1.9, 10.95, 0xff8766],
  ]) {
    const discriminant = vy * vy - 48 * rise
    const t = (vy + Math.sqrt(Math.max(0, discriminant))) / 24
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
      p.y += vy * s - 12 * s * s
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
