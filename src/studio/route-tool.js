import * as T from 'three'
import { dispose, variant } from '../worlds/format/assets.js'
import { buildGate, gateColours, gateStyles, layoutSteps, roleOf } from '../worlds/format/gates.js'
import { node } from './dom.js'

// Routes are the short named courses in a world. A level has one, its course.
// Each lists its steps in order. A step is a platform, a prop, or a spot on the
// ground or a land shape, and any of them can have a gate or be invisible.
export function createRouteTool($, helpers, tools) {
  const { getDraft, change, select, show, notify, redraw, newId, geometry, isLevel } = tools
  const lines = new T.Group(),
    gates = new T.Group()
  helpers.add(lines, gates)
  let active = null,
    adding = false,
    // The step whose gate is being edited.
    focused = null,
    drawn = ''
  const routes = () => getDraft().routes ?? []
  const isCourse = () => isLevel() && !!getDraft().world
  const current = () => (isCourse() ? routes()[0] : routes().find((r) => r.id === active))
  const find = (id) => getDraft().objects.find((o) => o.id === id)
  const top = (o) =>
    new T.Vector3(o.x, o.y + (['Platform', 'Prop'].includes(o.kind) ? o.h : 0) + 0.5, o.z)
  const ownerOf = (id) => routes().find((r) => r.steps.some((s) => s.id === id))
  // The gates themselves, drawn by the same code as the game. Pieces move
  // often, so only draw again when a step has really changed.
  function drawGates() {
    const all = routes().map((route) => layoutSteps(route, find)),
      text = JSON.stringify(all)
    if (text === drawn) return
    drawn = text
    gates.traverse((o) => o.geometry?.dispose())
    gates.clear()
    for (const steps of all)
      if (steps.length > 1) for (const p of steps) buildGate(gates, p, geometry)
  }

  // Lines join the steps, so the order is clear without playing.
  function draw() {
    drawGates()
    while (lines.children.length) dispose(lines.children[0])
    lines.visible = tools.isOpen()
    if (!lines.visible) return
    for (const route of routes()) {
      const points = route.steps
          .map((s) => find(s.id))
          .filter(Boolean)
          .map(top),
        on = route === current() || !current()
      if (points.length > 1) {
        const line = new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({
            color: gateColours.start,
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
            color: gateColours[roleOf(route.steps, i)],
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
    if (adding)
      $('hint').textContent = 'Click platforms, props, land or the ground in order · Esc when done'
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
      role = roleOf(route.steps, i),
      gate = step.gate && step.gate !== 'auto' ? gateStyles[step.gate] : '',
      middle = i > 0 && i < route.steps.length - 1
    const icon = (text, title, onclick, disabled = false) =>
      node('button', { textContent: text, title, ariaLabel: title, onclick, disabled })
    return node(
      'div',
      { className: 'item step ' + role + (focused === step.id ? ' on' : '') },
      node('i', { textContent: i + 1 }),
      node('button', {
        className: 'name',
        textContent:
          { start: 'Start', end: isCourse() ? 'Finish' : 'End', check: 'Checkpoint', step: 'Step' }[
            role
          ] +
          ' · ' +
          (o?.kind === 'Route step' ? 'Ground' : (o?.name ?? 'Missing')) +
          (gate && ' · ' + gate),
        onclick: () => {
          focused = step.id
          show(step.id)
        },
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
  const focus = (route = current()) => route?.steps.find((s) => s.id === focused)
  function stepFields(route) {
    const step = focus(route)
    $('stepEditor').hidden = !step
    if (!step) return
    const role = roleOf(route.steps, route.steps.indexOf(step)),
      free = find(step.id)?.kind === 'Route step'
    $('stepGate').value = step.gate ?? 'auto'
    $('stepColor').value =
      step.color ?? '#' + (role === 'check' ? 0xffb44a : 0x28ffd2).toString(16).padStart(6, '0')
    $('stepReset').hidden = !step.color
    $('stepNote').textContent =
      (step.gate === 'none'
        ? 'Nothing is drawn, so your own pieces mark the spot. It still counts. '
        : step.gate === 'hoop'
          ? 'Players have to go through the ring. '
          : '') +
      (free ? 'Scale the step to change how much space counts.' : 'It takes the size of its piece.')
  }
  const restyle = (fn) => {
    const step = focus()
    if (!step) return
    change()
    fn(step)
    redraw()
  }
  $('stepGate').onchange = () => restyle((step) => (step.gate = $('stepGate').value))
  $('stepColor').onchange = () => restyle((step) => (step.color = $('stepColor').value))
  $('stepReset').onclick = () => restyle((step) => (step.color = null))
  $('stepAll').onclick = () =>
    restyle(({ gate, color }) => {
      for (const other of current().steps) Object.assign(other, { gate, color })
    })
  function render() {
    if (!getDraft().world) {
      drawn = ''
      gates.clear()
      return
    }
    if (!current()) active = null
    const course = isCourse()
    $('routeNew').hidden = $('routeList').hidden = $('routeDelete').hidden = course
    $('routeSkill').parentElement.hidden = course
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
      const picked = route.steps.find((s) => s.id === tools.selected())
      if (picked) focused = picked.id
      $('stepList').replaceChildren(...route.steps.map((step, i) => stepRow(route, step, i)))
      stepFields(route)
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
    choose(id) {
      open(id)
      const first = find(current()?.steps[0]?.id)
      if (first) tools.focus({ x: first.x, y: first.y, z: first.z }, 30)
    },
    stop: () => setAdding(false),
    get adding() {
      return adding
    },
    reset() {
      active = focused = null
      drawn = ''
      setAdding(false)
    },
    // A click in the world while adding: on a platform, or on open ground.
    add(id, point) {
      const o = find(id),
        deck = ['Platform', 'Prop'].includes(o?.kind) ? o : null
      if (deck) {
        const owner = ownerOf(id)
        if (owner)
          return notify(
            owner === current()
              ? 'That is already a step'
              : 'That belongs to ' + owner.name + '. A piece can only be in one route',
          )
      } else if (o?.kind === 'Route step') return notify('That is already a step')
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
          id: step,
        })
      }
      current().steps.push({ id: step, checkpoint: false, gate: 'auto', color: null })
      focused = step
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
