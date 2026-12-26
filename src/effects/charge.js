import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { types } from '../player/abilities.js'
import { kinds, particlePool } from './particles.js'

function glowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.32, 0.86],
    [0.55, 0.48],
    [0.8, 0.12],
    [1, 0],
  ])
    gradient.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}

// A soft green glow while Flow Charge lasts. When the time runs out mid-jump it
// fades but stays lit until landing, because the light gravity does too.
export function flowAura(runner) {
  const root = new T.Group()
  root.position.y = 1.05
  root.visible = false
  runner.add(root)
  const glow = new T.Sprite(
    new T.SpriteMaterial({ map: glowTexture(), color: 0x3dff9e, transparent: true }),
  )
  glow.material.depthWrite = false
  root.add(glow)
  const motes = particlePool(root, 14, 3)
  let level = 0,
    clock = 0
  return (dt, { flowTime, floating }) => {
    const goal = flowTime > 0 ? 1 : floating ? 0.3 : 0
    level = T.MathUtils.damp(level, goal, flowTime > 0 ? 9 : floating ? 1.6 : 7, dt)
    root.visible = level > 0.02
    if (!root.visible) return
    clock += dt
    const pulse = 1 + 0.06 * Math.sin(clock * 5)
    glow.scale.set(2.5 * pulse, 3.3 * pulse, 1)
    glow.material.opacity = 0.5 * level
    motes.begin()
    for (let i = 0; i < 14; i++) {
      const turn = i * 2.4 + clock * 1.3,
        rise = (clock * 0.55 + i * 0.237) % 1,
        swell = Math.sin(rise * Math.PI) * level
      const x = 0.72 * Math.cos(turn),
        y = rise * 2.3 - 1.05,
        z = 0.72 * Math.sin(turn)
      // Leaves of light spiral up between twinkling glints.
      if (i % 3) motes.put(kinds.glint, x, y, z, 0.12 * swell, 0x8dffc4, 1, 0, 0.3 * Math.sin(turn))
      else motes.put(kinds.leaf, x, y, z, 0.13 * swell, 0x54f0a0, 1, clock * 4 + i, turn)
    }
    motes.end()
  }
}

// How long before a banked jump runs out its glow starts to pulse, in seconds.
const PULSE_TIME = 2

