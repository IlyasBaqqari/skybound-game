import * as T from 'three'
import { types } from '../player/abilities.js'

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
  const ink = new T.MeshBasicMaterial({ color: 0xa6ffd0, transparent: true, depthWrite: false })
  const shard = new T.OctahedronGeometry(1)
  const motes = Array.from({ length: 10 }, () => {
    const mote = new T.Mesh(shard, ink)
    root.add(mote)
    return mote
  })
  let level = 0,
    clock = 0
  return (dt, { flowTime, floating }) => {
    const goal = flowTime > 0 ? 1 : floating ? 0.3 : 0
    level = T.MathUtils.damp(level, goal, flowTime > 0 ? 9 : floating ? 1.6 : 7, dt)
    root.visible = level > 0.02
    if (!root.visible) return
    clock += dt
    const pulse = 1 + 0.06 * Math.sin(clock * 5)
    glow.scale.set(2.7 * pulse, 3.5 * pulse, 1)
    glow.material.opacity = 0.72 * level
    ink.opacity = 0.85 * level
    motes.forEach((mote, i) => {
      const turn = i * 2.4 + clock * 1.3,
        rise = (clock * 0.55 + i * 0.237) % 1
      mote.position.set(0.72 * Math.cos(turn), rise * 2.3 - 1.05, 0.72 * Math.sin(turn))
      mote.scale.set(0.022, 0.075, 0.022).multiplyScalar(Math.sin(rise * Math.PI))
    })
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
 float alpha=smoothstep(-.06,.14,fire)*base*tips*fade;
 float hot=smoothstep(.04,.52,fire)*(.3+.7*heat);
 vec3 c=mix(tint*.56,tint*1.35,hot);
 c=mix(c,vec3(1.,.97,.99),smoothstep(.32,.9,hot)*.91);
 gl_FragColor=vec4(c,alpha*(.09+.87*heat));
 #include <colorspace_fragment>
 }`,
    }),
  )
  flame.position.set(0, 0.15, 0)
  flame.renderOrder = 2
  root.add(flame)
  const uniforms = flame.material.uniforms
  const sparks = new T.Group()
  root.add(sparks)
  const ink = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
  const shard = new T.OctahedronGeometry(1)
  const particles = Array.from({ length: 26 }, () => {
    const p = new T.Mesh(shard, ink)
    sparks.add(p)
    return p
  })
  const wave = new T.Mesh(new T.TorusGeometry(1, 0.022, 5, 64), ink)
  wave.rotation.x = Math.PI / 2
  root.add(wave)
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
    ink.color.copy(halo.material.color).lerp(new T.Color(0xffffff), 0.35)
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
      halo.material.opacity = fade * (firing ? 0.94 : 0.24 + 0.61 * f)
      core.scale.set(size * 0.72, size * 0.81, 1)
      core.material.opacity = fade * (firing ? 0.88 : 0.18 + 0.45 * f)
      ink.opacity = fade * (firing ? 1 : 0.55 + 0.45 * f)
      wave.visible = firing || pop > 0
      wave.scale.setScalar(firing ? radius : 0.6 + 2.6 * (1 - pop))
      wave.position.y = firing ? -0.65 + t * 0.55 : 0
      particles.forEach((p, i) => {
        p.visible = firing || i < 6 + 20 * f
        const a = i * 2.4 + clock * (1.8 + f)
        const y = (clock * (0.86 + 0.77 * f) + i * 0.237) % 1
        p.position.set(
          radius * Math.cos(a),
          (y - 0.5) * (firing ? 2 + 3 * t : 2.1 + f),
          radius * Math.sin(a),
        )
        p.scale
          .set(0.026, 0.072 + 0.18 * f, 0.026)
          .multiplyScalar(firing ? 1 : Math.sin(y * Math.PI))
        if (firing) p.quaternion.setFromUnitVectors(p.up, p.position.clone().normalize())
        else p.quaternion.identity()
      })
    },
  }
}

// Clone before flight gear and charge effects are attached. Keep geometry shared
// with the runner, but give the projection its own pose and materials.
export function dashGhost(body, limbs) {
  const ghost = body.clone()
  ghost.visible = false
  const palette = new Map()
  ghost.traverse((part) => {
    if (!part.isMesh) return
    const { r, b } = part.material.color
    const tone = b > 0.8 ? 0xe4bcff : r > 0.5 ? 0x9b39ff : 0x5414ad
    if (!palette.has(tone)) {
      const shade = new T.Color(tone).getHSL({}).l
      const material = new T.MeshStandardMaterial({
        color: tone,
        emissive: tone,
        emissiveIntensity: 0.45,
        flatShading: true,
        transparent: true,
        opacity: 0.86,
      })
      // Screen-space stippling keeps the holes aligned through overlapping parts.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
 #include <clipping_planes_fragment>
 if(mod(floor(gl_FragCoord.x),2.)+mod(floor(gl_FragCoord.y),2.)==0.) discard;
 `,
        )
      }
      material.userData = {
        grey: new T.Color().setHSL(0.6, 0.06, 0.3 + shade * 0.5),
        purple: new T.Color(tone),
      }
      palette.set(tone, material)
    }
    part.material = palette.get(tone)
  })
  for (const { leg, arm, k } of limbs) {
    ghost.children[body.children.indexOf(leg)].rotation.x = 0.5 * k
    ghost.children[body.children.indexOf(arm)].rotation.set(-0.5 * k, 0, k * 0.32)
  }
  // Grey while a release would only cancel, purple at stage I, vivid at stage II.
  ghost.userData.showStage = (stage) => {
    for (const material of palette.values()) {
      const { grey, purple } = material.userData
      material.color.copy(grey).lerp(purple, [0, 0.72, 1][stage])
      material.emissive.copy(material.color)
      material.emissiveIntensity = [0.12, 0.4, 0.95][stage]
      material.opacity = [0.6, 0.82, 0.95][stage]
    }
  }
  return ghost
}

