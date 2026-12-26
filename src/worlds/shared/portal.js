import * as T from 'three'
import { createGeometry } from '../../core/geometry.js'
import { rounded } from '../../core/shapes.js'
import { cushion } from './tokens.js'
import { kinds, particlePool } from '../../effects/particles.js'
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
      : new T.MeshStandardMaterial({ color, roughness: 0.55 })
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
  add(new T.CylinderGeometry(4.98, 4.98, 0.48, 48), metal, 0.01)
  // A ring of fitted kerb stones, no two quite alike, laid around the dial.
  const kit = createGeometry(),
    kerb = kit.group(root)
  const stones = 22
  for (let i = 0; i < stones; i++) {
    const span = (2 * Math.PI) / stones,
      a = i * span + 0.012,
      b = (i + 1) * span - 0.012,
      reach = 5.66 + 0.16 * kit.rand()
    const shape = new T.Shape()
    shape.absarc(0, 0, reach, a, b, false)
    shape.absarc(0, 0, 4.93, b, a, true)
    shape.closePath()
    const stone = new T.ExtrudeGeometry(shape, {
      depth: 0.5,
      curveSegments: 4,
      bevelSegments: 2,
      bevelSize: 0.05,
      bevelOffset: -0.05,
      bevelThickness: 0.05,
    }).rotateX(-Math.PI / 2)
    const tone = [0xcbbfa9, 0xbcb09c, 0xd6c9b0][Math.floor(kit.rand() * 3)]
    kit.of('stone', kit.mesh(kerb, stone, tone, 0, -0.3 + 0.012 * kit.rand(), 0))
  }
  kit.batch(kerb)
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
  // A raised compass rose at the centre, inside two inlaid rings.
  const rose = (r, waist, turn) =>
    rounded(
      Array.from({ length: 8 }, (_, i) => {
        const a = turn + (i * Math.PI) / 4,
          reach = i % 2 ? waist : r
        return [reach * Math.sin(a), reach * Math.cos(a)]
      }),
      0.05,
    )
  for (const [r, waist, turn, color, y] of [
    [1.75, 0.5, Math.PI / 4, 0xe08a2c, 0.27],
    [2.3, 0.46, 0, 0xfff1cf, 0.3],
  ])
    add(cushion(rose(r, waist, turn), 0.12, 0.05).rotateX(-Math.PI / 2), color, y)
  for (const r of [2.55, 2.78]) circle(r, r + 0.07, 0.3, 0x9a5b1e)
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
 // Ribbons of light wind up the shaft and thin out towards the top.
 float a=sin(v.x*25.13+v.y*5.-time*1.2),b=sin(v.x*43.98-v.y*7.-time*1.9);
 float ribbon=smoothstep(.15,.45,a)*.5+smoothstep(.5,.75,b)*.4;
 float wave=pow(max(0.,cos(v.y*10.-time*3.)),10.);
 float rim=1.-smoothstep(.02,.06,v.y);
 float up=pow(1.-v.y,1.4);
 float alpha=fade*(up*(.3+.5*ribbon+.2*wave)+.5*rim+.25*charge*(1.-v.y));
 vec3 c=mix(vec3(1.,.5,.06),vec3(1.,.86,.42),clamp(ribbon+rim,0.,1.));
 gl_FragColor=vec4(c,min(.9,alpha));
 #include <colorspace_fragment>
 }`,
    }),
  )
  beam.position.y = 2.78
  root.add(beam)
  const sparks = particlePool(root, 60, 3)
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
    for (const m of marks) m.material.color.set(ready ? 0xffffff : 0xffac38)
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
      block = index > 0
      root.visible = enabled
      current = index
      root.position.set(...portals[current])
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
        const lap = current ? outer : progress
        const wound = smooth(time, reveal.charge, reveal.ignite)
        lap.geometry.setDrawRange(0, 6 * Math.floor(200 * wound))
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
      if (current === 2)
        beam.material.uniforms.fade.value *= Math.exp(
          -((scene.fog.density * root.position.distanceTo(camera.position)) ** 2),
        )
      beam.material.uniforms.time.value = clock
      beam.material.uniforms.charge.value = charge
      sparks.begin()
      if (this.cinematic)
        waves.forEach(({ delay, length, reach, color }, i) => {
          const start = reveal.ignite + delay,
            t = smooth(time, start, start + length)
          if (t > 0 && t < 1) sparks.put(kinds.ring, 0, 0.42, 0, 0.4 + reach * t, color, 1, t, i, 1)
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
const maxScale = (t) => Math.max(0.001, 1 - t)
