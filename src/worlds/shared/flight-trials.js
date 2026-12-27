import * as T from 'three'

// Each world supplies its existing record prefix and ordered hoop coordinates.
export function flightTrials(scene, prefix, routes) {
  const trials = routes.map((route) => flightTrial(scene, prefix, route))
  return {
    reset() {
      for (const trial of trials) trial.reset()
    },
    get target() {
      return trials.find((t) => t.target)?.target
    },
    get label() {
      return trials.find((t) => t.label)?.label
    },
    step(...args) {
      for (const trial of trials) trial.step(...args)
    },
  }
}

function flightTrial(scene, prefix, { name, launch, course }) {
  const hoops = new T.Group()
  scene.add(hoops)
  const metal = new T.MeshStandardMaterial({ color: 0x663a46, roughness: 0.6, transparent: true })
  const light = new T.MeshBasicMaterial({ color: 0xffa338, transparent: true })
  const mint = new T.MeshBasicMaterial({ color: 0x44ffde, transparent: true })
  const rim = new T.TorusGeometry(13.73, 0.54, 10, 64),
    inner = new T.TorusGeometry(13, 0.36, 10, 64)
  const gates = course.map(([x, y, z], i) => {
    const gate = new T.Group(),
      ring = new T.Mesh(inner, i === course.length - 1 ? mint : light)
    gate.add(new T.Mesh(rim, metal), ring)
    gate.position.set(x, y, z)
    const [u, , v] = course[i - 1] || launch
    gate.rotation.y = Math.atan2(x - u, z - v)
    hoops.add(gate)
    return gate
  })
  const key = prefix + name
  let next = 0,
    time = 0,
    shown = 0
  const last = new T.Vector3(Infinity)
  // Hoops fade as the runner comes and goes. A respawn is under a wipe, so they're just there.
  function show(near, pos, dt) {
    const moved = last.distanceTo(pos) > 20
    last.copy(pos)
    shown = moved ? +near : T.MathUtils.clamp(shown + (near ? dt : -dt) * 1.4, 0, 1)
    hoops.visible = shown > 0
    for (const material of [metal, light, mint]) material.opacity = shown * shown * (3 - 2 * shown)
  }
  function reset() {
    next = 0
    time = 0
    for (const g of gates) g.visible = true
  }
  reset()
  return {
    reset,
    get target() {
      return next ? gates[next].position : null
    },
    get label() {
      return next ? name + '   ' + next + ' / ' + gates.length + '    ' + time.toFixed(1) + 's' : ''
    },
    step(dt, pos, flying, notify) {
      if (!flying && next) reset()
      const near =
        !!next || (pos.y > launch[1] - 58 && Math.hypot(pos.x - launch[0], pos.z - launch[2]) < 109)
      show(near, pos, dt)
      if (!flying || !near) return
      const goal = gates[next],
        d = pos.distanceTo(goal.position)
      if (next && (pos.y < goal.position.y - 20 || d > 115)) {
        reset()
        return
      }
      if (next) time += dt
      if (d > 16) return
      goal.visible = false
      next++
      if (next !== gates.length) return
      let best = time
      try {
        best = Math.min(Number(localStorage.getItem(key)) || Infinity, best)
        localStorage.setItem(key, best)
      } catch {}
      notify(name + ' · ' + time.toFixed(2) + 's · Best ' + best.toFixed(2) + 's')
      reset()
    },
  }
}
