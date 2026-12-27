import * as T from 'three'

// The paraglider and the parachute. Both are inflated cloth hung on lines, so they share a
// way of moving: the shape is built once and the graphics card breathes, flexes and ripples
// it, taking the ends of every line along.
const { lerp } = T.MathUtils
const { sin, cos, abs, max, min, sqrt, PI } = Math
const sides = [-1, 1]

// Where the lines meet the harness, and where hands are when nobody is wearing it.
export const shoulder = (k) => [k * 0.43, 1.47, 0.02]
const palm = (k) => [k * 0.78, 1.74, -0.1]

// The mouth of the backpack, where a canopy comes from and goes back to.
const pack = [0, 1.24, 0.42]

// Places across one cell or gore, closer together near its seams where the cloth turns in.
const steps = [-1, -0.93, -0.74, -0.4, 0, 0.4, 0.74, 0.93]
// How far the cloth has turned in towards the seam, from 0 in the middle to 1.
const tuck = (u) => 1 - sqrt(max(0, 1 - u * u))
// Seams sit in their own shade.
const shade = (u) => 1 - 0.58 * abs(u) ** 5

const warps = {
  // `airOut` is how far it is out of the pack and `airFull` how full of air it is. A glider
  // fills from the middle out, with its tips hanging folded until the air reaches them.
  // Once open, tips flex, the back edge ripples, and a pulled handle draws its corner down.
  glider: `
float airFill(vec3 p){float t=min(1.,abs(p.x)/3.12);return smoothstep(t*.6,t*.6+.4,airFull);}
vec3 airWarp(vec3 p,float w){
 float empty=1.-airFill(p),far=min(1.,abs(p.x)/3.12);
 vec3 q=p;
 q.x*=mix(.1,1.,smoothstep(0.,.92,airFull));
 q.y-=empty*far*(.5+1.1*far);
 q.y+=empty*(1.-empty)*.5*sin(airTime*31.+p.x*4.+p.z*3.);
 q.z=mix(q.z,q.z*.4+.5*far,empty);
 p=mix(p,q,w);
 float t=p.x/3.12,back=smoothstep(-.5,1.2,p.z);
 float pull=airPull.x*(1.-smoothstep(-.75,-.05,t))+airPull.y*smoothstep(.05,.75,t);
 p.y+=w*t*t*(.3*airPull.z+.05*airPull.w*sin(airTime*1.9+t*1.4));
 p.y-=w*back*back*.46*pull;
 p.z-=w*back*.14*pull;
 p.y+=w*back*airPull.w*.022*sin(airTime*12.-p.z*4.+p.x*3.7);
 return p;
}
float airSwell(vec3 p){return .024*sin(airTime*2.7+floor((p.x+3.12)/.48)*2.1-p.z*1.5);}`,
  // A parachute streams out as a pleated tube, then fills from its crown down to the hem.
  // Once open, the whole bell opens and closes a little as air spills round its hem.
  dome: `
float airFill(vec3 p){float low=1.-smoothstep(3.7,5.7,p.y);return smoothstep(low*.5,low*.5+.5,airFull);}
vec3 airWarp(vec3 p,float w){
 float low=1.-smoothstep(3.7,5.7,p.y),turn=atan(p.z,p.x),empty=1.-airFill(p);
 vec3 q=p;
 q.xz*=mix(1.,.12+.05*low,empty)*(1.+empty*.35*cos(turn*12.)+empty*(1.-empty)*.5*sin(airTime*27.+turn*4.));
 q.y-=empty*low*.75;
 p=mix(p,q,w);
 float beat=sin(airTime*3.1);
 p.xz*=1.+w*low*(airPull.w*(.034*beat+.014*sin(airTime*6.7+turn*3.))+.1*airPull.z);
 p.y+=w*airPull.w*((1.-low)*.05*cos(airTime*3.1)+low*.03*sin(airTime*8.3+turn*5.));
 return p;
}
float airSwell(vec3 p){return .02*sin(airTime*4.3+atan(p.z,p.x)*6.);}`,
}