// Keep four articulated poses in one draw call. The proxy boxes use the live
// outfit's part transforms, including the changing arm and leg angles.
export function afterimages(scene, body) {
  const geo = new T.BoxGeometry(1, 1, 1)
  const opacity = new T.InstancedBufferAttribute(new Float32Array(512), 1)
  geo.setAttribute('density', opacity)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float density;varying float d;
 void main(){d=density;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float d;
 void main(){
 float h=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 if(h>d)discard;
 gl_FragColor=vec4(1.,.74,.018,.75);
 #include <colorspace_fragment>
 }`,
  })
  const ghosts = new T.InstancedMesh(geo, material, 512)
  ghosts.frustumCulled = false
  ghosts.visible = false
  scene.add(ghosts)
  const poses = Array.from({ length: 5 }, () => ({ mat: [], n: 0, age: 1 }))
  const size = new T.Vector3(),
    center = new T.Vector3()
  let clock = 0,
    index = 0
  return (dt, running) => {
    if (!running) {
      ghosts.visible = false
      clock = 0
      return
    }
    if (!ghosts.visible) for (const p of poses) p.age = 1
    ghosts.visible = true
    if ((clock -= dt) <= 0) {
      clock = 0.037
      const pose = poses[index++ % poses.length]
      pose.n = pose.age = 0
      body.updateWorldMatrix(true, true)
      body.traverseVisible((part) => {
        if (!part.isMesh || pose.n >= 100) return
        const geom = part.geometry
        if (!geom.boundingBox) geom.computeBoundingBox()
        geom.boundingBox.getSize(size)
        geom.boundingBox.getCenter(center)
        if (Math.min(size.x, size.y, size.z) < 0.084) return
        const m = (pose.mat[pose.n] ??= new T.Matrix4())
        m.makeTranslation(center).scale(size).premultiply(part.matrixWorld)
        pose.n++
      })
    }
    let n = 0
    for (const pose of poses) {
      if (pose.age > 0.245) continue
      if (pose.age > 0.007)
        for (let i = 0; i < pose.n; i++) {
          ghosts.setMatrixAt(n, pose.mat[i])
          opacity.setX(n++, 0.37 * (1 - pose.age / 0.245))
        }
      pose.age += dt
    }
    ghosts.count = n
    opacity.needsUpdate = ghosts.instanceMatrix.needsUpdate = true
  }
}
