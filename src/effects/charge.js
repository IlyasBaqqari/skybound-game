import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { types } from '../player/abilities.js'
import { createFlame, createLightning, createRibbons, createShell } from './energy.js'
import { kinds, particlePool } from './particles.js'

const { damp } = T.MathUtils
const UP = new T.Vector3(0, 1, 0)

// Electricity crackling round the runner while Flow Charge lasts. When the time runs out
// mid-jump it dims but stays lit until landing, because the light gravity does too.
export function flowAura(runner, light) {
  const root = new T.Group()
  root.visible = false
  runner.add(root)
  const bolts = createLightning(root, 9)
  const sparks = particlePool(root, 24, 3)
  const tint = 0x2dff8c
  let level = 0,
    clock = 0
  // Arcs wrap the body. One in three reaches out and earths itself nearby.
  function place(from, to, i) {
    const a = Math.random() * Math.PI * 2,
      b = a + (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 1.1)
    const y = 0.25 + Math.random() * 1.5
    from.set(Math.cos(a) * 0.5, y, Math.sin(a) * 0.42)
    if (i % 3) {
      to.set(Math.cos(b) * 0.52, y + (Math.random() - 0.4) * 0.9, Math.sin(b) * 0.46)
      return
    }
    const r = 0.9 + Math.random() * 0.6
    to.set(Math.cos(a) * r, Math.random() * 0.4, Math.sin(a) * r)
  }
  return (dt, { flowTime, floating }) => {
    const goal = flowTime > 0 ? 1 : floating ? 0.35 : 0
    level = damp(level, goal, flowTime > 0 ? 9 : floating ? 1.6 : 7, dt)
    root.visible = level > 0.02
    if (!root.visible) return
    clock += dt
    light(tint, 0.75 * level * (0.88 + 0.12 * Math.sin(clock * 31)), clock)
    bolts.strike(dt, level, tint, place, { jag: 0.26, width: 0.085, gap: 0.05, bulge: 0.66 })
    sparks.begin()
    sparks.put(kinds.pool, 0, 0.06, 0, 1.7, tint, 0.55 * level, 0, 0, 1)
    sparks.put(kinds.glow, 0, 1, 0, 1.75, tint, 0.3 * level)
    for (let i = 0; i < 20; i++) {
      // Each spark jumps to a new spot every cycle and is thrown outwards.
      const age = clock * 1.9 + i * 0.317,
        t = age % 1,
        seed = Math.floor(age) * 7.31 + i * 2.4,
        r = 0.45 + 0.75 * t
      const x = Math.cos(seed),
        z = Math.sin(seed),
        y = 0.3 + (Math.abs(Math.sin(seed * 3.7)) * 1.5 + 0.5 * t - 0.7 * t * t)
      const size = 0.035 * (1 - t) * level
      sparks.put(
        kinds.streak,
        x * r,
        y,
        z * r,
        size,
        tint,
        1,
        0,
        0,
        x * 0.09,
        0.05 - 0.14 * t,
        z * 0.09,
      )
    }
    sparks.end()
  }
}

// How long before a banked jump runs out its glow starts to pulse, in seconds.
const PULSE_TIME = 2

// The bright colour of each power's fire and the deep one at its edge.
const fires = {
  jump: [0x25a5ff, 0x0b2bff],
  dash: [0xb84dff, 0x5a08ff],
  surf: [0xffd23a, 0xff9200],
}
const RELEASE = 0.46
// A dash burns all the way along, and rings of light hang where it passed.
const DASH_BURN = 0.72
const RING_GAP = 6.5

const FORKS = 12,
  JOINTS = 12
