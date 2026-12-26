import * as T from 'three'
import { randomFrom, detail } from '../../core/art.js'
import { climates, display } from '../../core/climate.js'
import { cloud } from '../../core/shapes.js'

export function createSky({ geometry, scene, getFocus }) {
  const { group, mesh, box, navy, orange, batch, shape } = geometry
  const random = randomFrom(29)

  const air = {
    horizon: { value: new T.Vector3() },
    lit: { value: new T.Vector3() },
    shade: { value: new T.Vector3() },
    toLight: { value: new T.Vector3() },
    noise: { value: detail },
  }

  // Two ranges of far mountains wrap the horizon. Their tones already include
  // the distance, so they stay readable at any fog density.
  function range(radius, base, peak, seed) {
    const across = 220,
      up = 7,
      position = [],
      level = [],
      index = []
    const at = (a, f, s) => Math.sin(a * f + s * seed)
    for (let i = 0; i <= across; i++) {
      const a = (i / across) * Math.PI * 2
      const big = 0.5 + 0.27 * at(a, 5, 1) + 0.2 * at(a, 11, 2.3) + 0.12 * at(a, 23, 0.7)
      const crest = Math.max(0.12, big + 0.09 * at(a, 41, 1.9) + 0.05 * at(a, 83, 3.1)) * peak
      for (let j = 0; j <= up; j++) {
        const t = j / up
        const fold = Math.sin(a * 67 + t * 5 + seed) * 9 * Math.sin(t * Math.PI)
        const r = radius - (1 - t) * 115 + fold
        position.push(Math.sin(a) * r, base + crest * t ** 1.25, Math.cos(a) * r)
        level.push(t * Math.min(1, crest / peak + 0.25))
        if (i < across && j < up) {
          const k = i * (up + 1) + j
          index.push(k, k + 1, k + up + 1, k + 1, k + up + 2, k + up + 1)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
    g.setAttribute('level', new T.Float32BufferAttribute(level, 1))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }
  const ranges = [
    [range(660, -70, 230, 1.7), 1],
    [range(585, -80, 158, 4.1), 0],
  ].map(([g, tone]) => {
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...air, body: { value: new T.Vector3() } },
      vertexShader: `attribute float level;varying float l;varying vec3 n,p;
 void main(){l=level;n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform vec3 horizon,body,toLight,lit;uniform sampler2D noise;varying float l;varying vec3 n,p;
 void main(){
 vec2 q=vec2(atan(p.x,p.z)*3.2,p.y*.006);
 float rough=texture2D(noise,q).r,chips=texture2D(noise,q*2.3).a;
 vec3 m=normalize(n);if(dot(m,p)>0.)m=-m;
 float sun=smoothstep(-.12,.3,dot(m,toLight)+.4*(rough-.5));
 vec3 c=body*mix(.86,1.12,sun)*(.94+.1*chips);
 float snow=smoothstep(.6,.68,l+.3*(rough-.5));
 c=mix(c,mix(body*1.18,lit,.35+.5*sun),snow*.85);
 c=mix(horizon,c,smoothstep(.02,.62,l)*.92);
 gl_FragColor=vec4(c,1.);
 }`,
    })
    const m = new T.Mesh(g, material)
    m.userData.tone = tone
    m.renderOrder = -9 - tone * 0.5
    m.frustumCulled = false
    scene.add(m)
    return m
  })

  const scenery = group(scene)

  // Soft edges come from wearing away the rim with noise rather than blending,
  // so a whole bank stays one opaque draw.
  function cloudBatch(g) {
    const merged = shape(g)
    for (const name of ['facing', 'matter', 'color']) merged.deleteAttribute(name)
    g.clear()
    const material = new T.ShaderMaterial({
      uniforms: { ...air, focus: { value: null } },
      vertexShader: `varying vec3 w,n;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform vec3 horizon,lit,shade,toLight,focus;uniform sampler2D noise;varying vec3 w,n;
 void main(){
 vec3 eye=cameraPosition-w;float far=length(eye);eye/=far;
 float nearest=min(far,distance(focus,w));
 float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(dither>smoothstep(2.,21.,nearest))discard;
 vec3 m=normalize(n);
 float puff=texture2D(noise,w.xz*.021+w.y*.013).r*.6+texture2D(noise,w.zy*.043+w.x*.011).r*.4;
 if(abs(dot(m,eye))<(puff-.1)*.72)discard;
 float light=dot(m,toLight)*.5+.5+.42*(puff-.5);
 vec3 c=mix(shade,lit,smoothstep(.3,.62,light)*.62+.38*smoothstep(.55,.95,light));
 c+=.12*pow(1.-abs(dot(m,eye)),3.)*lit;
 gl_FragColor=vec4(mix(min(c,1.),horizon,.78*smoothstep(90.,520.,far)),1.);
 }`,
    })
    const bank = new T.Mesh(merged, material)
    // The runner is made after the sky, so look it up when drawing.
    bank.onBeforeRender = () => (material.uniforms.focus.value = getFocus())
    g.add(bank)
  }

  // A heap of puffs with a level underside.
  function puffs(g, x, y, z, size, tall) {
    for (let j = 0; j < 7; j++) {
      const t = (j - 3) / 3,
        w = size * (1.05 - 0.5 * t * t) * (0.8 + 0.4 * random())
      const h = tall * (1 - 0.62 * t * t) * (0.75 + 0.5 * random())
      const o = mesh(
        g,
        cloud(),
        0xffffff,
        x + t * size * 2.1,
        y + h * 0.42,
        z + (random() - 0.5) * size * 0.9,
      )
      o.scale.set(w, h, w * 0.92)
      o.rotation.y = random() * 6
    }
  }

  const clouds = group(scene)
  for (let i = 0; i < 62; i++) {
    const a = random() * 6.28,
      r = 150 + random() * 370,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r - 32
    if (Math.hypot(x + 38, z + 246) < 115 || (x > -60 && x < 195 && z < -40 && z > -260)) continue
    puffs(clouds, x, 112 + random() * 34, z, 13 + random() * 14, 11 + random() * 15)
  }
  cloudBatch(clouds)

  // Keep the island cloud bank clear of the caldera and its launch line.
  const tradeClouds = group(scene)
  for (let i = 0; i < 74; i++) {
    const x = Math.sin(i * 3.75) * 465,
      z = Math.cos(i * 0.751) * 480
    if (
      Math.hypot(x + 276, z + 278) < 185 ||
      (Math.abs(z + 266) < 75 && x < 0) ||
      (Math.abs(z - 321) < 58 && x < 0)
    )
      continue
    puffs(tradeClouds, x, 124 + 21 * Math.sin(i * 9), z, 11 + random() * 10, 10 + random() * 14)
  }
  cloudBatch(tradeClouds)

  function balloon(x, y, z, s, c) {
    const g = group(scenery, x, y, z)
    g.scale.setScalar(s)
    const gores = 12
    for (let i = 0; i < gores; i++) {
      const profile = [
        [0.44, -2.2],
        [0.72, -1.7],
        [1.2, -1.05],
        [1.6, -0.3],
        [1.76, 0.45],
        [1.62, 1.15],
        [1.18, 1.7],
        [0.6, 1.97],
        [0, 2.04],
      ].map((p) => new T.Vector2(...p))
      mesh(
        g,
        new T.LatheGeometry(profile, 3, (i * Math.PI * 2) / gores, (Math.PI * 2) / gores),
        i % 3 === 0 ? 0xfff0cf : i % 3 === 1 ? c : 0x2c6f86,
        0,
        0,
        0,
      )
    }
    for (const k of [-1, 1])
      for (const l of [-1, 1]) {
        const rope = mesh(
          g,
          new T.CylinderGeometry(0.018, 0.018, 0.95, 5),
          navy,
          k * 0.34,
          -2.6,
          l * 0.34,
        )
        rope.rotation.z = -k * 0.06
      }
    box(g, 0xa9683a, 0, -3.25, 0, 0.84, 0.6, 0.84, 0.1)
    box(g, 0x6f4327, 0, -2.94, 0, 0.94, 0.12, 0.94, 0.05)
  }
  balloon(-25, 14, -52, 1.6, orange)
  balloon(23, 15, -65, 2, 0xe4574a)
  balloon(12, 12, 46, 1.5, orange)
  balloon(-190, 87, -172, 4, orange)
  balloon(132, 69, -123, 4, 0xe4574a)
  balloon(172, 90, 184, 5, orange)
  batch(scenery)

  function setClimate(index) {
    const c = climates[index]
    display(c.horizon, air.horizon.value)
    display(c.cloud[0], air.lit.value)
    display(c.cloud[1], air.shade.value)
    air.toLight.value.set(...c.from).normalize()
    for (const m of ranges) {
      display(c.ridge[m.userData.tone], m.material.uniforms.body.value)
      m.visible = index < 2
    }
  }
  setClimate(0)
  return { scenery, clouds, cloudBatch, tradeClouds, puffs, setClimate }
}
