import * as T from 'three'

// Fire, lightning and light with real depth. Flames are marched through a small block of
// noise, so tongues curl round the runner. Bolts and trails are ribbons that always face
// the camera, white hot in the middle with a coloured glow.

const SIZE = 32
let smoke
// Tiling 3D noise, made once and shared by every flame.
export function noiseBlock() {
  if (smoke) return smoke
  const data = new Uint8Array(SIZE ** 3)
  let seed = 7
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  const sum = new Float32Array(SIZE ** 3)
  for (const [cells, weight] of [
    [4, 0.56],
    [8, 0.3],
    [16, 0.14],
  ]) {
    const grid = Float32Array.from({ length: cells ** 3 }, random)
    const at = (x, y, z) => grid[(x % cells) + cells * ((y % cells) + cells * (z % cells))]
    const steps = Array.from({ length: SIZE }, (_, i) => {
      const v = (i / SIZE) * cells,
        low = Math.floor(v),
        f = v - low
      return [low, f * f * (3 - 2 * f)]
    })
    let n = 0
    for (const [z, w] of steps)
      for (const [y, v] of steps)
        for (const [x, u] of steps) {
          const edge = (dy, dz) => at(x, y + dy, z + dz) * (1 - u) + at(x + 1, y + dy, z + dz) * u
          const near = edge(0, 0) * (1 - v) + edge(1, 0) * v,
            far = edge(0, 1) * (1 - v) + edge(1, 1) * v
          sum[n++] += weight * (near * (1 - w) + far * w)
        }
  }
  let low = 1,
    high = 0
  for (const v of sum) {
    low = Math.min(low, v)
    high = Math.max(high, v)
  }
  sum.forEach((v, i) => (data[i] = ((v - low) / (high - low)) * 255))
  smoke = new T.Data3DTexture(data, SIZE, SIZE, SIZE)
  smoke.format = T.RedFormat
  smoke.wrapS = smoke.wrapT = smoke.wrapR = T.RepeatWrapping
  smoke.minFilter = smoke.magFilter = T.LinearFilter
  smoke.needsUpdate = true
  return smoke
}

// Colours arrive multiplied by their cover, so one draw can both glow and hide.
export const lit = {
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
}

// 1 while the view is through the runner's eyes, when light right up against the lens thins
// out. At 0, from outside, nothing changes.
export const firstPersonLens = { value: 0 }
export const lensFade = `uniform float lens;
float clearOfLens(float away){return mix(1.,smoothstep(.45,1.5,away),lens);}`

const flameShape = new T.InstancedBufferGeometry()
flameShape.setAttribute(
  'position',
  new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
)
flameShape.setIndex([0, 1, 2, 0, 2, 3])
// The far half is drawn first and the near half over the runner.
flameShape.setAttribute('part', new T.InstancedBufferAttribute(new Float32Array([1, -1]), 1))
flameShape.instanceCount = 2