// Lightning for a dash. It leaves a ring round the runner and pours forward into a cone,
// closing on the line they're aiming along.
function createCone(runner) {
  const root = new T.Group()
  root.position.y = 1
  root.visible = false
  runner.add(root)
  const ribbons = createRibbons(root, FORKS, JOINTS, 3),
    sparks = particlePool(root, 34, 3)
  const path = Array.from({ length: JOINTS }, () => new T.Vector3())
  const forks = Array.from({ length: FORKS }, (_, i) => ({ go: i / FORKS, turn: i * 2.4, jag: [] }))
  let clock = 0,
    shake = 0
  // A point `s` of the way down the cone.
  const inside = (s, turn, long, wide, out) => {
    const r = wide * (1 - s) ** 0.85 + 0.03
    return out.set(r * Math.cos(turn), r * Math.sin(turn), 0.25 - s * long)
  }
  return (dt, power, aim, tints) => {
    root.visible = power > 0.02
    if (!root.visible) return
    clock += dt
    root.rotation.x = aim
    const long = 1.8 + 3.6 * power,
      wide = 0.95 + 0.2 * power,
      strike = (shake -= dt) <= 0
    if (strike) shake = 0.035
    forks.forEach((fork, l) => {
      fork.go += dt * (1.5 + 1.9 * power)
      if (fork.go > 1) {
        fork.go %= 1
        fork.turn = Math.random() * Math.PI * 2
        fork.jag.length = 0
      }
      if (strike || !fork.jag.length)
        fork.jag = path.map(() => [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5])
      // Each bolt is a length of the cone that races along it, twisting as it narrows.
      const head = fork.go * 1.35,
        tail = head - 0.5
      path.forEach((p, i) => {
        const s = Math.max(0, Math.min(1, tail + ((head - tail) * i) / (JOINTS - 1)))
        inside(s, fork.turn + 1.5 * s, long, wide, p)
        const loose = 0.34 * (1 - 0.75 * s),
          [x, y, z] = fork.jag[i]
        p.x += x * loose
        p.y += y * loose
        p.z += z * loose
      })
      const seen = power * Math.sin(Math.PI * Math.min(1, fork.go)) ** 0.6
      ribbons.line(
        l,
        path,
        l % 3 ? tints[0] : 0xd9a8ff,
        (t) => (0.045 + 0.085 * power) * (0.35 + 0.65 * t),
        (t) => seen * (0.15 + 0.85 * t),
      )
    })
    ribbons.send()
    sparks.begin()
    for (let i = 0; i < 32; i++) {
      const s = (clock * (1.1 + 1.3 * power) + i * 0.618) % 1
      inside(s, i * 2.4 + 1.5 * s, long, wide * (0.8 + (i % 4) * 0.12), path[0])
      const { x, y, z } = path[0],
        size = (0.02 + 0.022 * power) * Math.sin(Math.PI * s)
      sparks.put(kinds.streak, x, y, z, size, tints[0], 1, 0, 0, -x * 0.12, -y * 0.12, -0.3)
    }
    const beat = 1 + 0.2 * Math.sin(clock * 30)
    sparks.put(kinds.glow, 0, 0, 0.25 - long, 0.65 * power * beat, tints[0], 0.9 * power)
    sparks.put(kinds.glint, 0, 0, 0.25 - long, 0.42 * power * beat, 0xf3dcff, power, 0, clock * 3)
    sparks.end()
  }
}

