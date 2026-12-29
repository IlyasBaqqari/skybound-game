import { gateStyles, roleOf } from '../worlds/format/gates.js'
import { icon } from './dom.js'

const TWICE = 380

// The rows of the Routes page, which work like those of the scene list. Each route opens to
// its steps. Click one to pick it, drag it to another place, and point at it for its buttons.
export function createRouteList($, tools) {
  const { find, routes, isCourse } = tools,
    box = $('routeRows'),
    tag = $('dragTag'),
    opened = new Set()
  let rows = [],
    naming = null
  // A course is the only one there is, so it never needs opening.
  const isOpen = ({ id }) => isCourse() || opened.has(id)
  const titleOf = ({ id }) => {
    const o = find(id)
    return !o ? 'Missing' : o.kind === 'Route step' ? 'Ground' : o.name
  }

  // ---- Drawing it
  function flatten() {
    const all = []
    for (const route of routes()) {
      all.push({ key: route.id, route })
      if (!isOpen(route)) continue
      route.steps.forEach((step, i) => all.push({ key: step.id, route, step, i }))
      all.push({ key: route.id + ':add', route, press: () => tools.add(route) })
    }
    if (!isCourse()) all.push({ key: 'new', press: tools.create })
    return all
  }
  const button = (act, name, title, on = false) =>
    `<button data-act="${act}" class="sight${on ? ' on' : ''}" title="${title}" aria-label="${title}">${icon(name)}</button>`
  function routeRow(row, { route }) {
    const open = isOpen(route)
    row.setAttribute('aria-expanded', open)
    row.innerHTML =
      (isCourse()
        ? ''
        : `<button class="turn" data-act="fold" aria-label="${open ? 'Close' : 'Open'}">${icon(open ? 'down' : 'right')}</button>`) +
      `<span class="sign route">${icon('route')}</span><span class="name"></span><small>${route.steps.length}</small>` +
      (isCourse() ? '' : button('delete', 'delete', 'Delete route'))
    row.querySelector('.name').textContent = row.title = route.name
    row.classList.toggle('on', tools.active() === route && !tools.focused())
  }
  function stepRow(row, { route, step, i }) {
    const role = roleOf(route.steps, i),
      ends = role === 'start' || role === 'end',
      says = { start: 'Start', end: isCourse() ? 'Finish' : 'End' }[role] ?? '',
      gate = step.gate && step.gate !== 'auto' ? ' · ' + gateStyles[step.gate] : ''
    row.innerHTML =
      `<span class="count ${role}">${i + 1}</span><span class="name"></span><small>${says}</small>` +
      (ends
        ? ''
        : button(
            'check',
            'flag',
            step.checkpoint ? 'Remove checkpoint' : 'Make checkpoint',
            step.checkpoint,
          )) +
      button('remove', 'close', 'Remove step')
    row.querySelector('.name').textContent = titleOf(step)
    row.title = titleOf(step) + gate
    row.classList.add('stepRow')
    row.classList.toggle('on', tools.focused() === step.id)
    row.classList.toggle('off', !find(step.id))
  }
  function pressRow(row, { route }) {
    const adding = route && tools.adding(route)
    row.classList.add('pressRow')
    row.classList.toggle('stepRow', !!route)
    row.classList.toggle('on', !!adding)
    row.innerHTML = `<span class="sign">${icon('add')}</span><span class="name">${!route ? 'New route' : adding ? 'Done adding' : 'Add steps'}</span>`
  }
  function rowNode(item, i) {
    const row = document.createElement('div')
    row.className = 'treeRow'
    row.dataset.row = i
    row.setAttribute('role', 'treeitem')
    ;(item.press ? pressRow : item.step ? stepRow : routeRow)(row, item)
    if (naming === item.key) {
      const input = document.createElement('input')
      input.id = 'routeName'
      input.maxLength = 45
      input.setAttribute('aria-label', 'Name')
      input.value = item.route.name
      input.onchange = input.onblur = () => nameIt(item.route, input.value.trim())
      row.querySelector('.name').replaceWith(input)
    }
    return row
  }
  function draw() {
    if (naming && $('routeName')?.matches(':focus')) return
    rows = flatten()
    box.replaceChildren(...rows.map(rowNode))
  }
  function reveal(key) {
    const { route } = rows.find((row) => row.key === key) ?? {},
      owner = route ?? routes().find((r) => r.steps.some((s) => s.id === key))
    if (owner) opened.add(owner.id)
    draw()
    box.children[rows.findIndex((row) => row.key === key)]?.scrollIntoView({ block: 'nearest' })
  }

  // ---- Names
  function nameIt(route, name) {
    if (naming !== route.id) return
    naming = null
    if (name && name !== route.name) tools.rename(route, name)
    draw()
  }

  // ---- Picking
  const rowAt = (e) => rows[e.target.closest?.('.treeRow')?.dataset.row]
  const acts = {
    fold({ route }) {
      if (!opened.delete(route.id)) opened.add(route.id)
      draw()
    },
    delete: ({ route }) => tools.remove(route),
    remove: ({ route, step }) => tools.removeStep(route, step),
    check: ({ step }) => tools.check(step),
  }
  let press = null,
    moved = false,
    last = { key: null, at: 0 }
  // Clicks are counted here, as picking something draws the rows again between them.
  box.addEventListener('click', (e) => {
    const item = rowAt(e)
    if (!item || moved || e.target.closest('input')) return
    const act = e.target.closest('[data-act]')?.dataset.act
    if (act) return acts[act](item)
    if (item.press) return item.press()
    const now = performance.now(),
      twice = last.key === item.key && now - last.at < TWICE,
      { route, step } = item
    last = { key: item.key, at: twice ? 0 : now }
    if (!twice) {
      if (step) return tools.pick(step)
      opened.add(route.id)
      return tools.open(route)
    }
    if (step || !e.target.closest('.name')) return tools.visit(route, step)
    naming = route.id
    draw()
    $('routeName').select()
  })
  box.addEventListener('pointermove', (e) => {
    if (press || e.buttons) return
    const { step } = rowAt(e) ?? {}
    tools.preview(step && find(step.id) ? step.id : null)
  })
  box.addEventListener('pointerleave', () => tools.preview(null))

  // ---- Dragging a step to another place, or into another route
  box.addEventListener('pointerdown', (e) => {
    const item = rowAt(e)
    if (item?.step && e.button === 0 && !e.target.closest('[data-act]'))
      press = { item, x: e.clientX, y: e.clientY }
  })
  // Where a step would go: before the one at `i` of a route.
  function placeAt(x, y) {
    const { left, right, top, bottom } = box.getBoundingClientRect()
    if (x < left || x > right || y < top || y > bottom) return null
    const row = box.getRootNode().elementFromPoint(x, y)?.closest?.('.treeRow'),
      item = rows[row?.dataset.row]
    if (!item?.route) return null
    const { route, step, i } = item
    if (!step) return { route, i: item.press || !isOpen(route) ? route.steps.length : 0, row }
    const edge = row.getBoundingClientRect(),
      after = y > edge.top + edge.height / 2
    return { route, i: i + after, row, side: after ? 'after' : 'before' }
  }
  function mark(to) {
    for (const row of box.children) {
      const here = row === to?.row
      row.classList.toggle('into', here && !to.side)
      for (const side of ['before', 'after']) row.classList.toggle(side, here && to.side === side)
    }
  }
  window.addEventListener('pointermove', (e) => {
    if (!press) return
    const { clientX: x, clientY: y } = e
    if (!press.dragging) {
      if (Math.hypot(x - press.x, y - press.y) < 6) return
      press.dragging = true
      tag.textContent = titleOf(press.item.step)
      tag.hidden = false
      tools.preview(null)
    }
    const edge = box.getBoundingClientRect()
    tag.style.transform = `translate(${x + 12}px, ${y + 10}px)`
    if (y < edge.top + 26) box.scrollTop -= 9
    else if (y > edge.bottom - 26) box.scrollTop += 9
    press.to = placeAt(x, y)
    mark(press.to)
  })
  function letGo() {
    const { dragging, item, to } = press ?? {}
    press = null
    if (!dragging) return
    tag.hidden = true
    mark(null)
    // The click that ends a drag isn't one.
    moved = true
    setTimeout(() => (moved = false))
    return to && { ...item, to }
  }
  window.addEventListener('pointerup', () => {
    const { route, step, i, to } = letGo() ?? {}
    if (!to) return
    const at = to.route === route && to.i > i ? to.i - 1 : to.i
    if (to.route !== route || at !== i) tools.move(route, step, to.route, at)
  })
  window.addEventListener('pointercancel', letGo)
  return {
    draw,
    reveal,
    reset() {
      opened.clear()
      naming = null
    },
  }
}
