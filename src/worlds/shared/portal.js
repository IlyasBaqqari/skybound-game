import * as T from 'three'
import { plainAir } from '../../core/view.js'
import { kinds, particlePool } from '../../effects/particles.js'
import { createLightning, createRibbons } from '../../effects/energy.js'
import { hold, play, stop } from '../../effects/sound.js'
import { aqua, portalModel } from './portal-model.js'
import { portalLight } from './portal-light.js'
import { portalTravel, travelTime } from './portal-travel.js'
import { beatCount, portalPrompt } from '../../ui/portal-prompt.js'
import '../../../styles/portal.css'
import { accessible, nextWorld, order, worldName, worlds } from '../registry.js'

const $ = (id) => document.getElementById(id)
export const portals = [
  [-21, 14, -2],
  [-258, 52, 256],
  [392, 15, 399],
]
// Where the current world's portal stands. World files can leave it out.
export const portalAt = (i) => portals[i] ?? worlds[i].file?.portal?.at
// The unlock moment, in seconds. Wipes cover each cut between the two cameras.
const reveal = { cut: 1.18, charge: 1.5, ignite: 2.75, title: 3.2, titleEnds: 7.1, back: 7.3 }
// An open portal is heard from this far off, in metres, and at its fullest from `near`.
const HUM = { near: 5, far: 38 }
const wipeLead = 0.47,
  wipeLength = 0.95