// One body of fire, in world space. `base` is its root and `axis` the way it blows.
export function createFlame(parent, order = 2) {
  const uniforms = {
    lens: firstPersonLens,
    noise: { value: noiseBlock() },
    base: { value: new T.Vector3() },
    axis: { value: new T.Vector3(0, 1, 0) },
    // Length, radius, then how much of it shows in front of the runner.
    size: { value: new T.Vector3(2.8, 1, 0.4) },
    time: { value: 0 },
    heat: { value: 1 },
    fade: { value: 1 },
    tint: { value: new T.Color() },
    deep: { value: new T.Color() },
  }
  const mesh = new T.Mesh(
    flameShape,
    new T.ShaderMaterial({
      ...lit,
      uniforms,
      vertexShader: `attribute float part;
uniform vec3 base,axis,size;
varying vec3 ray;
flat varying float side;
void main(){
 side=part;
 vec3 mid=(viewMatrix*vec4(base+axis*size.x*.48,1.)).xyz;
 vec3 way=mat3(viewMatrix)*axis;
 float flat_=length(way.xy);
 vec2 up=flat_>.001?way.xy/flat_:vec2(0.,1.);
 float wide=size.y*1.3;
 mid.xy+=up*position.y*(size.x*.5*flat_+wide)+vec2(up.y,-up.x)*position.x*wide;
 // Slide along the line of sight, so walls still hide it but the runner sits inside.
 // Fire blowing towards the camera is slid right back behind them.
 mid*=1.+part*(part>0.?.34+.55*size.x*smoothstep(.35,.9,abs(way.z)):.62)/max(1.2,-mid.z);
 ray=transpose(mat3(viewMatrix))*mid;
 gl_Position=projectionMatrix*vec4(mid,1.);
}`,
      fragmentShader: `uniform highp sampler3D noise;
uniform vec3 base,axis,size,tint,deep;
uniform float time,heat,fade,lens;
varying vec3 ray;
flat varying float side;
void main(){
 vec3 way=normalize(ray),from=cameraPosition-base;
 float along=dot(way,axis),start=dot(from,axis),wide=size.y*1.25;
 vec3 w=way-axis*along,o=from-axis*start;
 float a=max(dot(w,w),1e-4),b=dot(w,o),c=dot(o,o)-wide*wide,root=b*b-a*c;
 if(root<=0.)discard;
 root=sqrt(root);
 float mid=-b/a,near=max(0.,(-b-root)/a),far=(-b+root)/a;
 float inv=1./(abs(along)<1e-4?1e-4:along);
 float p0=-start*inv,p1=(size.x-start)*inv;
 near=max(max(near,lens*.75),min(p0,p1));far=min(far,max(p0,p1));
 if(side>0.)near=max(near,mid);else far=min(far,mid);
 if(far<=near)discard;
 float stride=(far-near)/9.;
 // A different start for each pixel hides the steps.
 float t=near+stride*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec3 sum=vec3(0.);
 // Seen end on, the fire is as deep as it is long, so it has to be thinner.
 float clear=1.,density=(side>0.?1.:size.z)*mix(1.,.3,smoothstep(.45,.95,abs(along)));
 for(int i=0;i<9;i++){
  vec3 p=from+way*t;
  t+=stride;
  float h=dot(p,axis);
  float r=length(p-axis*h)/size.y;
  vec3 q=p-axis*(h*.52+time);
  h/=size.x;
  float n=texture(noise,q*.31).r;
  n=.62*texture(noise,q*.55+.22*(n-.5)).r+.38*texture(noise,q*1.25-.3*n).r;
  // Narrow at the root, full at the waist, torn into tongues at the tip.
  float body=mix(.62,.9,smoothstep(0.,.2,h))*sqrt(max(0.,1.-h*h*.96));
  float fire=body*(.62+.3*heat)-r+(n-.5)*(.85+1.7*h);
  float cover=smoothstep(0.,.11,fire)*smoothstep(0.,.05,h)*smoothstep(1.,.8,h);
  // In front of the runner only the roots of the fire are thick.
  if(side<0.)cover*=mix(1.,.16,smoothstep(.08,.34,h));
  if(cover<.01)continue;
  float hot=(fire*1.15+(n-.45)*.5)*(.45+.65*heat)+.12*(1.-h);
  hot*=mix(1.,.72,smoothstep(.45,.95,abs(along)));
  vec3 glow=mix(deep,tint*1.12,smoothstep(.08,.34,hot));
  glow=mix(glow,mix(tint,vec3(1.),.62)*1.2,smoothstep(.42,.6,hot));
  glow=mix(glow,vec3(1.4),smoothstep(.72,.95,hot));
  float stop_=1.-exp(-cover*density*stride*(3.2+5.*heat));
  sum+=glow*stop_*clear;
  clear*=1.-stop_;
 }
 float cover=1.-clear;
 if(cover<.004)discard;
 gl_FragColor=vec4(sum/cover,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*cover,cover*.9)*fade;
}`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = order
  mesh.visible = false
  parent.add(mesh)
  return {
    mesh,
    // Speeds are in metres a second. The clock runs on, so speed can change smoothly.
    burn(dt, { base, axis, length = 2.8, radius = 1, front = 0.4, heat = 1, fade = 1, speed = 3 }) {
      mesh.visible = fade > 0.01
      uniforms.time.value = (uniforms.time.value + dt * speed) % 640
      uniforms.base.value.copy(base)
      if (axis) uniforms.axis.value.copy(axis).normalize()
      uniforms.size.value.set(length, radius, front)
      uniforms.heat.value = heat
      uniforms.fade.value = fade
    },
    dye(tint, deep) {
      uniforms.tint.value.set(tint)
      uniforms.deep.value.set(deep)
    },
  }
}

// Glowing ribbons, all in one draw. Each line is a run of points with its own colour.
let ribbonInk
export function createRibbons(parent, lines, points, order = 3) {
  ribbonInk ??= new T.ShaderMaterial({
    ...lit,
    side: T.DoubleSide,
    forceSinglePass: true,
    uniforms: { lens: firstPersonLens },
    vertexShader: `${lensFade}
attribute vec3 way;
attribute vec4 ink;
attribute vec2 edge;
varying vec4 tone;
varying float side;
void main(){
 tone=ink;
 side=edge.x;
 vec4 p=modelViewMatrix*vec4(position,1.);
 tone.a*=clearOfLens(length(p.xyz));
 vec3 across=cross((modelViewMatrix*vec4(way,0.)).xyz,p.xyz);
 float l=length(across);
 if(l>1e-6)p.xyz+=across/l*edge.x*edge.y;
 gl_Position=projectionMatrix*p;
}`,
    fragmentShader: `varying vec4 tone;
varying float side;
void main(){
 float d=abs(side),core=smoothstep(.3,.1,d),glow=pow(1.-d,2.4);
 float a=(core+glow*.62*(1.-core))*tone.a;
 if(a<.004)discard;
 gl_FragColor=vec4(mix(tone.rgb,vec3(1.),core*.86),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*mix(.42,.8,core));
}`,
  })
  const shape = new T.BufferGeometry(),
    total = lines * points * 2
  const list = (name, size) => {
    const values = new T.BufferAttribute(new Float32Array(total * size), size)
    values.setUsage(T.DynamicDrawUsage)
    shape.setAttribute(name, values)
    return values
  }
  const spot = list('position', 3),
    way = list('way', 3),
    ink = list('ink', 4),
    edge = list('edge', 2)
  const index = []
  for (let l = 0; l < lines; l++)
    for (let i = 0; i < points - 1; i++) {
      const p = (l * points + i) * 2
      index.push(p, p + 1, p + 2, p + 1, p + 3, p + 2)
    }
  shape.setIndex(index)
  const mesh = new T.Mesh(shape, ribbonInk)
  mesh.frustumCulled = false
  mesh.renderOrder = order
  parent.add(mesh)
  const colour = new T.Color(),
    along = new T.Vector3()
  const values = [spot, way, ink, edge]
  return {
    mesh,
    // `path` is a list of vectors. `width` and `alpha` take 0 at the start to 1 at the end.
    // A path shorter than the line is folded up at its last point.
    line(l, path, tint, width, alpha) {
      colour.set(tint)
      const last = path.length - 1
      for (let i = 0; i < points; i++) {
        const j = Math.min(i, last),
          t = last ? j / last : 0,
          p = path[j]
        along.copy(path[Math.min(last, j + 1)]).sub(path[Math.max(0, j - 1)])
        const w = width(t),
          a = i > last ? 0 : alpha(t)
        for (const s of [0, 1]) {
          const v = (l * points + i) * 2 + s
          spot.setXYZ(v, p.x, p.y, p.z)
          way.setXYZ(v, along.x, along.y, along.z)
          ink.setXYZW(v, colour.r, colour.g, colour.b, a)
          edge.setXY(v, s * 2 - 1, w)
        }
      }
    },
    hide(l) {
      for (let v = l * points * 2; v < (l + 1) * points * 2; v++) ink.setW(v, 0)
    },
    fade(l, alpha) {
      for (let i = 0; i < points; i++)
        for (const s of [0, 1]) ink.setW((l * points + i) * 2 + s, alpha(i / (points - 1)))
    },
    send() {
      for (const v of values) v.needsUpdate = true
    },
  }
}

// Lightning that keeps striking. `place(from, to, i)` picks both ends of each bolt.
export function createLightning(parent, bolts, { points = 11, order = 3 } = {}) {
  const ribbons = createRibbons(parent, bolts, points, order)
  const path = Array.from({ length: points }, () => new T.Vector3())
  const state = Array.from({ length: bolts }, (_, i) => ({ life: 0, span: 0.1, wait: i * 0.03 }))
  const from = new T.Vector3(),
    to = new T.Vector3()
  const jitter = () => Math.random() - 0.5
  return {
    mesh: ribbons.mesh,
    strike(dt, level, tint, place, { jag = 0.3, width = 0.07, gap = 0.1, bulge = 0 } = {}) {
      ribbons.mesh.visible = level > 0.02
      if (!ribbons.mesh.visible) return
      state.forEach((bolt, l) => {
        bolt.life -= dt
        if (bolt.life > 0) {
          // Bolts flicker as they die.
          const k = bolt.life / bolt.span,
            power = level * (k > 0.55 ? 1 : 0.35 + k) * (Math.random() < 0.15 ? 0.4 : 1)
          ribbons.fade(l, (t) => power * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.5)
          return
        }
        if ((bolt.wait -= dt) > 0) return ribbons.hide(l)
        bolt.span = bolt.life = 0.06 + Math.random() * 0.09
        bolt.wait = gap * Math.random() * 2
        place(from, to, l)
        path.forEach((p, i) => {
          const t = i / (points - 1),
            loose = Math.sin(Math.PI * t) ** 0.6 * jag
          p.lerpVectors(from, to, t)
          // Bow outwards from the middle, so arcs run round the body and not through it.
          if (bulge) {
            const r = Math.hypot(p.x, p.z) || 1,
              push = 1 + (Math.max(0, bulge - r) / r) * Math.sin(Math.PI * t) ** 0.5
            p.x *= push
            p.z *= push
          }
          p.x += loose * jitter()
          p.y += loose * jitter()
          p.z += loose * jitter()
        })
        const w = width * (0.6 + Math.random() * 0.8)
        ribbons.line(
          l,
          path,
          tint,
          (t) => w * (1.2 - 0.7 * t),
          () => level,
        )
      })
      ribbons.send()
    },
  }
}

// A streak of light left behind a moving point.
export function createTrail(parent, lines, points, order = 3) {
  const ribbons = createRibbons(parent, lines, points, order)
  const past = Array.from({ length: lines }, () => [])
  ribbons.mesh.visible = false
  return {
    mesh: ribbons.mesh,
    reset() {
      for (const line of past) line.length = 0
      ribbons.mesh.visible = false
    },
    // `heads` are where the lines start now, or null once the light has stopped.
    draw(dt, heads, { tints, width = 0.1, life = 0.4, alpha = 1 }) {
      let live = false
      past.forEach((line, l) => {
        for (const p of line) p.age += dt
        while (line.length && line.at(-1).age > life) line.pop()
        if (heads) {
          const head = heads[l],
            step = life / (points - 1)
          // The newest point stays on the runner until it's time to leave it behind.
          if (line.length > 1 && line[1].age < step) {
            line[0].copy(head)
            line[0].age = 0
          } else {
            const p = line.length >= points ? line.pop() : new T.Vector3()
            p.copy(head)
            p.age = 0
            line.unshift(p)
          }
        }
        if (line.length < 2) return ribbons.hide(l)
        live = true
        const oldest = line.map((p) => p.age / life),
          at = (t) => oldest[Math.round(t * (line.length - 1))]
        ribbons.line(
          l,
          line,
          tints[l % tints.length],
          (t) => width * (1 - 0.8 * at(t)),
          (t) => alpha * Math.max(0, 1 - at(t)) ** 1.3,
        )
      })
      ribbons.mesh.visible = live
      if (live) ribbons.send()
    },
  }
}

const ball = new T.IcosahedronGeometry(1, 4)
// A bubble of force: clear in the middle, bright where it curves away.
export function createShell(parent, order = 3) {
  const uniforms = {
    noise: { value: noiseBlock() },
    tint: { value: new T.Color() },
    fade: { value: 0 },
    time: { value: 0 },
  }
  const mesh = new T.Mesh(
    ball,
    new T.ShaderMaterial({
      ...lit,
      uniforms,
      vertexShader: `varying vec3 n,v,at;
void main(){
 at=position;
 vec4 p=modelViewMatrix*vec4(position,1.);
 n=normalize(normalMatrix*normal);
 v=-p.xyz;
 gl_Position=projectionMatrix*p;
}`,
      fragmentShader: `uniform highp sampler3D noise;
uniform vec3 tint;
uniform float fade,time;
varying vec3 n,v,at;
void main(){
 float rim=1.-abs(dot(normalize(n),normalize(v)));
 float web=texture(noise,at*.75+vec3(0.,time*.7,0.)).r;
 float vein=smoothstep(.09,.0,abs(web-.5));
 float a=(pow(rim,3.2)*1.1+vein*(.1+.5*rim))*fade;
 if(a<.004)discard;
 a=min(a,1.);
 gl_FragColor=vec4(mix(tint,vec3(1.),smoothstep(.55,1.,a)),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.4);
}`,
    }),
  )
  mesh.renderOrder = order
  mesh.visible = false
  parent.add(mesh)
  return {
    mesh,
    show(tint, fade, time) {
      mesh.visible = fade > 0.01
      uniforms.tint.value.set(tint)
      uniforms.fade.value = fade
      uniforms.time.value = time % 100
    },
  }
}
