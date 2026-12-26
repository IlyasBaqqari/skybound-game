import * as T from 'three'
import { angles } from '../worlds/shared/pieces.js'

function project(p, camera) {
  const v = p.clone().project(camera)
  return new T.Vector2(((1 + v.x) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2)
}
// Drag distance is projected onto the selected local axis. Preserve the
// opposite face, including the base pivot when the top face is pulled.
export function pullFace(base, axis, sign, amount) {
  const dim = ['w', 'h', 'd'][axis],
    size = T.MathUtils.clamp(
      base[dim] + amount,
      0.1,
      base.kind === 'Area' ? 1200 : base.kind === 'Terrain' ? 400 : 150,
    )
  const shift = (size - base[dim]) * (axis === 1 ? (sign === 1 ? 0 : -1) : sign / 2)
  const v = new T.Vector3().setComponent(axis, shift).applyEuler(angles(base))
  return { [dim]: size, x: base.x + v.x, y: base.y + v.y, z: base.z + v.z }
}
export function extrusion($, camera, current, change, update, snap, done) {
  const container = document.createElement('div')
  container.id = 'faces'
  $('work').append(container)
  let drag
  const handles = []
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [-1, 1]) {
      const b = document.createElement('button')
      b.className = 'face'
      b.style.setProperty('--face', ['#ff786e', '#91ec85', '#75beff'][axis])
      b.textContent = (sign > 0 ? '+' : '−') + 'XYZ'[axis]
      b.title = 'Drag to extrude ' + b.textContent
      container.append(b)
      const handle = { axis, sign, b }
      handles.push(handle)
      b.onpointerdown = (e) => {
        if (e.button !== 0) return
        change()
        b.setPointerCapture(e.pointerId)
        drag = { base: { ...current() }, x: e.clientX, y: e.clientY, dir: handle.dir.clone() }
      }
      b.onpointermove = (e) => {
        if (!drag || !b.hasPointerCapture(e.pointerId)) return
        const d = drag.dir
        let length = ((e.clientX - drag.x) * d.x + (e.clientY - drag.y) * d.y) / d.lengthSq()
        if (snap()) length = Math.round(length / snap()) * snap()
        Object.assign(current(), pullFace(drag.base, axis, sign, length))
        update(current())
      }
      b.onlostpointercapture = () => {
        if (drag) done()
        drag = null
      }
    }
  return (enabled) => {
    const o = current()
    container.hidden = !enabled || !o
    if (container.hidden) return
    const centre = new T.Vector3(0, o.h / 2, 0).applyEuler(angles(o)).add(o)
    const anchor = project(centre, camera)
    for (const h of handles) {
      const normal = new T.Vector3().setComponent(h.axis, h.sign).applyEuler(angles(o))
      const point = centre.clone().addScaledVector(normal, [o.w, o.h, o.d][h.axis] / 2)
      const pixel = project(point, camera)
      h.dir = project(point.clone().add(normal), camera).sub(pixel)
      if (h.dir.length() < 1) h.dir.set(0, -h.sign * 6)
      const offset = pixel.clone().sub(anchor)
      if (offset.length() < 45) pixel.copy(anchor).addScaledVector(h.dir.clone().normalize(), 45)
      h.b.style.left = pixel.x + 'px'
      h.b.style.top = pixel.y + 'px'
    }
  }
}
