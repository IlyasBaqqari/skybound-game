import * as T from 'three'
import { dispose, variant } from '../worlds/format/assets.js'
import { node } from './hub.js'

const colours = { start: 0x28ffd2, step: 0x7fd9ff, check: 0xffb44a, end: 0xff7ba5 }

// Routes are the short named courses in a world. A route lists its steps in
// order. Each step is a platform, or a marker on open ground.
export function createRouteTool($, helpers, tools) {
  const { getDraft, change, select, show, notify, redraw, newId } = tools
  const lines = new T.Group()
  helpers.add(lines)
  let active = null,
    adding = false
  const routes = () => getDraft().routes ?? []
  const current = () => routes().find((r) => r.id === active)
  const find = (id) => getDraft().objects.find((o) => o.id === id)
  const top = (o) => new T.Vector3(o.x, o.y + (o.kind === 'Platform' ? o.h : 0) + 0.5, o.z)
  const ownerOf = (id) => routes().find((r) => r.steps.some((s) => s.id === id))
  const roleOf = (route, i) =>
    !i
      ? 'start'
      : i === route.steps.length - 1
        ? 'end'
        : route.steps[i].checkpoint
          ? 'check'
          : 'step'

  // Lines join the steps, so the order is clear without playing.
  function draw() {
    while (lines.children.length) dispose(lines.children[0])
    lines.visible = tools.isOpen()
    if (!lines.visible) return
    for (const route of routes()) {
      const points = route.steps
          .map((s) => find(s.id))
          .filter(Boolean)
          .map(top),
        on = route.id === active || !active
      if (points.length > 1) {
        const line = new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({
            color: colours.start,
            depthTest: false,
            transparent: true,
            opacity: on ? 1 : 0.3,
          }),
        )
        line.renderOrder = 180
        lines.add(line)
      }
      points.forEach((p, i) => {
        const dot = new T.Mesh(
          new T.SphereGeometry(on ? 0.34 : 0.2, 12, 8),
          new T.MeshBasicMaterial({
            color: colours[roleOf(route, i)],
            depthTest: false,
            transparent: true,
            opacity: on ? 1 : 0.4,
          }),
        )
        dot.position.copy(p)
        dot.renderOrder = 181
        lines.add(dot)
      })
    }
  }
  function setAdding(value) {
    adding = value && !!current()
    $('stepsAdd').classList.toggle('on', adding)
    $('stepsAdd').textContent = adding ? 'Done adding' : 'Add steps'
    if (adding) $('hint').textContent = 'Click platforms or the ground in order · Esc when done'
  }
  function open(id) {
    active = id
    setAdding(false)
    render()
  }
  function edit(fn) {
    change()
    fn(current())
    redraw()
  }
  function move(i, by) {
    edit(({ steps }) => steps.splice(i + by, 0, ...steps.splice(i, 1)))
  }
  function removeStep(i) {
    edit((route) => {
      const [{ id }] = route.steps.splice(i, 1)
      // Markers exist only for their route. Platforms stay.
      if (find(id)?.kind === 'Route step')
        getDraft().objects = getDraft().objects.filter((o) => o.id !== id)
    })
  }
  function stepRow(route, step, i) {
    const o = find(step.id),
      role = roleOf(route, i),
      middle = i > 0 && i < route.steps.length - 1
    const icon = (text, title, onclick, disabled = false) =>
      node('button', { textContent: text, title, ariaLabel: title, onclick, disabled })
    return node(
      'div',
      { className: 'item step ' + role + (tools.selected() === step.id ? ' on' : '') },
      node('i', { textContent: i + 1 }),
      node('button', {
        className: 'name',
        textContent:
          { start: 'Start', end: 'End', check: 'Checkpoint', step: 'Step' }[role] +
          ' · ' +
          (o?.kind === 'Platform' ? o.name : 'Ground'),
        onclick: () => show(step.id),
      }),
      middle &&
        icon(
          step.checkpoint ? '⚑' : '⚐',
          step.checkpoint ? 'Remove checkpoint' : 'Make checkpoint',
          () => edit((r) => (r.steps[i].checkpoint = !step.checkpoint)),
        ),
      icon('↑', 'Move earlier', () => move(i, -1), !i),
      icon('↓', 'Move later', () => move(i, 1), i === route.steps.length - 1),
      icon('×', 'Remove step', () => removeStep(i)),
    )
  }
  function render() {
    if (!getDraft().world) return
    if (!current()) active = null
    $('routeList').replaceChildren(
      ...routes().map((r) =>
        node(
          'button',
          {
            className: r.id === active ? 'on' : '',
            onclick: () => open(r.id === active ? null : r.id),
          },
          r.name + ' · ' + r.steps.length + (r.steps.length === 1 ? ' step' : ' steps'),
        ),
      ),
    )
    const route = current()
    $('routeEditor').hidden = !route
    if (route) {
      $('routeName').value = route.name
      $('routeSkill').value = route.skill
      $('stepList').replaceChildren(...route.steps.map((step, i) => stepRow(route, step, i)))
    }
    draw()
  }
  $('routeNew').onclick = () => {
    change()
    const route = {
      id: newId('Route'),
      name: 'Route ' + (routes().length + 1),
      skill: '',
      steps: [],
    }
    getDraft().routes.push(route)
    active = route.id
    redraw()
    setAdding(true)
  }
  $('stepsAdd').onclick = () => {
    const value = !adding
    select(null)
    setAdding(value)
  }
  $('routeName').onchange = () => edit((r) => (r.name = $('routeName').value.trim() || r.name))
  $('routeSkill').onchange = () => edit((r) => (r.skill = $('routeSkill').value.trim()))
  $('routeDelete').onclick = () => {
    change()
    const route = current(),
      ids = new Set(route.steps.map((s) => s.id)),
      draft = getDraft()
    draft.routes = draft.routes.filter((r) => r !== route)
    draft.objects = draft.objects.filter((o) => o.kind !== 'Route step' || !ids.has(o.id))
    active = null
    setAdding(false)
    redraw()
  }
  return {
    render,
    draw,
    stop: () => setAdding(false),
    get adding() {
      return adding
    },
    reset() {
      active = null
      setAdding(false)
    },
    // A click in the world while adding: on a platform, or on open ground.
    add(id, point) {
      const o = find(id),
        deck = o?.kind === 'Platform' ? o : null
      if (deck) {
        const owner = ownerOf(id)
        if (owner)
          return notify(
            owner === current()
              ? 'That platform is already in this route'
              : 'That platform belongs to ' + owner.name + '. A platform can only be in one route',
          )
      } else if (o?.kind === 'Route step') return notify('That step is already in a route')
      else if (!point) return
      change()
      let step = id
      if (!deck) {
        step = newId('Step')
        const { x, y, z } = point
        getDraft().objects.push({
          ...variant('Route step'),
          name: 'Step',
          x,
          y,
          z,
          pitch: 0,
          yaw: 0,
          roll: 0,
          parts: 12,
          id: step,
        })
      }
      current().steps.push({ id: step, checkpoint: false })
      redraw()
      setAdding(true)
    },
    // Where a piece sits in a route, for the inspector.
    describe(id) {
      const route = ownerOf(id)
      if (!route) return ''
      const i = route.steps.findIndex((s) => s.id === id)
      return 'Step ' + (i + 1) + ' of ' + route.steps.length + ' in ' + route.name
    },
  }
}