// The halo sits behind the runner's opaque meshes. Depth testing also keeps
// the light and particles hidden behind nearby walls.
export function chargeEffect(runner) {
  const root = new T.Group()
  root.position.y = 1
  runner.add(root)
  const texture = glowTexture()
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: texture,
      depthWrite: false,
      transparent: true,
      blending: T.NormalBlending,
    }),
  )
  halo.position.y = 0.17
  const core = new T.Sprite(halo.material.clone())
  core.material.blending = T.AdditiveBlending
  core.renderOrder = 1
  root.add(halo, core)
  // A camera-facing sheet of rising flame behind the opaque runner. Scrolling
  // noise breaks the edge into tongues, with a white-hot band at full charge.
  const flame = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        heat: { value: 0 },
        time: { value: 0 },
        tint: { value: new T.Color() },
        fade: { value: 1 },
      },
      vertexShader: `varying vec2 v;
 void main(){
 v=uv;
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 // Held just beyond the runner, so it never washes over their limbs.
 center.xyz*=1.+.75/max(1.,length(center.xyz));
 center.xy+=(uv-.5)*vec2(3.6,4.);
 gl_Position=projectionMatrix*center;
 }`,
      fragmentShader: `varying vec2 v;
 uniform float time,heat,fade;
 uniform vec3 tint;
 float hash(vec2 p){return fract(sin(dot(p,vec2(61.1,178.7)))*43758.543);}
 float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
 mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
 }
 void main(){
 vec2 p=(v-.5)*vec2(3.6,4.);
 float h=clamp((p.y+1.18)/3.,0.,1.);
 float t=time*(1.4+heat*2.1);
 vec2 q=vec2(p.x*4.,p.y*1.45-t);
 float n=noise(q+.8*noise(q*1.44))*.67+.33*noise(q*2.4-t*.23);
 float edge=abs(p.x+.14*sin(3.*p.y-t*.9)*h);
 float envelope=.43+.42*heat+.14*sin(h*4.)-.59*h*h;
 float fire=envelope-edge+(n-.51)*(.35+1.24*h);
 float base=smoothstep(-1.31,-.72,p.y+.3*n);
 float tips=1.-smoothstep(.37+.29*heat,1.,h+(1.-n)*.28);
 float alpha=smoothstep(0.,.05,fire)*base*tips*fade;
 // Three flat bands with crisp edges, like painted fire.
 float hot=smoothstep(.04,.52,fire)*(.3+.7*heat);
 vec3 c=mix(tint*.6,tint*1.2,smoothstep(.16,.2,hot));
 c=mix(c,mix(tint,vec3(1.),.6)*1.1,smoothstep(.44,.48,hot));
 c=mix(c,vec3(1.,.97,.99),smoothstep(.7,.75,hot));
 gl_FragColor=vec4(c,alpha*(.09+.87*heat));
 #include <colorspace_fragment>
 }`,
    }),
  )
  flame.position.set(0, 0.15, 0)
  flame.renderOrder = 2
  root.add(flame)
  const uniforms = flame.material.uniforms
  const sparks = particlePool(root, 32, 3)
  const ink = new T.Color(),
    white = new T.Color(0xffffff)
  let clock = 0,
    remaining = 0,
    burst = 0,
    pop = 0,
    beat = 0
  root.visible = false
  function tint(kind) {
    halo.material.color.set(types[kind].color)
    uniforms.tint.value.set(kind === 'surf' ? 0xffba00 : kind === 'dash' ? 0xa22aff : 0x1084ff)
    core.material.color.copy(halo.material.color)
    ink.copy(halo.material.color).lerp(white, 0.35)
  }
  return {
    reset() {
      remaining = 0
      root.visible = false
    },
    // Mark the moment a charge reaches its next stage.
    step(stage) {
      pop = stage === 2 ? 1 : 0.7
    },
    fire(kind, fraction) {
      tint(kind)
      burst = fraction
      remaining = 0.42
    },
    // A banked jump keeps its glow. It pulses faster and faster near the end.
    draw(dt, ability, banked = 0, tilt = 0) {
      clock += dt
      // Seen from above or below, the glow has to sit beyond the runner.
      const beyond = 1.3 * Math.abs(Math.sin(tilt))
      root.position.set(0, 1 + beyond * Math.sin(tilt), -beyond * Math.cos(tilt))
      remaining = Math.max(0, remaining - dt)
      const firing = remaining > 0 && ability.charge === null
      root.visible = firing || ability.charge !== null || banked > 0
      if (!root.visible) return
      if (!firing) tint(ability.armed)
      const t = 1 - remaining / 0.42,
        fade = firing ? (1 - t) ** 1.6 : 1
      pop = Math.max(0, pop - dt * 3.4)
      const ending = banked > 0 && banked < PULSE_TIME
      beat = ending ? beat + dt * (3 - (1.6 * banked) / PULSE_TIME) : 0
      const glow = ending ? 0.5 + 0.45 * Math.cos(beat * Math.PI * 2 + 1.2) : 0.6
      const f = firing ? burst : banked ? glow : [0.12, 0.52, 1][ability.chargeStage]
      uniforms.heat.value = f
      uniforms.time.value = clock
      uniforms.fade.value = fade
      const radius = firing ? 0.7 + (1.6 + f) * t : 0.58 + 0.16 * f
      const size = firing ? 3.6 + 3 * t + f : 2.2 + 1.84 * f + 0.09 * Math.sin(clock * 8)
      if (!firing) halo.scale.set(size + 2.4 * pop, size + 2.4 * pop, 1)
      else halo.scale.set(size, size, 1)
      halo.material.opacity = fade * (firing ? 0.6 : 0.16 + 0.36 * f)
      core.scale.set(size * 0.72, size * 0.81, 1)
      core.material.opacity = fade * (firing ? 0.5 : 0.1 + 0.26 * f)
      const solid = fade * (firing ? 1 : 0.55 + 0.45 * f)
      sparks.begin()
      if (firing || pop > 0)
        sparks.put(
          kinds.ring,
          0,
          firing ? -0.65 + t * 0.55 : 0,
          0,
          1.15 * (firing ? radius : 0.6 + 2.6 * (1 - pop)),
          ink,
          solid,
          firing ? t * 0.8 : 1 - pop,
          2,
          1,
        )
      for (let i = 0; i < (firing ? 26 : 6 + 20 * f); i++) {
        const a = i * 2.4 + clock * (1.8 + f)
        const rise = (clock * (0.86 + 0.77 * f) + i * 0.237) % 1
        const x = radius * Math.cos(a),
          y = (rise - 0.5) * (firing ? 2 + 3 * t : 2.1 + f),
          z = radius * Math.sin(a)
        const swell = firing ? 1 : Math.sin(rise * Math.PI)
        if (i % 4 === 0) {
          sparks.put(kinds.glint, x, y, z, (0.1 + 0.09 * f) * swell, ink, solid, 0, a)
          continue
        }
        // Streaks climb while charging and burst outwards on release.
        const l = (0.07 + 0.2 * f) * swell,
          out = firing ? l / Math.hypot(x, y, z) : 0
        const wy = firing ? y * out : l
        sparks.put(kinds.streak, x, y, z, 0.036 * swell, ink, solid, 0, 0, x * out, wy, z * out)
      }
      sparks.end()
    },
  }
}

