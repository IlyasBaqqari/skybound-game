import * as T from 'three'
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
const wipeLead = 0.47,
  wipeLength = 0.95
const revealEnds = reveal.back - wipeLead + wipeLength
export function makePortal(scene, travel) {
  const root = new T.Group()
  scene.add(root)
  const metal = 0x283552,
    gold = 0xffad32,
    aqua = 0x44ffed
  function add(geometry, color, y, lit = false) {
    const mat = lit
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.32 })
    const obj = new T.Mesh(geometry, mat)
    obj.position.y = y
    root.add(obj)
    return obj
  }
  function circle(inner, outer, y, color, glow = false) {
    const obj = add(
      new T.RingGeometry(inner, outer, 200, 1, Math.PI / 2, -2 * Math.PI),
      color,
      y,
      glow,
    )
    obj.rotation.x = -Math.PI / 2
    obj.material.side = T.DoubleSide
    return obj
  }
  add(new T.CylinderGeometry(5.45, 5.75, 0.48, 64), metal, 0.01)
  const hub = add(new T.CylinderGeometry(3.91, 3.91, 0.11, 64), 0x8496af, 0.235)
  circle(3.94, 4.06, 0.28, 0xdce4f4)
  circle(4.2, 4.86, 0.28, 0x0c172b)
  const progress = circle(4.21, 4.85, 0.3, gold, true)
  const channel = circle(4.97, 5.37, 0.272, 0x166373)
  const outer = circle(5, 5.34, 0.3, aqua, true)
  const marks = []
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20
    const tick = add(
      new T.BoxGeometry(i % 5 ? 0.062 : 0.16, 0.046, i % 5 ? 0.57 : 0.88),
      metal,
      0.31,
    )
    tick.position.x = 4.52 * Math.sin(a)
    tick.position.z = 4.52 * Math.cos(a)
    tick.rotation.y = a
    if (i % 5 === 0) {
      const mark = add(new T.BoxGeometry(0.38, 0.065, 0.38), gold, 0.32, true)
      mark.position.x = 3.36 * Math.sin(a)
      mark.position.z = 3.36 * Math.cos(a)
      mark.rotation.y = a + Math.PI / 4
      marks.push(mark)
    }
  }
  for (let i = 0; i < 3; i++) circle(1.24 + i * 0.53, 1.32 + i * 0.53, 0.3, metal)
  const beam = new T.Mesh(
    new T.CylinderGeometry(3.98, 3.98, 5, 64, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      uniforms: { time: { value: 0 }, charge: { value: 0 }, fade: { value: 1 } },
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v;uniform float time,charge,fade;
 void main(){
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 float streak=pow(max(0.,cos(150.796*v.x)),14.);
 float wave=pow(max(0.,cos(v.y*10.-time*3.)),16.);
 float a=(1.-v.y)*(.55+.26*wave+.23*streak)+.23*charge;
 float rim=1.-smoothstep(0.,.045,abs(v.y-.018));
 if(noise>fade*(a*1.28+rim))discard;
 gl_FragColor=vec4(1.,.45+.32*wave,.045,.62+.23*streak+.15*charge);
 #include <colorspace_fragment>
 }`,
    }),
  )
  beam.position.y = 2.78
  root.add(beam)
  const sparks = Array.from({ length: 36 }, () =>
    add(new T.OctahedronGeometry(0.08), 0xffeb9b, 0, true),
  )
  const flare = circle(0.93, 1, 0.41, 0xffeba7, true)
  flare.material.transparent = true
  flare.material.depthWrite = false
  flare.visible = false
  const echoes = [0.22, 0.5].map((delay) => {
    const ring = circle(0.95, 1, 0.42, aqua, true)
    ring.material.transparent = true
    ring.material.depthWrite = false
    ring.visible = false
    return { ring, delay }
  })
  const smooth = T.MathUtils.smoothstep
  const title = $('portalTitle'),
    readout = $('portalCount')
  const anchor = new T.Vector3()
  const waitSeconds = 2.5
  const menu = $('worlds'),
    hint = $('portalHint'),
    glow = $('zap')
  let current = 0,
    block = false,
    phase = '',
    time = 0,
    charge = 0,
    clock = 0,
    ready = false
  function reset() {
    phase = ''
    time = charge = 0
    block = false
    title.hidden = true
    flare.visible = false
    for (const { ring } of echoes) ring.visible = false
    document.body.classList.remove('reveal')
    beam.scale.y = 1
    beam.position.y = 2.78
    glow.style.opacity = 0
    hint.hidden = readout.hidden = true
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
    for (const m of marks) m.material.color.set(ready ? 0xffffff : 0xffac38)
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
      time = 0
      charge = 0
      hint.hidden = true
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
    get zoom() {
      return charge * 21
    },
    get active() {
      return ready
    },

    tick(dt, pos, eligible, counts) {
      if (!root.visible) return
      if (phase === 'reveal') {
        time += dt
        if (!ready && time >= reveal.ignite) update(counts)
        const rise = smooth(time, reveal.ignite, reveal.ignite + 0.8)
        beam.scale.y = Math.max(0.001, rise)
        beam.position.y = 0.28 + 2.5 * rise
        // The goal ring sweeps shut first, then the beam and three shockwaves fire.
        const lap = current === order[0] ? progress : outer
        const wound = smooth(time, reveal.charge, reveal.ignite)
        lap.geometry.setDrawRange(0, 6 * Math.floor(200 * wound))
        marks.forEach((m, i) => m.scale.setScalar(time > reveal.ignite || i / 8 < wound ? 1.7 : 1))
        for (const { ring, delay } of echoes) {
          const spread = smooth(time, reveal.ignite + delay, reveal.ignite + delay + 1.3)
          ring.visible = spread > 0 && spread < 1
          ring.scale.setScalar(0.4 + 13 * spread)
          ring.material.opacity = 0.8 * (1 - spread)
        }
        const pulse = smooth(time, reveal.ignite, reveal.ignite + 0.9)
        flare.visible = pulse > 0 && pulse < 1
        flare.scale.setScalar(0.33 + 7 * pulse)
        flare.material.opacity = 1 - pulse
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
      if (phase === 'out') {
        if ((time += dt) >= 0.28) {
          phase = 'menu'
          select(counts)
        }
      } else if (phase === 'in') {
        charge = Math.max(0, 1 - (time += dt) / 0.68)
        if (!charge) phase = ''
      } else if (!phase) {
        const inside = eligible && near && d < 4 && ready && !block
        charge = inside ? Math.min(1, charge + dt / waitSeconds) : 0
        hint.hidden = !inside
        if (inside) hint.textContent = 'Travel in ' + ((1 - charge) * waitSeconds).toFixed(1) + ' s'
        if (charge >= 1 - 1e-8) {
          phase = 'out'
          time = 0
          hint.hidden = true
        }
      }
    },
    draw(dt, runner, shadow, camera) {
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
      const zap =
        phase === 'out'
          ? Math.min(1, time / 0.19)
          : phase === 'menu'
            ? 1
            : phase === 'in'
              ? Math.max(0, 1 - time / 0.29)
              : 0
      runner.scale.set(maxScale(zap), 1 + zap * 1.8, maxScale(zap))
      if (zap >= 1 || this.cutaway) {
        runner.visible = false
        shadow.visible = false
      }
      glow.style.opacity = charge
      const flash = this.cinematic ? Math.max(0, 1 - Math.abs(time - reveal.ignite - 0.14) * 5) : 0
      if (flash) glow.style.opacity = flash * 0.81
      glow.style.setProperty('--flash', flash || Math.sin(zap * Math.PI) * 0.92)
      beam.material.uniforms.fade.value = this.cutaway
        ? 1
        : 0.26 +
          0.74 *
            smooth(
              Math.hypot(runner.position.x - root.position.x, runner.position.z - root.position.z),
              3,
              11,
            )
      if (worlds[current].climate === 'isles')
        beam.material.uniforms.fade.value *= Math.exp(
          -((scene.fog.density * root.position.distanceTo(camera.position)) ** 2),
        )
      beam.material.uniforms.time.value = clock
      beam.material.uniforms.charge.value = charge
      sparks.forEach((s, i) => {
        s.visible = ready
        const a = i * 2.4 + clock * 0.52,
          t = (i * 0.627 + clock * 0.43) % 1
        // Sparks fly outwards as the beam ignites, then settle around it.
        const thrown = this.cinematic
          ? 4.5 * Math.sin(Math.PI * smooth(time, reveal.ignite, reveal.ignite + 2.2))
          : 0
        const r = 3.77 + thrown - 2.9 * charge + 0.21 * Math.sin(i)
        s.position.set(r * Math.cos(a), 0.3 + t * 5 * beam.scale.y, r * Math.sin(a))
        s.scale.set(0.76, 1.5 + 12 * charge, 0.76).multiplyScalar(1 - t * t)
      })
    },
  }
}
const maxScale = (t) => Math.max(0.001, 1 - t)