// Cloth or line that moves with one of the canopies.
function air(kind, uniforms, line, options) {
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.84,
    vertexColors: !line,
    ...options,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      `uniform float airTime,airOut,airFull;\nuniform vec3 airPack;\nuniform vec4 airPull;\nuniform vec3 airPins[4];\n${line ? 'attribute vec2 airHeld;' : 'attribute vec2 airSeam;varying vec2 vSeam;'}\n${warps[kind]}\nvec3 airFrom(vec3 p){return mix(airPack,p,airOut);}\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        line
          ? `vec3 transformed=airHeld.y<0.?airFrom(airWarp(position,airHeld.x)):position+airPins[int(airHeld.y+.5)];`
          : `vec3 transformed=airFrom(airWarp(position,1.)+normal*(airSwell(position)*color.r*airPull.w-.15*(1.-airFill(position))));vSeam=airSeam;`,
      )
    if (line) return
    // The cloth puckers where it's gathered into each seam, and thread runs down both sides.
    // Seen from inside it's in shade, but the sky still glows through it.
    shader.fragmentShader =
      'varying vec2 vSeam;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 if(!gl_FrontFacing)diffuseColor.rgb*=.66;
 float seamWide=fwidth(vSeam.x),seamLong=fwidth(vSeam.y);
 float pucker=sin(vSeam.y*46.+sin(vSeam.y*13.)*1.6)*exp(-vSeam.x*17.);
 diffuseColor.rgb*=1.+.3*pucker*(1.-smoothstep(.02,.06,seamLong));
 float thread=1.-smoothstep(.0055,.0055+seamWide*1.3,abs(vSeam.x-.05));
 float gap=abs(fract(vSeam.y*13.)-.5);
 thread*=mix(1.-smoothstep(.3,.3+seamLong*16.,gap),.6,smoothstep(.02,.05,seamLong));
 thread*=min(1.,.011/seamWide);
 float pale=step(.3,dot(diffuseColor.rgb,vec3(.3,.6,.1)));
 diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*1.5+.13,diffuseColor.rgb*.5,pale),thread*.85);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
 float airUnder=1.-smoothstep(-.5,.25,inverseTransformDirection(normal,viewMatrix).y);
 totalEmissiveRadiance+=diffuseColor.rgb*(.05+.2*airUnder);`,
        )
  }
  material.customProgramCacheKey = () => 'air' + kind + !!line
  return material
}

// Lines drawn as one thin mesh. Each is [from, to, radius, end radius]. An end is a place,
// how far it moves with the canopy, and which pin holds it if it's tied to the runner.
function rig(geometry, lines) {
  const points = [],
    normals = [],
    held = [],
    index = [],
    along = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    n = new T.Vector3()
  for (const [from, to, radius, far = radius] of lines) {
    along.fromArray(to.at).sub(n.fromArray(from.at)).normalize()
    u.set(along.z, 0, -along.x)
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
    u.normalize()
    v.crossVectors(along, u)
    const start = points.length / 3
    for (const [end, r] of [
      [from, radius],
      [to, far],
    ])
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2
        n.copy(u).multiplyScalar(cos(a)).addScaledVector(v, sin(a))
        normals.push(n.x, n.y, n.z)
        n.multiplyScalar(r)
        const at = end.pin === undefined ? end.at : [0, 0, 0]
        points.push(at[0] + n.x, at[1] + n.y, at[2] + n.z)
        held.push(end.moves ?? 0, end.pin ?? -1)
      }
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5
      index.push(start + i, start + j, start + i + 5, start + j, start + j + 5, start + i + 5)
    }
  }
  // Which way each handle is pulled, left then right.
  geometry.userData.aim = lines.aim
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setAttribute('airHeld', new T.Float32BufferAttribute(held, 2))
  geometry.setIndex(index)
}

const place = (at, moves = 1) => ({ at, moves })
const between = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
const middle = (list) => [0, 1, 2].map((i) => list.reduce((sum, p) => sum + p[i], 0) / list.length)