// Fire gathers round the runner as a power charges, then bursts when it's let go. Depth
// testing keeps it hidden behind nearby walls.
export function chargeEffect(runner, body, light, boom) {
  const root = new T.Group()
  root.visible = false
  runner.add(root)
  const flame = createFlame(root, 2),
    bolts = createLightning(root, 6, { points: 9 }),
    shell = createShell(root),
    sparks = particlePool(root, 44, 3)
  const cone = createCone(runner)
  const base = new T.Vector3(),
    axis = new T.Vector3(),
    waist = new T.Vector3(),
    left = new T.Vector3()
  const passed = [-1, -1, -1, -1]
  let clock = 0,
    remaining = 0,
    burst = 0,
    pop = 0,
    beat = 0,
    power = 0,
    now = 'jump'
  function tint(kind) {
    now = kind
    flame.dye(...fires[kind])
  }
  // Bolts leap from the ground up on to the runner.
  function place(from, to, i) {
    const a = i * 1.05 + Math.random() * 1.6,
      r = 0.75 + Math.random() * 0.45
    from.set(Math.cos(a) * r, 0.05, Math.sin(a) * r)
    to.set(Math.cos(a + 0.7) * 0.42, 0.5 + Math.random() * 1.3, Math.sin(a + 0.7) * 0.4)
  }
  return {
    reset() {
      remaining = power = 0
      cone(0, 0)
      boom.reset()
      root.visible = false
    },
    // Mark the moment a charge reaches its next stage.
    step(stage) {
      pop = stage === 2 ? 1 : 0.7
    },
    fire(kind, fraction) {
      tint(kind)
      burst = fraction
      remaining = kind === 'dash' ? DASH_BURN : RELEASE
      passed.fill(-1)
      left.copy(root.localToWorld(waist.set(0, 1, 0)))
      if (kind === 'surf') boom.fire(runner.getWorldPosition(waist), runner.rotation.y)
    },
    // A banked jump keeps its glow. It pulses faster and faster near the end.
    draw(dt, ability, banked = 0, dashing = null) {
      clock += dt
      boom.draw(dt)
      remaining = Math.max(0, remaining - dt)
      const firing = remaining > 0 && ability.charge === null
      // Once a dash is over its fire is left hanging and goes out at once.
      const flying = firing && now === 'dash',
        spent = flying && !dashing
      if (spent) remaining = Math.min(remaining, 0.16)
      root.visible = firing || ability.charge !== null || banked > 0
      if (!root.visible) {
        power = 0
        cone(dt, 0)
        light(0, 0)
        return
      }
      if (!firing) tint(ability.armed)
      const [bright, deep] = fires[now]
      const t = 1 - remaining / (flying ? DASH_BURN : RELEASE),
        fade = flying ? Math.min(1, remaining / 0.3) ** 1.5 : firing ? (1 - t) ** 1.5 : 1
      // A dash points somewhere, so all of its light turns with the body.
      const turned = now === 'dash'
      if (turned) {
        if (!spent) {
          root.quaternion.copy(body.quaternion)
          root.position.copy(body.position)
        }
      } else {
        root.quaternion.identity()
        root.position.set(0, 0, 0)
      }
      pop = Math.max(0, pop - dt * 3.4)
      const ending = banked > 0 && banked < PULSE_TIME
      beat = ending ? beat + dt * (3 - (1.6 * banked) / PULSE_TIME) : 0
      const glow = ending ? 0.5 + 0.45 * Math.cos(beat * Math.PI * 2 + 1.2) : 0.6
      const f = firing ? burst : banked ? glow : [0.18, 0.58, 1][ability.chargeStage]
      power = damp(power, f, 12, dt)
      light(
        bright,
        fade * (0.35 + 0.6 * power + 0.8 * pop) * (flying ? 0.16 : turned ? 0.55 : 1),
        clock,
      )

      if (!spent) {
        root.updateWorldMatrix(true, false)
        root.localToWorld(base.set(0, flying ? 2.05 : -0.04, 0))
        axis.copy(UP)
        // It streams back from the fist in flight, and wraps the body while it charges.
        if (turned) axis.transformDirection(root.matrixWorld)
        if (flying) axis.negate()
        root.localToWorld(waist.set(0, 1, 0))
      }
      // The runner stays clear of the fire: next to none of it is drawn in front of them.
      flame.burn(
        dt,
        flying
          ? {
              base,
              axis,
              length: 3.4 + 1.6 * power - 1.2 * t,
              radius: 0.74 + 0.3 * Math.max(0, 1 - t * 5),
              front: 0.03,
              heat: Math.min(1, 0.55 + 0.45 * power),
              fade,
              speed: 9,
            }
          : {
              base,
              axis,
              // Released, the fire is torn upwards and outwards as it goes.
              length: firing
                ? 2.4 + 2.6 * t
                : (turned ? 1.5 + 0.75 * power : 1.55 + 1.55 * power) + 0.6 * pop,
              radius: firing ? 0.95 + 1.1 * t : 0.72 + 0.32 * power + 0.35 * pop,
              front: firing ? 0.45 : turned ? 0.05 : 0.3 + 0.12 * power,
              heat: Math.min(1, 0.35 + 0.65 * power + 0.3 * pop),
              fade,
              speed: firing ? 7 : 2 + 2.6 * power,
            },
      )
      // A jump's lightning climbs off the ground. A dash's runs forward along the aim.
      cone(dt, turned && !firing ? power : 0, body.userData.aim ?? 0, fires.dash)
      const ground = turned && !firing ? 0 : fade * Math.max(0, power * 1.4 - 0.45)
      bolts.strike(dt, ground, bright, place, {
        jag: 0.3,
        width: 0.045 + 0.03 * power,
        gap: 0.16 - 0.1 * power,
      })
      const size = firing ? 0.9 + (2.6 + burst) * (1 - (1 - t) ** 2.2) : 0.95 + 1.5 * (1 - pop)
      shell.mesh.position.y = 1
      if (flying) {
        // A bow wave pushed ahead of them.
        const wide = 0.86 + 0.9 * Math.max(0, 1 - t * 4)
        shell.mesh.scale.set(wide, 1.75, wide)
      } else shell.mesh.scale.setScalar(size)
      // A run leaves its shock wave behind, where it started.
      const stays = firing && now === 'surf'
      shell.show(
        bright,
        stays ? 0 : flying ? 0.26 * fade : firing ? 0.7 * fade * fade : 0.6 * pop,
        clock,
      )

      sparks.begin()
      sparks.put(
        kinds.pool,
        0,
        0.06,
        0,
        1.6 + 1.3 * power + 2 * pop,
        bright,
        flying ? 0 : fade * (0.4 + 0.45 * power),
        0,
        0,
        1,
      )
      // Kept down round the feet in flight, so it never tints the runner.
      if (flying) sparks.put(kinds.glow, 0, -0.5, 0, 1.3, deep, 0.3 * fade)
      else sparks.put(kinds.glow, 0, 1.05, 0, 1.6 + 0.9 * power, deep, fade * (0.22 + 0.3 * power))
      if (flying) {
        // Each ring opens where the runner broke through it.
        const gone = left.distanceTo(waist)
        passed.forEach((age, i) => {
          if (age < 0 && (gone < i * RING_GAP || spent)) return
          passed[i] = Math.max(0, age) + dt
          const open = Math.min(1, passed[i] / 0.42)
          if (open < 1)
            sparks.put(
              kinds.wave,
              0,
              1 + i * RING_GAP - gone,
              0,
              0.5 + (i ? 1.7 : 3) * (1 - (1 - open) ** 2.4),
              bright,
              (i ? 0.8 : 0.55) * (1 - open),
              open,
              i,
              1,
            )
        })
      } else if (!stays && (firing || pop > 0))
        sparks.put(
          kinds.wave,
          0,
          0.1,
          0,
          firing ? 0.6 + 4.6 * (1 - (1 - t) ** 2) : 0.6 + 2.8 * (1 - pop),
          bright,
          firing ? 1 : 0.9 * pop,
          firing ? t : 1 - pop,
          2,
          1,
        )
      if (turned && !firing) {
        // The dash gathers between their hands, behind the hip.
        const beat_ = 1 + 0.16 * Math.sin(clock * 34) + 0.9 * pop,
          held = (0.1 + 0.3 * power) * beat_
        sparks.put(kinds.glow, 0.42, 0.86, 0.36, held * 1.7, bright, 0.5 + 0.5 * power)
        sparks.put(kinds.glint, 0.42, 0.86, 0.36, held, 0xf3dcff, 1, 0, clock * 2.2)
      }
      const n = firing ? 40 : turned ? 0 : 8 + 28 * power
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + clock * 0.4 * (i % 2 ? 1 : -1)
        const x = Math.cos(a),
          z = Math.sin(a)
        if (flying) {
          // Torn back along the body.
          const run = (clock * (2.6 + (i % 4) * 0.4) + i * 0.618) % 1,
            out = 0.5 + (i % 6) * 0.13 + 0.25 * run
          sparks.put(
            kinds.streak,
            x * out,
            2.3 - 5.2 * run,
            z * out,
            0.034 * fade * Math.sin(run * Math.PI),
            i % 3 ? bright : types[now].color,
            1,
            0,
            0,
            0,
            0.42,
            0,
          )
          continue
        }
        if (firing) {
          // Flung out and up in every direction.
          const out = 0.5 + (2.2 + (i % 5) * 0.45) * (1 - (1 - t) ** 2),
            y = 0.3 + ((i * 0.618) % 1) * (1.4 + 3 * t)
          const long = 0.3 * (1 - t)
          sparks.put(
            kinds.streak,
            x * out,
            y,
            z * out,
            0.05 * fade,
            bright,
            1,
            0,
            0,
            x * long,
            long,
            z * long,
          )
          continue
        }
        // Drawn in towards the runner along the ground and then up.
        const rise = (clock * (0.8 + 0.9 * power) + i * 0.237) % 1,
          pull = 1.5 * (1 - rise) ** 1.6 + 0.35
        const swell = Math.sin(rise * Math.PI),
          long = 0.09 + 0.17 * power
        sparks.put(
          kinds.streak,
          x * pull,
          0.1 + 2.3 * rise ** 1.7,
          z * pull,
          (0.026 + 0.02 * power) * swell,
          i % 3 ? bright : types[now].color,
          1,
          0,
          0,
          -x * long * (1 - rise),
          long * (0.3 + rise),
          -z * long * (1 - rise),
        )
      }
      sparks.end()
    },
  }
}

