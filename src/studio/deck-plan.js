import { newArrow } from '../worlds/format/assets.js'

// A top-down plan of the selected platform. Each arrow has its own place,
// direction, size and colour.
export function createDeckPlan($, current, change, update) {
  let active = 0,
    drag
  const plan = $('plan')
  const arrows = () => current()?.arrows ?? []
  function render() {
    const o = current()
    if (o?.kind !== 'Platform') return
    active = Math.max(0, Math.min(active, arrows().length - 1))
    const longest = Math.max(o.w, o.d),
      px = 180
    const w = Math.max(34, (o.w / longest) * px),
      h = Math.max(34, (o.d / longest) * px)
    plan.style.width = w + 'px'
    plan.style.height = h + 'px'
    plan.replaceChildren()
    arrows().forEach((a, i) => {
      const b = document.createElement('button')
      b.className = 'planArrow'
      b.classList.toggle('on', i === active)
      b.style.left = 50 + a.x * 100 + '%'
      b.style.top = 50 + a.z * 100 + '%'
      b.style.color = a.color
      b.style.transform = 'translate(-50%,-50%) rotate(' + a.angle + 'deg)'
      b.title = 'Arrow ' + (i + 1) + ' · Drag to move'
      b.innerHTML =
        '<svg viewBox="0 0 24 24">' +
        Array.from({ length: a.count }, (_, n) => {
          const y = 15 + (n - (a.count - 1) / 2) * 6
          return '<path d="M4 ' + y + 'l8-7 8 7"/>'
        }).join('') +
        '</svg>'
      b.onpointerdown = (e) => {
        if (e.button) return
        active = i
        b.setPointerCapture(e.pointerId)
        const box = plan.getBoundingClientRect()
        drag = { box, moved: false, dx: e.clientX, dy: e.clientY, x: a.x, z: a.z }
      }
      b.onpointermove = (e) => {
        if (!drag || !b.hasPointerCapture(e.pointerId)) return
        const dx = (e.clientX - drag.dx) / drag.box.width,
          dz = (e.clientY - drag.dy) / drag.box.height
        if (!drag.moved && Math.hypot(e.clientX - drag.dx, e.clientY - drag.dy) < 3) return
        if (!drag.moved) change()
        drag.moved = true
        // Work on the live copy: undo keeps the version before the drag.
        const live = arrows()[i]
        live.x = snap(Math.max(-0.5, Math.min(0.5, drag.x + dx)))
        live.z = snap(Math.max(-0.5, Math.min(0.5, drag.z + dz)))
        b.style.left = 50 + live.x * 100 + '%'
        b.style.top = 50 + live.z * 100 + '%'
        update()
      }
      b.onlostpointercapture = () => {
        drag = null
        render()
      }
      plan.append(b)
    })
    const a = arrows()[active]
    $('arrowFields').hidden = !a
    $('arrowAdd').disabled = arrows().length >= 24
    if (!a) return
    $('arrowTitle').textContent = 'Arrow ' + (active + 1) + ' of ' + arrows().length
    $('arrowAngle').value = Math.round(a.angle)
    $('arrowTurn').value = Math.round(a.angle)
    $('arrowSize').value = a.size
    $('arrowCount').value = a.count
    $('arrowColor').value = a.color
    for (const b of $('compass').children) b.classList.toggle('on', +b.dataset.angle === a.angle)
  }
  const snap = (v) => (Math.abs(v) < 0.035 ? 0 : Math.round(v * 100) / 100)
  function edit(values, live = false) {
    const a = arrows()[active]
    if (!a) return
    if (!live) change()
    Object.assign(arrows()[active], values)
    update()
    render()
  }
  const turn = (n) => ((Math.round(n) % 360) + 360) % 360
  $('arrowAngle').onchange = () => edit({ angle: turn(+$('arrowAngle').value || 0) })
  let turning = false
  $('arrowTurn').oninput = () => {
    edit({ angle: turn(+$('arrowTurn').value) }, turning)
    turning = true
  }
  $('arrowTurn').onchange = () => (turning = false)
  $('arrowSize').onchange = () => edit({ size: +$('arrowSize').value })
  $('arrowCount').onchange = () => edit({ count: +$('arrowCount').value })
  $('arrowColor').onchange = () => edit({ color: $('arrowColor').value })
  for (const b of $('compass').children) b.onclick = () => edit({ angle: +b.dataset.angle })
  $('arrowAdd').onclick = () => {
    const last = arrows()[active],
      { w, d } = current(),
      room = Math.max(0.25, Math.round(Math.min(w, d) * 0.4) / 4)
    change()
    const next = { ...newArrow(), size: Math.min(1, last?.size ?? room) }
    if (last) next.color = last.color
    // Each new arrow takes a free side of the deck and points outwards.
    const free = [
      [0, -0.3, 0],
      [0.3, 0, 90],
      [0, 0.3, 180],
      [-0.3, 0, 270],
    ].find(([x, z]) => !arrows().some((a) => Math.hypot(a.x - x, a.z - z) < 0.15))
    if (free) [next.x, next.z, next.angle] = free
    current().arrows.push(next)
    active = arrows().length - 1
    update()
    render()
  }
  $('arrowRemove').onclick = () => {
    change()
    arrows().splice(active, 1)
    update()
    render()
  }
  return {
    render,
    reset() {
      active = 0
    },
  }
}