// Webbing from the shoulders to where the lines gather, clear of the helmet.
const gather = (k, z) => [k * 0.62, 2.14, z]
function risers(lines) {
  for (const k of sides) {
    const pin = k < 0 ? 0 : 1
    for (const z of [-0.1, 0.1]) {
      const top = gather(k, z)
      lines.push([{ at: shoulder(k), pin }, place(top, 0), 0.026, 0.02])
      lines.push([place(top, 0), place([top[0] * 1.02, top[1] + 0.09, z], 0), 0.034, 0.022])
    }
  }
}
// From a pinned hand to a handful of places on the canopy, through one join.
function steering(lines, k, ends, t) {
  const from = palm(k),
    join = between(from, middle(ends), t)
  lines.aim ??= []
  lines.aim.push(new T.Vector3(...join))
  lines.push([{ at: from, pin: k < 0 ? 2 : 3 }, place(join, t), 0.013, 0.01])
  for (const end of ends) lines.push([place(join, t), place(end), 0.008])
}

// Give each list of faces its own material.
export function paintGroups(geometry, groups) {
  let start = 0
  geometry.setIndex(groups.flat())
  geometry.clearGroups()
  groups.forEach((faces, i) => {
    if (faces.length) geometry.addGroup(start, faces.length, i)
    start += faces.length
  })
}

const CELLS = 13,
  WIDE = 0.48,
  SPAN = (CELLS / 2) * WIDE,
  CHORD = 2.3
// Round one cell from the bottom of its back lip, over the top to the nose, and back
// underneath. The back is nearly as thick as the front, so it has depth from behind.
const ring = [
  ...[0.95, 0.985, 1, 0.985, 0.95, 0.89, 0.8, 0.68, 0.54, 0.4, 0.28, 0.18, 0.1, 0.045, 0.012].map(
    (c, i) => [c, i < 2 ? -1 : 1],
  ),
  ...[0, 0.012, 0.045, 0.1, 0.18, 0.32, 0.5, 0.68, 0.82].map((c) => [c, -1]),
]
const NOSE = 15
function thickness(c, side) {
  const front = side > 0 ? 0.31 : 0.2,
    back = side > 0 ? 0.21 : 0.17
  if (c < 0.2) return front * sqrt(1 - (1 - c / 0.2) ** 2)
  if (c > 0.88) return back * sqrt(max(0, 1 - ((c - 0.88) / 0.12) ** 2))
  return lerp(front, back, (c - 0.2) / 0.68)
}
// How far each point is round the outside from the back lip to the nose, for the print.
const run = ring.map(([c, side]) => [c * CHORD, side * thickness(c, side)])
const travelled = run.map((_, j) => {
  let sum = 0
  for (let i = 1; i <= min(j, NOSE); i++)
    sum += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1])
  return sum
})
const printed = ring.map(([c], j) => (j <= NOSE ? travelled[j] / travelled[NOSE] : 1 - c))