const revealEnds = reveal.back - wipeLead + wipeLength
export function makePortal(scene, travel) {
  const root = new T.Group()
  scene.add(root)
  const { groove, lamps, hub, progress, channel, outer, marks, beam } = portalModel(root)
  const light = portalLight(root)
  const sparks = particlePool(root, 108, 3)
  // Hoops of light climb the beam, and arcs jump to the runner as it charges.
  const HOOPS = 4,
    STEPS = 49
  const hoops = createRibbons(root, HOOPS, STEPS)
  const loop = Array.from({ length: STEPS }, () => new T.Vector3())
  const arcs = createLightning(root, 7)
  const travelFX = portalTravel(root)
  function arc(from, to) {
    const a = Math.random() * 2 * Math.PI,
      b = a + 1.4 * (Math.random() - 0.5)
    from.set(4.53 * Math.sin(a), 0.36, 4.53 * Math.cos(a))
    to.set(0.45 * Math.sin(b), 0.5 + 1.5 * Math.random(), 0.45 * Math.cos(b))
  }
  // The shockwaves that follow ignition: a warm flare, then two cool echoes.
  const waves = [
    { delay: 0, length: 0.9, reach: 7.6, color: 0xffd98a },
    { delay: 0.22, length: 1.3, reach: 13.4, color: aqua },
    { delay: 0.5, length: 1.3, reach: 13.4, color: aqua },
  ]
  const smooth = T.MathUtils.smoothstep
  const title = $('portalTitle'),
    readout = $('portalCount')
  const anchor = new T.Vector3()
  const waitSeconds = 2.5
  const menu = $('worlds'),
    prompt = portalPrompt($('portalHint'), waitSeconds),
    glow = $('zap')
  let current = 0,
    block = false,
    phase = '',
    time = 0,
    charge = 0,
    clock = 0,
    ready = false,
    // Seen through the runner's eyes, the view is taken instead of the body, and faster.
    byEye = false
  const pace = () => (byEye ? 1.6 : 1)
  function reset() {
    phase = ''
    time = charge = 0
    block = false
    title.hidden = true
    document.body.classList.remove('reveal')
    beam.scale.y = 1
    beam.position.y = 2.78
    glow.style.opacity = 0
    readout.hidden = true
    prompt.hide()
  }
  function arrive() {
    phase = 'in'
    time = 0
    block = true
    charge = 1
  }
  function exit(destination) {
    if (!menu.open) return
    menu.close()
    if (current !== destination) travel(destination)
    arrive()
  }
  menu.oncancel = (e) => {
    e.preventDefault()
    exit(current)
  }
  $('stay').onclick = () => exit(current)
  // Listed worlds, and the one being visited if it is still a draft.
  let cards = []
  function deal() {
    const shown = order.includes(current) ? order : [...order, current]
    cards = shown.map((i) => {
      const card = document.createElement('button')
      card.dataset.world = i
      card.dataset.climate = worlds[i].climate
      card.innerHTML = '<span></span><small></small>'
      card.onclick = () => exit(i)
      return card
    })
    $('worldCards').replaceChildren(...cards)
  }
  deal()
  function select(counts) {
    deal()
    const here = worlds[current]
    $('stay').textContent = 'Exit in ' + here.name
    $('portalStatus').textContent = here.name + '  ·  ' + counts[current] + ' ' + here.token + 's'
    cards.forEach((card) => {
      const i = +card.dataset.world,
        open = i === current || accessible(i, counts),
        place = worlds[i],
        before = worlds[order[order.indexOf(i) - 1]]
      card.disabled = !open
      card.classList.toggle('undiscovered', !open)
      card.querySelector('span').textContent = open ? place.name : worldName(i, counts)
      card.setAttribute('aria-current', String(current === i))
      card.id =
        i > 2
          ? 'world-' + place.id
          : i === 2
            ? 'islandCard'
            : i === (current === 1 ? 0 : 1)
              ? 'travel'
              : 'homeCard'
      card.querySelector('small').textContent = open
        ? (current === i ? 'Here · ' : '') +
          counts[i] +
          ' / ' +
          place.total +
          ' ' +
          place.token +
          's'
        : accessible(worlds.indexOf(before), counts)
          ? 'Requires ' + before.goal + ' ' + before.token + 's in ' + before.name
          : 'Open the previous portal first'
    })
    menu.showModal()
  }
  function update(counts) {
    const { goal, token } = worlds[current],
      first = order[0],
      // The portal works once it has somewhere to go.
      open = order.some((i) => i !== current && accessible(i, counts))
    ready = open && (phase !== 'reveal' || time >= reveal.ignite)
    if (ready) readout.hidden = true
    else {
      $('gateRings').textContent = counts[current] + ' / ' + goal + ' ' + token + 's'
      $('needed').textContent = goal - counts[current] + ' more to open'
      readout.style.setProperty('--filled', (100 * counts[current]) / goal + '%')
    }
    const lap = (i) => 6 * Math.floor(200 * Math.min(1, counts[i] / worlds[i].goal))
    progress.geometry.setDrawRange(0, lap(first))
    outer.visible = channel.visible = current !== first
    outer.material.color.set(token === 'slice' ? 0xff4791 : aqua)
    outer.geometry.setDrawRange(0, lap(current))
    hub.material.color.set(ready ? 0xffdc75 : 0x8496af)
    hub.material.emissive.set(ready ? 0xff7516 : 0x000000)
    beam.visible = ready
    for (const m of [...marks, lamps]) m.material.color.set(ready ? 0xffffff : 0xffac38)
    groove.material.color.set(ready ? 0xffc04d : 0x8a5a1c)
    light.set({
      ready,
      inner: Math.min(1, counts[first] / worlds[first].goal),
      outer: current === first ? 0 : Math.min(1, counts[current] / worlds[current].goal),
      tint: outer.material.color,
    })
  }
  return {
    root,
    update,
    reveal() {
      const { goal, token } = worlds[current]
      title.querySelector('span').textContent = 'New world discovered'
      title.querySelector('b').textContent = worlds[nextWorld(current)].name
      title.querySelector('em').textContent = goal + ' ' + token + 's · Portal now open'
      phase = 'reveal'
      play('portal_intro', { delay: 0.2 })
      play('portal_open', { delay: reveal.charge })
      time = 0
      charge = 0
      prompt.hide()
      document.body.classList.add('reveal')
    },
    get cinematic() {
      return phase === 'reveal'
    },
    get cutaway() {
      return this.cinematic && time >= reveal.cut && time < reveal.back
    },
    get pull() {
      return this.cinematic && time < reveal.cut ? smooth(time, 0, 1.13) : 0
    },
    get wipe() {
      if (!this.cinematic) return 0
      for (const cut of [reveal.cut, reveal.back]) {
        const t = time - cut + wipeLead
        if (t >= 0 && t < wipeLength) return t
      }
      return 0
    },
    // Look back towards the Highland peaks as the beam ignites.
    frameCamera(camera) {
      const t = smooth(time, reveal.cut, reveal.back),
        a = -0.9 + 1.35 * t
      const dist = (camera.aspect < 1 ? 23 : 17) - 3 * t
      camera.position.set(dist * Math.sin(a), 10.5 - 4 * t, dist * Math.cos(a)).add(root.position)
      camera.lookAt(root.position.x, root.position.y + 0.3 + 1.26 * t, root.position.z)
      camera.fov = 51
      camera.updateProjectionMatrix()
    },
    suppressUntilExit() {
      block = true
    },
    place(enabled, index, counts) {
      reset()
      const at = portalAt(index)
      block = index !== order[0]
      root.visible = enabled && !!at
      current = index
      if (at) root.position.set(...at)
      update(counts)
    },
    get busy() {
      return !!phase
    },
    // How far it has charged under the runner, from 0 to 1.
    get charge() {
      return phase ? 0 : charge
    },
    // Taken and brought back, the runner is posed by the portal alone.
    pose(poses) {
      if (phase !== 'out' && phase !== 'in') return
      const still = phase === 'out' ? 0 : travelTime.in
      poses.travel(phase, byEye ? still : time)
    },
    // Which part of a trip this is, and the seconds into it.
    get trip() {
      return phase === 'out' || phase === 'menu' || phase === 'in' ? [phase, time] : null
    },
    get zoom() {
      // By eye the lens has settled again by the time the picture opens.
      return byEye && phase === 'in' ? 0 : charge * 21
    },
    get active() {
      return ready
    },

    tick(dt, pos, eligible, counts) {
      if (!root.visible) return
      if (phase === 'reveal') {
        const ending = reveal.back - wipeLead
        if (time < ending && time + dt >= ending) play('portal_outro')
        time += dt
        if (time > reveal.ignite) hold('portal_idle', 1, 1, 0.5)
        if (!ready && time >= reveal.ignite) update(counts)
        const rise = smooth(time, reveal.ignite, reveal.ignite + 0.8)
        beam.scale.y = Math.max(0.001, rise)
        beam.position.y = 0.28 + 2.5 * rise
        // The goal ring sweeps shut first, then the beam and three shockwaves fire.
        const lap = current === order[0] ? progress : outer
        const wound = smooth(time, reveal.charge, reveal.ignite)
        lap.geometry.setDrawRange(0, 6 * Math.floor(200 * wound))
        light.wind(current !== order[0], wound)
        marks.forEach((m, i) => m.scale.setScalar(time > reveal.ignite || i / 8 < wound ? 1.7 : 1))
        title.hidden = time < reveal.title || time > reveal.titleEnds
        if (time >= revealEnds) {
          for (const m of marks) m.scale.setScalar(1)
          update(counts)
          phase = ''
          time = 0
          document.body.classList.remove('reveal')
        }
        return
      }
      const d = Math.hypot(pos.x - root.position.x, pos.z - root.position.z)
      const near = Math.abs(pos.y - root.position.y) < 3
      if (d > 5.6) block = false
      if (ready) {
        const away = Math.hypot(d, pos.y - root.position.y)
        hold('portal_idle', 1 - smooth(away, HUM.near, HUM.far), 1, 0.5)
      }
      if (phase === 'out') {
        if ((time += dt * pace()) >= travelTime.out) {
          phase = 'menu'
          prompt.hide()
          select(counts)
        }
      } else if (phase === 'in') {
        // Not before now, as a new world is toured first.
        if (!time) play('portal_arrive')
        time += dt * pace()
        charge = Math.max(0, 1 - time / 0.5)
        if (time >= travelTime.in) phase = ''
      } else if (!phase) {
        const inside = eligible && near && d < 4 && ready && !block
        charge = inside ? Math.min(1, charge + dt / waitSeconds) : 0
        if (charge >= 1 - 1e-8) {
          phase = 'out'
          time = 0
          prompt.launch()
          stop('portal_charge')
          play('portal_leave')
        } else if (inside) {
          prompt.show(charge)
          hold('portal_charge', 0.3 + 0.7 * charge, 0.8 + 0.6 * charge)
        } else prompt.hide()
      }
    },
    draw(dt, { runner, body, shadow }, camera, firstPerson) {
      byEye = firstPerson
      runner.scale.setScalar(1)
      if (!root.visible) return
      // Project the locked portal's marker from a point above its hub.
      // Hide it when looking away, even while standing next to the pad.
      readout.hidden = true
      if (!ready && !phase && runner.position.distanceTo(root.position) < 34) {
        camera.updateMatrixWorld()
        anchor.copy(root.position)
        anchor.y += 3.72
        anchor.project(camera)
        if (
          anchor.z > -1 &&
          anchor.z < 1 &&
          Math.abs(anchor.x) < 0.98 &&
          Math.abs(anchor.y) < 1.1
        ) {
          readout.style.left =
            T.MathUtils.clamp(((anchor.x + 1) * innerWidth) / 2, 90, innerWidth - 90) + 'px'
          readout.style.top =
            T.MathUtils.clamp(((1 - anchor.y) * innerHeight) / 2, 108, innerHeight - 26) + 'px'
          readout.hidden = false
        }
      }
      clock += dt
      const beat = ((charge * beatCount) % 1) * (waitSeconds / beatCount),
        [tall, wide, lift] = travelFX.shape(byEye ? '' : phase, time, phase ? 0 : charge, beat)
      runner.scale.set(wide, tall, wide)
      if (phase) body.position.y = lift / tall
      // Gone once it's a thread, and wherever another camera has taken over.
      const zap = T.MathUtils.clamp((1 - wide) / 0.96, 0, 1)
      if ((phase === 'menu' && !byEye) || zap >= 1 || this.cutaway) {
        runner.visible = false
        shadow.visible = false
      } else if (lift > 1) shadow.visible = false
      // Slow to build, so the runner stays clear until the end.
      glow.style.opacity = charge ** 2
      if (byEye && this.trip) glow.style.opacity = phase === 'out' ? 1 - smooth(time, 0.04, 0.2) : 0
      const flash = this.cinematic ? Math.max(0, 1 - Math.abs(time - reveal.ignite - 0.14) * 5) : 0
      if (flash) glow.style.opacity = flash * 0.81
      glow.style.setProperty('--flash', flash || travelFX.flash() * 0.5)
      // How much of the light gets through the haze from here.
      const seen = Math.exp(-((plainAir(scene) * root.position.distanceTo(camera.position)) ** 2))
      beam.material.uniforms.fade.value = this.cutaway
        ? 1
        : 0.26 +
          0.74 *
            smooth(
              Math.hypot(runner.position.x - root.position.x, runner.position.z - root.position.z),
              3,
              11,
            )
      if (worlds[current].climate === 'isles') beam.material.uniforms.fade.value *= seen
      beam.scale.x = beam.scale.z = travelFX.girth(phase, time)
      beam.material.uniforms.time.value = clock
      beam.material.uniforms.charge.value = charge
      light.draw(clock, charge, seen, flash)
      hoops.mesh.visible = ready
      if (ready) {
        for (let l = 0; l < HOOPS; l++) {
          const u = (l / HOOPS + clock * (0.16 + 0.05 * charge)) % 1,
            r = 3.98 - 2.7 * charge * u,
            y = 0.34 + u * 4.6 * beam.scale.y
          loop.forEach((p, i) => {
            const a = (i / (STEPS - 1)) * 2 * Math.PI
            p.set(r * Math.sin(a), y, r * Math.cos(a))
          })
          const alpha = Math.min(1, u * 12) * (1 - u) ** 1.5 * beam.material.uniforms.fade.value
          hoops.line(
            l,
            loop,
            0xff9a24,
            () => 0.09 + 0.05 * charge,
            () => alpha,
          )
        }
        hoops.send()
      }
      arcs.strike(dt, Math.max(charge, flash), 0xffb03a, arc, { jag: 0.7, width: 0.1, gap: 0.07 })
      sparks.begin()
      if (ready)
        sparks.put(kinds.pool, 0, 0.4, 0, 9.5, 0xff8a1e, (0.26 + 0.3 * charge) * seen, 0, 0, 1)
      travelFX.draw(dt, phase, time, sparks, seen, byEye)
      // A ring closes in on the runner with each beat.
      if (charge && !phase) {
        const t = (charge * beatCount) % 1
        sparks.put(
          kinds.wave,
          0,
          0.42,
          0,
          3.7 - 2.9 * t * t,
          0xffd98a,
          Math.sin(Math.PI * t),
          0.3,
          0,
          1,
        )
      }
      if (this.cinematic)
        waves.forEach(({ delay, length, reach, color }, i) => {
          const start = reveal.ignite + delay,
            t = smooth(time, start, start + length)
          if (t > 0 && t < 1) sparks.put(kinds.wave, 0, 0.42, 0, 0.4 + reach * t, color, 1, t, i, 1)
        })
      for (let i = 0; ready && i < 40; i++) {
        const a = i * 2.4 + clock * 0.52,
          t = (i * 0.627 + clock * 0.43) % 1
        // Sparks fly outwards as the beam ignites, then settle around it.
        const thrown = this.cinematic
          ? 4.5 * Math.sin(Math.PI * smooth(time, reveal.ignite, reveal.ignite + 2.2))
          : 0
        const r = 3.77 + thrown - 2.9 * charge + 0.21 * Math.sin(i)
        const x = r * Math.cos(a),
          y = 0.3 + t * 5 * beam.scale.y,
          z = r * Math.sin(a),
          k = 1 - t * t
        if (i % 3 === 0)
          sparks.put(
            kinds.glint,
            x,
            y,
            z,
            0.2 * k * (0.75 + 0.25 * Math.sin(clock * 6 + i)),
            0xffe08a,
          )
        else
          sparks.put(
            kinds.streak,
            x,
            y,
            z,
            0.05 * k,
            0xffc65a,
            1,
            0,
            0,
            0,
            (0.12 + 0.9 * charge) * k,
          )
      }
      sparks.end()
    },
  }
}