// Skinned copies of the runner made of light. `lit` colours them from how edge-on each
// point is, and `far` fades the copy.
const lightSuit = (lit, uniforms) =>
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
  ghost.userData.showStage = (stage) => {
    uniforms.tint.value.copy(grey).lerp(purple, [0, 0.8, 1][stage])
    uniforms.glow.value = [0.4, 0.8, 1.15][stage]
    uniforms.time.value = (performance.now() / 1000) % 1000
  }
  ghost.userData.showStage(1)
  return ghost
}

const TRAIL = 4

// Fading copies of the runner's last poses, left hanging in the air as light.
export function afterimages(scene, body) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  let suit
  body.traverse((part) => {
    if (part.isSkinnedMesh) suit = part
  })
  const copies = Array.from({ length: TRAIL }, () => {
    const uniforms = { far: { value: 0 } }
    const material = lightSuit(
      `uniform float far;
void main(){
 float rim=pow(1.-abs(dot(normalize(n),normalize(v))),1.5);
 gl_FragColor=vec4(mix(vec3(1.,.2,.01),vec3(1.,.72,.25),rim)*(.12+rim)*far,1.);
 #include <colorspace_fragment>
}`,
      uniforms,
    )
    // Each copy keeps the joints as they were when it was struck.
    const joints = suit.skeleton.bones.map(() => ({ matrixWorld: new T.Matrix4() }))
    const mesh = new T.SkinnedMesh(suit.geometry, material)
    mesh.frustumCulled = false
    mesh.bindMode = 'detached'
    mesh.bind(new T.Skeleton(joints, suit.skeleton.boneInverses), new T.Matrix4())
    root.add(mesh)
    return { mesh, joints, far: uniforms.far, age: 1 }
  })
  let clock = 0,
    index = 0
  return (dt, running) => {
    if (!running) {
      root.visible = false
      clock = 0
      return
    }
    if (!root.visible) for (const copy of copies) copy.age = 1
    root.visible = true
    if ((clock -= dt) <= 0) {
      clock = 0.05
      const copy = copies[index++ % TRAIL]
      copy.age = 0
      copy.mesh.geometry = suit.geometry
      body.updateWorldMatrix(true, true)
      suit.skeleton.bones.forEach((bone, i) => copy.joints[i].matrixWorld.copy(bone.matrixWorld))
    }
    for (const copy of copies) {
      copy.age = Math.min(1, copy.age + dt / 0.22)
      copy.mesh.visible = copy.age < 1
      copy.far.value = 0.75 * (1 - copy.age) ** 1.4 * Math.min(1, copy.age * 6)
    }
  }
}