// Where a point of the glider sits. `x` runs along the span, `u` across its cell, `c` from
// nose to tail, and `h` up from the middle.
function wingPoint(x, u, c, h, { arch, sweep, scallop, taper }) {
  const t = abs(x) / SPAN,
    cell = Math.round(x / WIDE - u * 0.45),
    slim = 1 - 0.3 * t ** 3
  // Pull the cloth in towards the middle of the cell at its seams.
  const spine = min(0.87, max(0.13, c)),
    dz = (spine - c) * CHORD,
    far = Math.hypot(dz, h) || 1,
    inward = min(0.17 * tuck(u), far * 0.75) / far
  h = h * (1 - inward) * slim
  let z = c * CHORD + dz * inward
  z = (z - CHORD / 2) * (1 + taper * t - 0.2 * t ** 4)
  z += t * t * sweep + (cell % 2 ? scallop : 0) * max(0, c - 0.6) * 2.5
  h += 0.14 * sin(PI * min(1, c) ** 0.8)
  const lean = -Math.atan(2 * x * arch)
  return [x - sin(lean) * h, 5.5 - x * x * arch + cos(lean) * h, z]
}
function wingSkin() {
  const geometry = new T.BufferGeometry(),
    columns = CELLS * steps.length + 1,
    around = ring.length,
    groups = [[], [], [], []]
  for (let i = 0; i < columns - 1; i++) {
    const cell = abs(Math.floor(i / steps.length) - 6),
      tone = cell === 4 ? 1 : cell > 4 ? 2 : 0
    for (let j = 0; j < around; j++) {
      const a = i * around + j,
        b = i * around + ((j + 1) % around)
      // The nose is open underneath, where the air goes in.
      groups[j >= NOSE && j < NOSE + 3 ? 3 : tone].push(a, b, a + around, b, b + around, a + around)
    }
  }
  for (const [start, flip] of [
    [0, false],
    [(columns - 1) * around, true],
  ])
    for (let j = 1; j < around - 1; j++)
      groups[2].push(
        ...(flip ? [start, start + j, start + j + 1] : [start, start + j + 1, start + j]),
      )
  for (const [name, size] of [
    ['position', 3],
    ['uv', 2],
    ['color', 3],
    ['airSeam', 2],
  ])
    geometry.setAttribute(
      name,
      new T.Float32BufferAttribute(new Float32Array(columns * around * size), size),
    )
  paintGroups(geometry, groups)
  return geometry
}
function shapeWing(geometry, lines, cut) {
  const { position, uv, color, airSeam } = geometry.attributes,
    columns = CELLS * steps.length + 1,
    around = ring.length
  for (let i = 0; i < columns; i++) {
    const cell = min(CELLS - 1, Math.floor(i / steps.length)),
      u = i === columns - 1 ? 1 : steps[i % steps.length],
      x = (cell - 6 + u / 2) * WIDE
    for (const [j, [c, side]] of ring.entries()) {
      const mouth = j > NOSE && j < NOSE + 3 ? 0.075 * (1 - u ** 4) : 0
      position.setXYZ(
        i * around + j,
        ...wingPoint(x, u, c + mouth, side * thickness(c, side) * (1 - mouth * 3), cut),
      )
      uv.setXY(i * around + j, 0.5 + x / (SPAN * 2), printed[j])
      airSeam.setXY(
        i * around + j,
        ((1 - abs(u)) * WIDE) / 2,
        j <= NOSE ? travelled[j] : c * CHORD + 9,
      )
      const tone = shade(u) * (mouth ? 0.3 : 1)
      color.setXYZ(i * around + j, tone, tone, tone)
    }
  }
  position.needsUpdate = uv.needsUpdate = color.needsUpdate = airSeam.needsUpdate = true
  geometry.computeVertexNormals()

  // Lines run from the seams under the wing, joining in pairs on the way down.
  const all = [],
    seam = (k, rib, c) =>
      wingPoint(k * (rib + 0.5) * WIDE, k, c, c > 0.9 ? 0 : -thickness(c, -1), cut)
  risers(all)
  for (const k of sides) {
    for (const [c, z] of [
      [0.12, -0.1],
      [0.42, -0.1],
      [0.74, 0.1],
    ])
      for (const pair of [
        [0, 1],
        [2, 3],
        [4, 5],
      ]) {
        const ends = pair.map((rib) => seam(k, rib, c)),
          from = gather(k, z).map((v, i) => (i === 1 ? v + 0.08 : v)),
          join = between(from, middle(ends), 0.66)
        all.push([place(from, 0), place(join, 0.6), 0.011])
        for (const end of ends) all.push([place(join, 0.6), place(end), 0.007])
      }
    steering(
      all,
      k,
      [2, 3, 4, 5].map((rib) => seam(k, rib, 0.97)),
      0.72,
    )
  }
  rig(lines, all)
}