// Skinned copies of the runner made of light. `lit` colours them from how edge-on each
// point is, and `far` fades the copy.
export const lightSuit = (lit, uniforms) =>
  new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 n,v;
varying float high;
void main(){
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 vec4 p=modelViewMatrix*vec4(transformed,1.);
 n=normalMatrix*objectNormal;
 v=-p.xyz;
 high=position.y;
 gl_Position=projectionMatrix*p;
}`,
    fragmentShader: `varying vec3 n,v;
varying float high;
${lit}`,
  })

// Clone before flight gear and charge effects are attached. Keep geometry shared
// with the runner, but give the projection its own pose and one glowing material.
export function dashGhost(body) {
  const ghost = clone(body)
  ghost.visible = false
  const uniforms = {
    tint: { value: new T.Color() },
    glow: { value: 0.5 },
    time: { value: 0 },
  }
  const material = lightSuit(
    `uniform vec3 tint;
uniform float glow,time;
void main(){
 float rim=pow(1.-abs(dot(normalize(n),normalize(v))),1.8);
 float scan=.72+.28*smoothstep(-.3,.6,sin(high*70.-time*7.));
 float sweep=exp(-pow((fract(high*.5-time*.55)-.5)*9.,2.));
 vec3 c=tint*(.16+1.5*rim+.55*sweep)+vec3(1.)*pow(rim,3.)*.7;
 gl_FragColor=vec4(c*scan*glow,1.);
 #include <colorspace_fragment>
}`,
    uniforms,
  )
  // Fill in depth first, so only the nearest surface glows.
  const solid = new T.MeshBasicMaterial({ colorWrite: false })
  const extra = []
  ghost.traverse((part) => {
    if (!part.isSkinnedMesh) return
    part.material = material
    part.renderOrder = 4
    const under = new T.SkinnedMesh(part.geometry, solid)
    under.renderOrder = 3
    under.frustumCulled = false
    under.bind(part.skeleton, new T.Matrix4())
    extra.push([part.parent, under])
  })
  for (const [parent, under] of extra) parent.add(under)
  // A lunge: one knee driven forward, the other leg trailing, arms swept back.
  const count = { leg: 0, arm: 0 }
  ghost.traverse((joint) => {
    if (!(joint.name in count)) return
    const k = count[joint.name]++ ? 1 : -1
    if (joint.name === 'leg') {
      joint.rotation.set(k > 0 ? 0.95 : -0.62, 0, 0)
      joint.getObjectByName('shin').rotation.x = k > 0 ? -1.15 : -0.35
    } else {
      joint.rotation.set(k > 0 ? -0.85 : 0.75, 0, k * 0.22)
      joint.getObjectByName('fore').rotation.x = 0.8
    }
  })
  // Grey while a release would only cancel, purple at stage I, vivid at stage II.
  const grey = new T.Color(0x8c94a8),
    purple = new T.Color(0x9b45ff)
  // It fades out next to the runner, so the two never blend into each other.
  ghost.userData.showStage = (stage, away = 9) => {
    uniforms.tint.value.copy(grey).lerp(purple, [0, 0.8, 1][stage])
    uniforms.glow.value = [0.4, 0.8, 1.15][stage] * T.MathUtils.smoothstep(away, 1.4, 4.5)
    uniforms.time.value = (performance.now() / 1000) % 1000
  }
  ghost.userData.showStage(1)
  return ghost
}
