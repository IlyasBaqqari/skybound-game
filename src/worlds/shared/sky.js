import * as T from 'three'
import { randomFrom, detail, mood } from '../../core/art.js'
import { climates, display } from '../../core/climate.js'
import { cloud } from '../../core/shapes.js'

export function createSky({ geometry, scene, getFocus }) {
  const { group, mesh, box, navy, orange, batch } = geometry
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
    const across = 420,
      up = 14,
      position = [],
      level = [],
      index = []
    const at = (a, f, s) => Math.sin(a * f + s * seed)
    for (let i = 0; i <= across; i++) {
      const a = (i / across) * Math.PI * 2
      // Folding a wave at zero gives sharp crests with rounded valleys between.
      const ridge = (f, s, lean = 0) => 1 - Math.abs(at(a + lean, f, s))
      const big = 0.46 + 0.2 * at(a, 5, 1) + 0.12 * at(a, 11, 2.3)
      const crest =
        Math.max(
          0.12,
          big +
            0.2 * (ridge(8.5, 0.7) ** 1.4 - 0.45) +
            0.13 * (ridge(19.5, 1.9) - 0.5) +
            0.07 * (ridge(43.5, 3.1) - 0.5) +
            0.03 * at(a, 97, 1.3),
        ) * peak
      for (let j = 0; j <= up; j++) {
        const t = j / up
        // Spurs run down from the crest and fork as they reach the foothills.
        // They lean one way and then the other, so none of them drop straight down.
        const down = 1 - t,
          lean = down * (0.07 * at(a, 7, 1.4) + 0.03 * Math.sin(t * 7 + a * 13)),
          fork = down * (0.05 * at(a, 23, 2.2) - 0.03 * Math.cos(t * 9 + a * 31))
        const spur =
          ridge(19.5, 1.9, lean) * 34 + ridge(43.5, 3.1, lean + fork) * (6 + 9 * down * down)
        const fold = -(spur - 23) * Math.sin(t * Math.PI) ** 0.8
        const r = radius - (1 - t) * 115 + fold
        position.push(Math.sin(a) * r, base + crest * t ** 1.25, Math.cos(a) * r)
        // Haze and snow keep to one height all along the range.
        level.push((crest * t ** 1.25) / peak)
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
 float turn=atan(p.x,p.z);
 // Rock beds tilt across each face.
 vec2 q=vec2(turn*3.2+p.y*.0035,p.y*.009-turn*1.2);
 float rough=texture2D(noise,q).r,chips=texture2D(noise,q*2.3).r;
 // Distance evens out the folds, so spurs don't turn into stripes.
 vec3 m=normalize(normalize(n)+vec3(-p.x,240.,-p.z)*.0022);
 float sun=smoothstep(-.2,.5,dot(m,toLight)+.5*(rough-.5)+.2*(chips-.5));
 vec3 c=body*mix(.9,1.08,sun)*(.94+.1*chips);
 float snow=smoothstep(.52,.57,l+.26*(rough-.5)+.1*(chips-.5));
 c=mix(c,mix(body*1.12,lit,.2+.42*sun),snow*.8);
 c=mix(horizon,c,smoothstep(.08,.5,l)*.92);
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

  // Clouds are instanced puffs grouped into banks. The shader carries each bank
  // along the wind, lets its puffs swell and settle, and melts it away before it
  // reaches the edge of the sky or anywhere that has to stay clear. Soft edges
  // come from wearing away the rim with noise, so everything is one opaque draw.
  const wind = { value: new T.Vector2(1.9, 0.75) },
    span = 1040
  const cloudMaterial = (clear) =>
    new T.ShaderMaterial({
      defines: { CLEARINGS: clear?.length ?? 0 },
      uniforms: {
        ...air,
        wind,
        focus: { value: null },
        artMood: { value: mood },
        clearings: { value: (clear ?? []).map((c) => new T.Vector4(...c)) },
        margins: { value: (clear ?? []).map((c) => c[4]) },
      },
      vertexShader: `attribute vec3 at,size;attribute vec4 bank;attribute vec2 whim;
 uniform vec2 wind;uniform vec4 artMood;
 #if CLEARINGS > 0
 uniform vec4 clearings[CLEARINGS];uniform float margins[CLEARINGS];
 #endif
 varying vec3 w,n,q,skin;varying float thin,rise;
 void main(){
 float t=artMood.x,here=1.;
 vec3 centre=bank.xyz;
 #if CLEARINGS > 0
 centre.xz=mod(centre.xz+wind*t+${span / 2}.,${span}.)-${span / 2}.;
 vec2 edge=${span / 2}.-abs(centre.xz);
 here=smoothstep(0.,90.,min(edge.x,edge.y));
 for(int i=0;i<CLEARINGS;i++){
  vec4 c=clearings[i];
  vec2 d=max(max(c.xy-centre.xz,centre.xz-c.zw),0.);
  here*=smoothstep(margins[i],margins[i]+95.,length(d));
 }
 #endif
 // Puffs breathe out of step and lean slowly over one another.
 float swell=1.+.09*sin(t*.16+whim.x*6.28)+.04*sin(t*.37+whim.y*9.);
 vec3 lean=vec3(sin(t*.07+whim.y*6.28),.5*sin(t*.11+whim.x*4.),cos(t*.083+whim.x*6.28))*size.x*.12;
 float c=cos(whim.x*6.28),s=sin(whim.x*6.28);
 vec3 v=position;v.xz=mat2(c,s,-s,c)*v.xz;
 vec3 m=normal;m.xz=mat2(c,s,-s,c)*m.xz;
 vec3 p=(at-bank.xyz+lean+v*size*swell);
 // Undersides settle onto one level, as they do in fair weather.
 float base=-bank.w*.1;
 skin=normalize(m/size);
 if(p.y<base){p.y=base+(p.y-base)*.22;skin=normalize(skin*vec3(.3,1.,.3));}
 p*=mix(.35,1.,here);
 rise=clamp((p.y-base)/(bank.w*1.5),0.,1.);
 n=normalize(mix(skin,vec3(p.x/bank.w*.5,(p.y-base)/bank.w-.12,p.z/bank.w*.9),.42));
 q=p+bank.yzx*.37;
 thin=1.-here;
 w=centre+p;
 gl_Position=here<=.001?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
      fragmentShader: `uniform vec3 horizon,lit,shade,toLight,focus;uniform sampler2D noise;uniform vec4 artMood;
 varying vec3 w,n,q,skin;varying float thin,rise;
 void main(){
 vec3 eye=cameraPosition-w;float far=length(eye);eye/=far;
 float nearest=min(far,distance(focus,w));
 float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(dither>smoothstep(2.,21.,nearest))discard;
 vec3 m=normalize(n);
 float t=artMood.x*.0021;
 float broad=texture2D(noise,q.xz*.013+vec2(q.y*.011+t,t*.6)).r;
 float fine=texture2D(noise,q.zy*.034+vec2(q.x*.027,-t*1.7)).r;
 float puff=broad*.55+fine*.45;
 float rim=dot(normalize(skin),eye);
 if(rim<.13+.58*max(puff-.18,0.)+thin*(.3+puff*.9))discard;
 float light=dot(m,toLight)*.42+.34+.3*rise+.5*(puff-.5);
 vec3 c=mix(shade,lit,smoothstep(.2,.72,light)*.7+.3*smoothstep(.6,1.,light));
 // Light leaks through the thin edges facing the sun.
 float leak=pow(max(0.,dot(-eye,toLight)),4.);
 c+=(.1+.3*leak)*pow(1.-max(rim,0.),2.5)*lit;
 gl_FragColor=vec4(mix(min(c,1.),horizon,.74*smoothstep(90.,560.,far)),1.);
 }`,
    })
  const still = cloudMaterial()

  function cloudBatch(g, material = still) {
    const puffs = g.children.slice()
    g.clear()
    const base = cloud(),
      merged = new T.InstancedBufferGeometry()
    merged.index = base.index
    for (const name of ['position', 'normal']) merged.setAttribute(name, base.attributes[name])
    const fill = (name, size, read) =>
      merged.setAttribute(
        name,
        new T.InstancedBufferAttribute(new Float32Array(puffs.flatMap(read)), size),
      )
    fill('at', 3, (o) => o.position.toArray())
    fill('size', 3, (o) => o.scale.toArray())
    fill('bank', 4, (o) => o.userData.bank ?? [...o.position.toArray(), o.scale.x])
    fill('whim', 2, () => [random(), random()])
    merged.instanceCount = puffs.length
    const layer = new T.Mesh(merged, material)
    layer.frustumCulled = false
    // The runner is made after the sky, so look it up when drawing.
    layer.onBeforeRender = () => (material.uniforms.focus.value = getFocus())
    g.add(layer)
  }

  // Hand over only the banks in front of the camera. Mirrors where the shader puts them.
  const view = new T.Frustum(),
    turn = new T.Matrix4(),
    ball = new T.Sphere(),
    round = (v) => v - span * Math.floor(v / span)
  function gather(camera) {
    camera.updateMatrixWorld()
    view.setFromProjectionMatrix(
      turn.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const { visible, children } of [clouds, tradeClouds]) {
      if (!visible) continue
      const { geometry, userData } = children[0],
        lists = Object.values(geometry.attributes).filter((a) => a.isInstancedBufferAttribute)
      userData.all ??= lists.map((a) => a.array.slice())
      const banks = userData.all[2],
        count = banks.length / 4 / BANK
      let shown = ''
      for (let i = 0; i < count; i++) {
        const [x, y, z, size] = banks.subarray(i * BANK * 4)
        ball.center.set(
          round(x + wind.value.x * mood[0] + span / 2) - span / 2,
          y + 10,
          round(z + wind.value.y * mood[0] + span / 2) - span / 2,
        )
        ball.radius = size * 4.4 + 16
        shown += view.intersectsSphere(ball) ? '1' : '0'
      }
      if (shown === userData.shown) continue
      userData.shown = shown
      let n = 0
      for (let i = 0; i < count; i++)
        if (shown[i] === '1') {
          lists.forEach(({ array, itemSize }, k) => {
            const step = itemSize * BANK
            array.set(userData.all[k].subarray(i * step, (i + 1) * step), n * step)
          })
          n++
        }
      for (const list of lists) list.needsUpdate = true
      geometry.instanceCount = n * BANK
    }
  }

  // A broad heap with smaller puffs boiling off the top and a trail downwind.
  const BANK = 15
  function puffs(g, x, y, z, size, tall) {
    const bank = [x, y, z, size]
    const put = (dx, dy, dz, w, h, d) => {
      const o = new T.Object3D()
      o.position.set(x + dx * size, y + dy, z + dz * size)
      o.scale.set(w * size, h, d * size)
      o.userData.bank = bank
      g.add(o)
    }
    for (let j = 0; j < 5; j++) {
      const t = (j - 2) / 2,
        h = tall * (1 - 0.55 * t * t) * (0.7 + 0.4 * random())
      const w = (1 - 0.4 * t * t) * (0.85 + 0.35 * random())
      put(t * 1.9, h * 0.34, (random() - 0.5) * 0.8, w, h, w * 0.9)
    }
    for (let j = 0; j < 7; j++) {
      const t = random() * 2 - 1,
        r = 0.34 + 0.3 * random()
      const lift = tall * (0.62 + 0.5 * random()) * (1 - 0.7 * t * t)
      put(t * 1.7, lift, (random() - 0.5) * 1.1, r, r * tall * 0.95, r)
    }
    const tail = random() < 0.5 ? -1 : 1
    for (let j = 0; j < 3; j++) {
      const r = 0.42 - 0.1 * j
      put(tail * (2.5 + j * 0.62), tall * 0.1, (random() - 0.5) * 0.7, r * 1.3, r * tall * 0.5, r)
    }
  }

  // Each clearing is a box on the map and the distance to keep from it.
  const clouds = group(scene)
  for (let i = 0; i < 60; i++) {
    const x = (random() - 0.5) * span,
      z = (random() - 0.5) * span
    puffs(clouds, x, 116 + random() * 40, z, 13 + random() * 14, 12 + random() * 14)
  }
  cloudBatch(
    clouds,
    cloudMaterial([
      [-38, -246, -38, -246, 95],
      [-60, -260, 195, -40, 12],
    ]),
  )

  // Keep the island cloud bank clear of the caldera and its launch line.
  const tradeClouds = group(scene)
  for (let i = 0; i < 74; i++) {
    const x = (random() - 0.5) * span,
      z = (random() - 0.5) * span
    puffs(tradeClouds, x, 126 + random() * 40, z, 11 + random() * 11, 10 + random() * 14)
  }
  cloudBatch(
    tradeClouds,
    cloudMaterial([
      [-276, -278, -276, -278, 165],
      [-520, -341, 0, -191, 10],
      [-520, 263, 0, 379, 10],
    ]),
  )

  function balloon(x, y, z, s, c) {
    const g = group(scenery, x, y, z)
    g.scale.setScalar(s)
    const gores = 12
    for (let i = 0; i < gores; i++) {
      const profile = [
        // Closed at the mouth, since nothing is drawn inside.
        [0, -2.05],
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
  // A few, well above the peaks and far apart.
  balloon(-110, 178, -300, 7, orange)
  balloon(290, 196, -70, 6.5, 0xe4574a)
  balloon(-270, 188, 150, 7, orange)
  balloon(130, 205, 290, 6.5, 0xe4574a)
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
  return { scenery, clouds, cloudBatch, tradeClouds, puffs, setClimate, gather }
}