// One panel faces straight back, so the middle of a wrap never lands on a seam.
const GORES = 12
// A round canopy from above: `a` is the way round and `t` runs from the crown to the hem,
// which turns back in underneath.
function domePoint(a, u, t, lift = 0) {
  const b = t * 1.76,
    full = 0.36 * t ** 0.8,
    out = 2.8 + lift - full * tuck(u) * 0.95,
    r = out * sin(b) * (1 - 0.05 * t ** 6)
  // Lines hold the hem down at the seams, and it lifts between them.
  const y = 3.98 + (1.86 + lift - full * tuck(u) * 0.5) * cos(b) + 0.2 * (1 - u * u) * t ** 9
  return [-cos(a) * r, y, sin(a) * r]
}
function domeSkin() {
  const geometry = new T.BufferGeometry(),
    points = [],
    uvs = [],
    colors = [],
    seams = [],
    groups = [[], [], [], []],
    columns = GORES * steps.length + 1
  const at = (i) => {
    const gore = Math.floor(i / steps.length),
      u = steps[i % steps.length]
    return [((gore + u / 2) / GORES) * PI * 2, u]
  }
  function sheet(from, to, rows, group, lift = 0) {
    const start = points.length / 3
    for (let i = 0; i < columns; i++) {
      const [a, u] = at(i)
      // The art spans the back half once and comes round again in reverse, so its two ends
      // always meet and nothing is stretched right round.
      const way = abs(a / PI),
        across = way > 1 ? 2 - way : way
      for (let j = 0; j <= rows; j++) {
        const t = lerp(from, to, j / rows)
        points.push(...domePoint(a, u, t, lift))
        uvs.push(across, 1 - min(1, max(0, (t - CROWN) / (1 - CROWN))))
        seams.push(((1 - abs(u)) * PI * 2.8 * sin(t * 1.76)) / GORES, t * 4.2)
        const tone = lerp(1, shade(u), min(1, t * 1.6)) * (1 - 0.35 * (t > 0.96))
        colors.push(tone, tone, tone)
        if (i < columns - 1 && j < rows) {
          const p = start + i * (rows + 1) + j,
            q = p + rows + 1
          group(i).push(p, p + 1, q, p + 1, q + 1, q)
        }
      }
    }
  }
  const CROWN = 0.2
  sheet(0.16, 0.96, 12, (i) => groups[Math.floor(i / steps.length) % 2])
  // A bound hem, and a cap that stands clear of the vent at the top.
  sheet(0.945, 1, 2, () => groups[2], 0.025)
  sheet(0.002, CROWN + 0.02, 3, () => groups[3], 0.07)
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('airSeam', new T.Float32BufferAttribute(seams, 2))
  paintGroups(geometry, groups)
  geometry.computeVertexNormals()
  return geometry
}
function domeLines(geometry) {
  const all = []
  risers(all)
  const hem = Array.from({ length: GORES }, (_, i) => domePoint(((i + 0.5) / GORES) * PI * 2, 1, 1))
  hem.forEach((end) => {
    const k = Math.sign(end[0]),
      from = gather(k, end[2] < 0 ? -0.1 : 0.1).map((v, n) => (n === 1 ? v + 0.08 : v))
    all.push([place(from, 0), place(end), 0.012, 0.009])
  })
  for (const k of sides)
    steering(
      all,
      k,
      hem.filter(([x, , z]) => x * k > 0.1 && z > 0.1),
      0.5,
    )
  rig(geometry, all)
}

// A padded bar on a loop of webbing, held in the palm. It's drawn as part of the forearm.
function handle() {
  const root = new T.Group()
  const bar = new T.CapsuleGeometry(0.027, 0.17, 4, 10).rotateX(PI / 2)
  const loop = new T.TubeGeometry(
    new T.CatmullRomCurve3(
      [
        [0, 0, -0.1],
        [0, -0.05, -0.108],
        [0, -0.13, -0.05],
        [0, -0.165, 0],
        [0, -0.13, 0.05],
        [0, -0.05, 0.108],
        [0, 0, 0.1],
      ].map((p) => new T.Vector3(...p)),
    ),
    18,
    0.012,
    6,
  )
  return { root, bar, loop, apex: new T.Vector3(0, -0.165, 0) }
}

