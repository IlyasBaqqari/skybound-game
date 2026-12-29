import * as T from 'three'
import { dispose, variant } from './assets.js'
import { buildGate, gateColours, layoutSteps, roleOf } from '../worlds/format/gates.js'
import { createRouteList } from './route-list.js'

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
    // The step that is picked, whose gate can be changed.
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
    if (adding)
      $('hint').textContent = 'Click platforms, props, land or the ground in order · Esc when done'
    list.draw()
  }
  function edit(fn) {
    change()
    fn()
    redraw()
  }
  // Markers exist only for their route. Platforms stay.
  function dropMarkers(steps) {
    const ids = new Set(steps.map((s) => s.id)),
      draft = getDraft()
    draft.objects = draft.objects.filter((o) => o.kind !== 'Route step' || !ids.has(o.id))
  }
  function create() {
    change()
    const names = new Set(routes().map((r) => r.name))
    let n = routes().length + 1
    while (names.has('Route ' + n)) n++
    const route = { id: newId('Route'), name: 'Route ' + n, skill: '', steps: [] }
    getDraft().routes.push(route)
    active = route.id
    select(null)
    setAdding(true)
    list.reveal(route.id)
  }
  const list = createRouteList($, {
    find,
    routes: () => (getDraft().world ? routes() : []),
    isCourse,
    active: current,
    focused: () => focused,
    adding: (route) => adding && route === current(),
    preview: tools.preview,
    create,
    // Its line stands out from the rest, and what players do there can be changed.
    open(route) {
      active = route.id
      select(null)
    },
    pick: (step) => select(step.id),
    visit(route, step) {
      if (step) return show(step.id)
      const first = find(route.steps[0]?.id)
      if (first) tools.focus({ x: first.x, y: first.y, z: first.z }, 30)
    },
    add(route) {
      const value = !(adding && route === current())
      active = route.id
      select(null)
      setAdding(value)
    },
    rename: (route, name) => edit(() => (route.name = name)),
    remove(route) {
      edit(() => {
        getDraft().routes = routes().filter((r) => r !== route)
        dropMarkers(route.steps)
      })
    },
    removeStep(route, step) {
      edit(() => {
        route.steps = route.steps.filter((s) => s !== step)
        dropMarkers([step])
      })
    },
    check: (step) => edit(() => (step.checkpoint = !step.checkpoint)),
    move(from, step, to, at) {
      edit(() => {
        from.steps = from.steps.filter((s) => s !== step)
        to.steps.splice(at, 0, step)
      })
    },
  })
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
    $('stepGate').title = free
      ? 'Scale the step to change how much space counts'
      : 'It takes the size of its piece'
    $('stepNote').textContent =
      step.gate === 'none'
        ? 'Nothing is drawn here, but it still counts.'
        : step.gate === 'hoop'
          ? 'Players have to go through the ring.'
          : ''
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
    // Whatever is picked in the world is brought into view here.
    const picked = ownerOf(tools.selected()),
      fresh = picked && tools.selected() !== focused
    if (picked) {
      active = picked.id
      focused = tools.selected()
    } else if (!adding) focused = null
    const route = current()
    if (!route) active = null
    $('routesNote').hidden = routes().some((r) => r.steps.length)
    $('skillField').hidden = !route || !!focused || isCourse()
    if (route) $('routeSkill').value = route.skill
    stepFields(route)
    $('routeMore').hidden = $('skillField').hidden && $('stepEditor').hidden
    if (fresh) list.reveal(focused)
    else list.draw()
    draw()
  }
  $('routeSkill').onchange = () => edit(() => (current().skill = $('routeSkill').value.trim()))
  return {
    render,
    draw,
    choose(id) {
      active = id
      select(null)
      list.reveal(id)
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
      list.reset()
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
      redraw()
      focused = step
      setAdding(true)
      stepFields(current())
      $('routeMore').hidden = false
      $('skillField').hidden = true
      list.reveal(step)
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
