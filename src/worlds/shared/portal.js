import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { kinds, particlePool } from '../../effects/particles.js'
import { createLightning, createRibbons } from '../../effects/energy.js'
import { portalLight } from './portal-light.js'
import { portalTravel, travelTime } from './portal-travel.js'
import { beatCount, portalPrompt } from '../../ui/portal-prompt.js'
import '../../../styles/portal.css'

const $ = (id) => document.getElementById(id)
export const threshold = 200
export const portals = [
  [-21, 14, -2],
  [-258, 52, 256],
  [392, 15, 399],
]
export const worlds = [
  { name: 'Highland Park', token: 'ring', total: 300, goal: threshold },
  { name: 'Saffron Rift', token: 'coin', total: 300, goal: threshold },
  { name: 'Solara Isles', token: 'slice', total: 500, goal: 350 },
]
export const accessible = (i, counts) =>
  i === 0 || (accessible(i - 1, counts) && counts[i - 1] >= worlds[i - 1].goal)
// Worlds stay unnamed until their portal opens.
export const worldName = (i, counts) =>
  accessible(i, counts) ? worlds[i].name : 'Undiscovered world'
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
  // A machined base: a flat deck, a bevelled shoulder and a lit groove round the side.
  const turned = (points) =>
    new T.LatheGeometry(
      // Each corner is doubled, which keeps the edges crisp.
      points.flatMap(([x, y], i) => {
        const p = new T.Vector2(x, y)
        return i && i < points.length - 1 ? [p, p.clone()] : [p]
      }),
      96,
    )
  add(
    turned([
      [5.82, -0.6],
      [5.82, -0.04],
      [5.72, 0.02],
      [5.72, 0.09],
      [5.78, 0.13],
      [5.52, 0.25],
      [0, 0.25],
    ]),
    metal,
    0,
  )
  const groove = add(new T.CylinderGeometry(5.735, 5.735, 0.06, 96, 1, true), gold, 0.055, true)
  // Matching pieces set round the middle, `far` out at each angle, drawn as one.
  const around = (geometry, far, angles) =>
    mergeGeometries(
      angles.map((a) =>
        geometry
          .clone()
          .rotateY(a)
          .translate(far * Math.sin(a), 0, far * Math.cos(a)),
      ),
    )
  const angles = (count, shift = 0) =>
    Array.from({ length: count }, (_, i) => ((i + shift) * 2 * Math.PI) / count)
  // Eight clamps grip the rim, each with its own lamp.
  const clamp = turned([
    [0.3, 0],
    [0.3, 0.09],
    [0.22, 0.15],
    [0, 0.15],
  ]).scale(1.25, 1, 0.8)
  add(around(clamp, 5.58, angles(8, 0.5)), 0x55668a, 0.17)
  const lamps = add(
    around(new T.BoxGeometry(0.3, 0.05, 0.09), 5.58, angles(8, 0.5)),
    gold,
    0.325,
    true,
  )
  const hub = add(new T.CylinderGeometry(3.91, 3.91, 0.11, 64), 0x8496af, 0.235)
  circle(3.94, 4.06, 0.28, 0xdce4f4)
  circle(4.2, 4.86, 0.28, 0x0c172b)
  const progress = circle(4.21, 4.85, 0.3, gold, true)
  const channel = circle(4.97, 5.37, 0.272, 0x166373)
  const outer = circle(5, 5.34, 0.3, aqua, true)
  const long = angles(8),
    short = angles(40).filter((_, i) => i % 5)
  add(around(new T.BoxGeometry(0.062, 0.046, 0.57), 4.52, short), metal, 0.31)
  add(around(new T.BoxGeometry(0.16, 0.046, 0.88), 4.52, long), metal, 0.31)
  // These light up one at a time, so each stays separate.
  const marks = long.map((a) => {
    const mark = add(new T.BoxGeometry(0.38, 0.065, 0.38), gold, 0.32, true)
    mark.position.x = 3.36 * Math.sin(a)
    mark.position.z = 3.36 * Math.cos(a)
    mark.rotation.y = a + Math.PI / 4
    return mark
  })
  for (let i = 0; i < 3; i++) circle(1.24 + i * 0.53, 1.32 + i * 0.53, 0.315, metal)
  const light = portalLight(root)
  const beam = new T.Mesh(
    new T.CylinderGeometry(3.98, 3.98, 5, 64, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { time: { value: 0 }, charge: { value: 0 }, fade: { value: 1 } },
      vertexShader:
        'varying vec2 v;varying vec3 n,eye;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;eye=-p.xyz;gl_Position=projectionMatrix*p;}',
      fragmentShader: `varying vec2 v;varying vec3 n,eye;uniform float time,charge,fade;
void main(){
 // A tube of light: thin face on, dense where the wall turns away.
 float rim=1.-abs(dot(normalize(n),normalize(eye)));
 float up=1.-v.y;
 float cell=v.x*48.,id=floor(cell),x=fract(cell)-.5;
 float seed=fract(sin(id*91.7)*4373.5);
 float line=exp(-x*x*70.);
 // Packets of light race up fine wires in the wall.
 float run=fract(v.y*(.7+.5*seed)-time*(.35+.5*seed)-seed*7.);
 float packet=line*pow(run,9.)*1.6;
 float wire=line*(.16+.2*seed);
 float wave=pow(max(0.,cos(v.y*10.-time*3.)),16.);
 float foot=exp(-v.y*13.);
 float a=up*up*(.16+.5*pow(rim,1.6)+wire+.2*wave)+up*packet+.62*foot+.3*charge*up;
 a*=smoothstep(0.,.25,up)*fade;
 if(a<.004)discard;
 float hot=clamp(packet*.9+foot*.8+.35*wave*up,0.,1.);
 a=min(a,1.);
 gl_FragColor=vec4(mix(vec3(1.,.42,.035),vec3(1.,.9,.6),hot),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.42);
}`,
    }),
  )
  beam.position.y = 2.78
  root.add(beam)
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
    ready = false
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
  const cards = worlds.map((_, i) => {
    const card = document.createElement('button')
    card.dataset.world = i
    card.innerHTML = '<span></span><small></small>'
    card.onclick = () => exit(i)
    $('worldCards').append(card)
    return card
  })
  function select(counts) {
    const here = worlds[current]
    $('stay').textContent = 'Exit in ' + here.name
    $('portalStatus').textContent = here.name + '  ·  ' + counts[current] + ' ' + here.token + 's'
    cards.forEach((card, i) => {
      const open = accessible(i, counts),
        place = worlds[i]
      card.disabled = !open
      card.classList.toggle('undiscovered', !open)
      card.querySelector('span').textContent = worldName(i, counts)
      card.setAttribute('aria-current', String(current === i))
      card.id = i === 2 ? 'islandCard' : i === (current === 1 ? 0 : 1) ? 'travel' : 'homeCard'
      card.querySelector('small').textContent = open
        ? (current === i ? 'Here · ' : '') +
          counts[i] +
          ' / ' +
          place.total +
          ' ' +
          place.token +
          's'
        : accessible(i - 1, counts)
          ? 'Requires ' +
            worlds[i - 1].goal +
            ' ' +
            worlds[i - 1].token +
            's in ' +
            worlds[i - 1].name
          : 'Open the previous portal first'
    })
    menu.showModal()
  }
  function update(counts) {
    ready = counts[0] >= threshold && (phase !== 'reveal' || time >= reveal.ignite)
    if (ready) readout.hidden = true
    else {
      $('gateRings').textContent = counts[0] + ' / ' + threshold + ' rings'
      $('needed').textContent = threshold - counts[0] + ' more to open'
      readout.style.setProperty('--filled', (100 * counts[0]) / threshold + '%')
    }
    progress.geometry.setDrawRange(0, 6 * Math.min(threshold, counts[0]))
    outer.visible = channel.visible = current > 0
    outer.material.color.set(current === 2 ? 0xff4791 : aqua)
    outer.geometry.setDrawRange(
      0,
      6 * Math.floor(200 * Math.min(1, counts[current] / worlds[current].goal)),
    )
    hub.material.color.set(ready ? 0xffdc75 : 0x8496af)
    hub.material.emissive.set(ready ? 0xff7516 : 0x000000)
    beam.visible = ready
    for (const m of [...marks, lamps]) m.material.color.set(ready ? 0xffffff : 0xffac38)
    groove.material.color.set(ready ? 0xffc04d : 0x8a5a1c)
    light.set({
      ready,
      inner: Math.min(1, counts[0] / threshold),
      outer: current ? Math.min(1, counts[current] / worlds[current].goal) : 0,
      tint: outer.material.color,
    })
  }
  return {
    root,
    update,
    reveal() {
      const { goal, token } = worlds[current]
      title.querySelector('span').textContent = 'New world discovered'
      title.querySelector('b').textContent = worlds[current + 1].name
      title.querySelector('em').textContent = goal + ' ' + token + 's · Portal now open'
      phase = 'reveal'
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
      block = index > 0
      root.visible = enabled
      current = index
      root.position.set(...portals[current])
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
      if (phase === 'out' || phase === 'in') poses.travel(phase, time)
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
        const lap = current ? outer : progress
        const wound = smooth(time, reveal.charge, reveal.ignite)
        lap.geometry.setDrawRange(0, 6 * Math.floor(200 * wound))
        light.wind(current > 0, wound)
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
      if (phase === 'out') {
        if ((time += dt) >= travelTime.out) {
          phase = 'menu'
          prompt.hide()
          select(counts)
        }
      } else if (phase === 'in') {
        time += dt
        charge = Math.max(0, 1 - time / 0.5)
        if (time >= travelTime.in) phase = ''
      } else if (!phase) {
        const inside = eligible && near && d < 4 && ready && !block
        charge = inside ? Math.min(1, charge + dt / waitSeconds) : 0
        if (charge >= 1 - 1e-8) {
          phase = 'out'
          time = 0
          prompt.launch()
        } else if (inside) prompt.show(charge)
        else prompt.hide()
      }
    },
    draw(dt, { runner, body, shadow }, camera) {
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
        [tall, wide, lift] = travelFX.shape(phase, time, phase ? 0 : charge, beat)
      runner.scale.set(wide, tall, wide)
      if (phase) body.position.y = lift / tall
      // Gone once it's a thread, and wherever another camera has taken over.
      const zap = T.MathUtils.clamp((1 - wide) / 0.96, 0, 1)
      if (phase === 'menu' || zap >= 1 || this.cutaway) {
        runner.visible = false
        shadow.visible = false
      } else if (lift > 1) shadow.visible = false
      // Slow to build, so the runner stays clear until the end.
      glow.style.opacity = charge ** 2
      const flash = this.cinematic ? Math.max(0, 1 - Math.abs(time - reveal.ignite - 0.14) * 5) : 0
      if (flash) glow.style.opacity = flash * 0.81
      glow.style.setProperty('--flash', flash || travelFX.flash() * 0.5)
      beam.material.uniforms.fade.value = this.cutaway
        ? 1
        : 0.26 +
          0.74 *
            smooth(
              Math.hypot(runner.position.x - root.position.x, runner.position.z - root.position.z),
              3,
              11,
            )
      if (current === 2)
        beam.material.uniforms.fade.value *= Math.exp(
          -((scene.fog.density * root.position.distanceTo(camera.position)) ** 2),
        )
      beam.scale.x = beam.scale.z = travelFX.girth(phase, time)
      beam.material.uniforms.time.value = clock
      beam.material.uniforms.charge.value = charge
      const seen = Math.exp(-((scene.fog.density * root.position.distanceTo(camera.position)) ** 2))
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
      travelFX.draw(dt, phase, time, sparks, seen)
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