export function createCanopies({ paint, chest, limbs, runner }) {
  const canopy = new T.Group(),
    dome = new T.Group()
  runner.add(canopy, dome)
  canopy.visible = dome.visible = false
  // Colours are shared with the outfit, so they change with it.
  const uniforms = {
    airTime: { value: 0 },
    // Left and right handle, how far the lift spreads it, and how much it stirs.
    airOut: { value: 1 },
    airFull: { value: 1 },
    airPack: { value: new T.Vector3(...pack) },
    airPull: { value: new T.Vector4(0, 0, 0, 0) },
    airPins: {
      value: [...sides.map(shoulder), ...sides.map(palm)].map((p) => new T.Vector3(...p)),
    },
  }
  const edge = new T.Color(),
    cord = new T.Color(0x2a3442)
  function materials(kind, tones) {
    const own = [...tones.map((role) => paint[role].color), edge, new T.Color(0x0c1118)]
    const [a, b, c, trim, dark] = own.map((color) => {
      const material = air(kind, uniforms)
      material.color = color
      return material
    })
    const print = air(kind, uniforms),
      line = air(kind, uniforms, true)
    line.color = cord
    return { plain: [a, b, c], trim, dark, print, line }
  }
  const wing = materials('glider', ['shell', 'plate', 'base']),
    bell = materials('dome', ['shell', 'plate', 'base'])
  const add = (parent, geometry, material) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.frustumCulled = false
    parent.add(mesh)
    return mesh
  }
  const sail = add(canopy, wingSkin(), []),
    lines = add(canopy, new T.BufferGeometry(), wing.line)
  const parachute = add(dome, domeSkin(), [])
  const domeRig = add(dome, new T.BufferGeometry(), bell.line)
  domeLines(domeRig.geometry)

  // Held by the runner when there is one, or left hanging when shown alone.
  const strap = new T.MeshStandardMaterial({ roughness: 0.8 })
  strap.color = cord
  const grips = sides.map((k, i) => {
    const { root, bar, loop, apex } = handle()
    root.add(new T.Mesh(bar, paint.shell), new T.Mesh(loop, strap))
    const hand = limbs[i]?.fore
    if (hand) {
      root.position.set(-k * 0.012, -0.372, 0)
      root.visible = false
      hand.add(root)
    } else {
      root.rotation.z = PI
      root.position.set(...palm(k))
      root.position.y -= 0.165
      canopy.add(root)
    }
    return { root, apex, hand }
  })

  const at = new T.Vector3()
  // Tie the lines to the harness and hands, wherever they are now. Handles are let go of
  // when the canopy is packed away, and follow it into the backpack.
  function tie(gripped = true) {
    const shown = canopy.visible ? canopy : dome.visible ? dome : null
    for (const { root, hand } of grips) if (hand) root.visible = !!shown && gripped
    if (!shown || !limbs.length) return
    shown.updateWorldMatrix(true, false)
    chest.updateWorldMatrix(true, false)
    shown.worldToLocal(uniforms.airPack.value.copy(chest.localToWorld(at.set(...pack))))
    sides.forEach((k, i) => {
      const { root, apex } = grips[i],
        [ring, hand] = [uniforms.airPins.value[i], uniforms.airPins.value[i + 2]]
      shown.worldToLocal(ring.copy(chest.localToWorld(at.set(...shoulder(k)))))
      if (!gripped) {
        hand.copy(uniforms.airPack.value)
        return
      }
      // Turn the handle in the fist so its loop runs straight up the line.
      const cords = shown === dome ? domeRig : lines
      grips[i].hand.updateWorldMatrix(true, false)
      grips[i].hand.worldToLocal(shown.localToWorld(at.copy(cords.geometry.userData.aim[i])))
      root.rotation.z = Math.atan2(at.x - root.position.x, root.position.y - at.y)
      root.updateWorldMatrix(false, false)
      shown.worldToLocal(hand.copy(root.localToWorld(at.copy(apex))))
    })
  }
  function stir(time, left, right, load, amount, out = 1, full = 1) {
    uniforms.airOut.value = out
    uniforms.airFull.value = full
    uniforms.airTime.value = time % 1000
    uniforms.airPull.value.set(left, right, load, amount)
  }
  function dress(map, color) {
    for (const { print } of [wing, bell]) {
      if (!print.map !== !map) print.needsUpdate = true
      print.map = map
    }
    edge.set(color ?? 0xffffff)
    if (!color) edge.copy(paint.trim.color)
    sail.material = map
      ? [wing.print, wing.print, wing.print, wing.dark]
      : [...wing.plain, wing.dark]
    const [a, b, c] = bell.plain
    parachute.material = map ? [bell.print, bell.print, bell.trim, bell.trim] : [a, b, c, bell.trim]
  }
  return {
    canopy,
    dome,
    tie,
    stir,
    dress,
    shape: (cut) => shapeWing(sail.geometry, lines.geometry, cut),
  }
}
