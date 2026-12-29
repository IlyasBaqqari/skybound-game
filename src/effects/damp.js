import * as T from 'three'
import { SOAK } from '../cosmetics/cloth.js'
import { bones, pivots } from '../cosmetics/sculpt.js'

const { smoothstep, lerp } = T.MathUtils

// Marks on the ground at once, and how long a footprint takes to dry, in seconds.
const MARKS = 180,
  PRINT_LIFE = 13,
  SPOT_LIFE = 8
// How long their clothes take to dry, and the water to leave their hard parts, and their
// boots to stop leaving prints.
const DRYING = 28,
  BEADS = 12,
  BOOTS = 9

const vertexShader = `#include <common>
#include <fog_pars_vertex>
attribute vec4 mark;
uniform float now;
varying vec2 c;
varying float dry;
flat varying float strength,kind;
void main(){
 c=position.xy*2.;
 dry=clamp((now-mark.x)/mark.y,0.,1.);
 strength=mark.z;
 kind=mark.w;
 vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(position,1.);
 // Dried marks fold away to nothing.
 gl_Position=dry<1.?projectionMatrix*mvPosition:vec4(2.,2.,2.,1.);
 #include <fog_vertex>
}`
const fragmentShader = `#include <common>
#include <fog_pars_fragment>
uniform sampler2D sole;
varying vec2 c;
varying float dry;
flat varying float strength,kind;
void main(){
 // The sole of a right boot, flipped for a left one, or a small round spot.
 float wet;
 if(kind<.4)wet=texture2D(sole,vec2(kind<.2?c.x:-c.x,c.y)*.5+.5).a;
 else wet=1.-smoothstep(.7,.95,length(c)*(1.+.12*sin(atan(c.y,c.x)*3.+kind*9.)));
 // It dries unevenly, in patches.
 float patchy=.5+.28*sin(c.x*5.+strength*40.+kind*9.)+.22*sin(c.y*8.+c.x*3.);
 wet*=smoothstep(dry*1.25-.3,dry*1.25,patchy+.02);
 float shade=wet*strength*(1.-dry*dry);
 if(shade<.01)discard;
 gl_FragColor=vec4(.025,.05,.07,shade);
 #ifdef USE_FOG
  gl_FragColor.a*=exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
 #endif
}`

// The patch of ground a boot's picture covers, in metres, centred on its ankle.
const WIDE = 0.34,
  LONG = 0.6,
  AHEAD = 0.05

// Everything an outfit has touching the ground under its right foot, drawn from below.
function drawSole(canvas, geometry) {
  const { width, height } = canvas,
    ctx = canvas.getContext('2d'),
    { position, skinIndex } = geometry.attributes,
    { index } = geometry,
    foot = bones.indexOf('foot1'),
    [x0, , z0] = pivots.foot1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, width, height)
  ctx.beginPath()
  for (let i = 0; i < index.count; i += 3) {
    const at = [0, 1, 2].map((j) => index.getX(i + j))
    if (at.some((n) => position.getY(n) > 0.05 || skinIndex.getX(n) !== foot)) continue
    at.forEach((n, j) => {
      const x = ((position.getX(n) - x0) / WIDE + 0.5) * width,
        y = ((position.getZ(n) - z0 + AHEAD) / LONG + 0.5) * height
      if (j) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.closePath()
  }
  ctx.fill()
  ctx.lineWidth = 1
  ctx.stroke()
  // The grooves of the tread stay dry.
  ctx.globalCompositeOperation = 'destination-out'
  ctx.lineWidth = height * 0.014
  for (const at of [0.27, 0.33, 0.39, 0.45, 0.66, 0.72]) {
    ctx.beginPath()
    ctx.moveTo(0, height * (at + 0.02))
    ctx.quadraticCurveTo(width / 2, height * (at - 0.02), width, height * (at + 0.02))
    ctx.stroke()
  }
}

// A coarse map of the resting figure. Every cell follows the joint it belongs to, so it
// knows for itself whether it's under the water.
const CELLS = [12, 20, 9]
const from = SOAK.from.map(Number),
  size = SOAK.size.map(Number)
function jointAt(x, y) {
  const k = x < 0 ? -1 : 1,
    wide = Math.abs(x)
  if (y > 1.36) return 'head'
  if (wide > 0.33 && y > 0.45) return (y > 0.99 ? 'arm' : 'fore') + k
  if (y > 0.72) return 'torso'
  return (y > 0.4 ? 'leg' : y > 0.17 ? 'shin' : 'foot') + k
}
function createMap(skeleton) {
  const [w, h, d] = CELLS,
    data = new Uint8Array(w * h * d * 2),
    map = new T.Data3DTexture(data, w, h, d)
  map.format = T.RGFormat
  map.minFilter = map.magFilter = T.LinearFilter
  const total = w * h * d,
    // How wet the cloth in each cell is, and the hard parts.
    cloth = new Float32Array(total),
    film = new Float32Array(total),
    owner = new Uint8Array(total),
    local = new Float32Array(total * 3)
  for (let i = 0; i < total; i++) {
    const cell = [i % w, Math.floor(i / w) % h, Math.floor(i / w / h)],
      p = cell.map((n, j) => from[j] + ((n + 0.5) / CELLS[j]) * size[j]),
      name = jointAt(p[0], p[1])
    owner[i] = bones.indexOf(name)
    p.forEach((v, j) => (local[i * 3 + j] = v - pivots[name][j]))
  }
  const rows = bones.map(() => [0, 0, 0, 0])
  // Soak whatever is below `level`, and dry the rest. Gives how wet the wettest cell is.
  function step(level, soaking, drying, clearing) {
    let most = 0
    skeleton.bones.forEach(({ matrixWorld: { elements: e } }, i) => {
      const row = rows[i]
      row[0] = e[1]
      row[1] = e[5]
      row[2] = e[9]
      row[3] = e[13]
    })
    for (let i = 0; i < total; i++) {
      const row = rows[owner[i]],
        y = row[0] * local[i * 3] + row[1] * local[i * 3 + 1] + row[2] * local[i * 3 + 2] + row[3]
      if (y < level) {
        cloth[i] += (1 - cloth[i]) * soaking
        film[i] += (1 - film[i]) * soaking
      } else {
        cloth[i] = Math.max(0, cloth[i] - drying)
        film[i] = Math.max(0, film[i] - clearing)
      }
      most = Math.max(most, cloth[i], film[i])
      data[i * 2] = cloth[i] * 255
      data[i * 2 + 1] = film[i] * 255
    }
    map.needsUpdate = true
    return most
  }
  // How wet the cloth round a point on the resting figure is.
  function wetness(point) {
    const [x, y, z] = point.map((v, j) =>
      T.MathUtils.clamp(Math.floor(((v - from[j]) / size[j]) * CELLS[j]), 0, CELLS[j] - 1),
    )
    return cloth[x + w * (y + h * z)]
  }
  function clear() {
    cloth.fill(0)
    film.fill(0)
    data.fill(0)
    map.needsUpdate = true
  }
  return { map, step, wetness, clear }
}

// Water stays with the runner for a while. Their clothes darken and their armour shines
// wherever it went under, they drip, and they leave wet prints until their boots dry.
export function createDamp({ scene, spray, avatar, pos, player, fieldFloor, surface, water }) {
  const { limbs, soak, suit } = avatar
  const shape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  // The shader wants the flat square's own two sides.
  const marks = new T.InstancedBufferAttribute(new Float32Array(MARKS * 4).fill(-99), 4)
  shape.setAttribute('mark', marks)
  const wet = createMap(suit.skeleton)
  soak.map.value = wet.map
  const time = { value: 0 }
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 160
  const sole = new T.CanvasTexture(canvas)
  let drawn = null
  const material = new T.ShaderMaterial({
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), now: time, sole: { value: sole } },
    vertexShader: vertexShader.replace('position.xy*2.', 'vec2(position.x,-position.z)*2.'),
    fragmentShader,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    fog: true,
  })
  const mesh = new T.InstancedMesh(shape, material, MARKS)
  mesh.frustumCulled = false
  mesh.visible = false
  scene.add(mesh)

  const at = new T.Vector3(),
    up = new T.Vector3(),
    flat = new T.Quaternion(),
    spin = new T.Quaternion(),
    scale = new T.Vector3(),
    place = new T.Matrix4(),
    sky = new T.Vector3(0, 1, 0),
    way = new T.Vector3(),
    last = new T.Vector3()
  let next = 0,
    newest = -99,
    // How wet the wettest part of them is, how long they've been out, and their boots.
    level = 0,
    out = 0,
    boots = 0,
    due = 0
  const down = [false, false]

  function mark(x, z, yaw, wide, long, life, strength, kind) {
    const { ground } = player
    if (!ground) return
    at.set(x, pos.y, z)
    up.copy(sky)
    if (ground === fieldFloor) {
      if (water.wet(x, z)) return
      const { height } = surface,
        e = 0.25
      at.y = height(x, z)
      up.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e))
      up.normalize()
    }
    at.addScaledVector(up, 0.02)
    flat.setFromUnitVectors(sky, up).multiply(spin.setFromAxisAngle(sky, yaw))
    mesh.setMatrixAt(next, place.compose(at, flat, scale.set(wide, 1, long)))
    marks.setXYZW(next, time.value, life, strength, kind)
    // Only send what changed.
    mesh.instanceMatrix.addUpdateRange(next * 16, 16)
    marks.addUpdateRange(next * 4, 4)
    mesh.instanceMatrix.needsUpdate = marks.needsUpdate = true
    next = (next + 1) % MARKS
    newest = time.value
  }
  // The boot leaves its own shape just where it came down.
  function print(k, foot) {
    way.set(0, 0, -1).transformDirection(foot.matrixWorld)
    const flat = Math.hypot(way.x, way.z) || 1,
      { x, z } = at
    mark(
      x + (way.x / flat) * AHEAD,
      z + (way.z / flat) * AHEAD,
      Math.atan2(-way.x, -way.z),
      WIDE,
      LONG,
      PRINT_LIFE * (0.6 + 0.4 * boots),
      0.42 * smoothstep(boots, 0, 0.5),
      k > 0 ? 0.1 : 0.3,
    )
    boots *= 0.94
  }
  // The odd drop falls from a hand or a hem.
  function drip() {
    if (!player.ground) return
    const { fore, shin, k } = limbs[Math.random() < 0.5 ? 0 : 1],
      part = Math.random() < 0.4 ? shin : fore
    // Only from somewhere that got wet.
    if (wet.wetness([k * (part === fore ? 0.415 : 0.165), part === fore ? 0.75 : 0.35, 0]) < 0.3)
      return
    part.localToWorld(at.set(0, part === fore ? -0.28 : 0, 0))
    const { x, y, z } = at
    if (y - pos.y < 0.12) return
    spray.drip(x, pos.y, z, y - pos.y, player.vx * 0.3, player.vz * 0.3)
    const wide = 0.035 + 0.035 * Math.random()
    mark(x, z, Math.random() * 6, wide, wide, SPOT_LIFE, 0.26, 0.6 + 0.4 * Math.random())
  }
  function clear() {
    level = boots = 0
    soak.any.value = 0
    wet.clear()
    marks.array.fill(-99)
    marks.clearUpdateRanges()
    marks.needsUpdate = true
    newest = -99
  }

  function step(dt) {
    time.value += dt
    // Cut the boot's shape as soon as an outfit goes on. Leaving it to the first print would
    // stall that stride.
    if (drawn !== suit.geometry) {
      drawn = suit.geometry
      drawSole(canvas, drawn)
      sole.needsUpdate = true
    }
    // A portal or a restart leaves the water behind.
    if (last.distanceToSquared(pos) > 100) clear()
    last.copy(pos)
    const { swimming, ground } = player,
      depth = water.wet(pos.x, pos.z) ? water.waterAt(pos.x, pos.z) - pos.y : 0,
      wading = ground === fieldFloor && depth > 0.03
    if (level > 0 || depth > 0) {
      const speed = Math.hypot(player.vx, player.vz)
      // Running shakes and blows the beads off armour first.
      level = wet.step(
        depth > 0 ? pos.y + depth : -Infinity,
        1 - Math.exp(-14 * dt),
        (dt / DRYING) * (1 + speed * 0.02),
        (dt / BEADS) * (1 + speed * 0.05),
      )
      soak.any.value = level
    }
    if (swimming || wading) {
      boots = 1
      due = out = 0
    } else if (level > 0) {
      out += dt
      boots = Math.max(0, boots - dt / (BOOTS + 8 * level))
      // A few drops at first, then only the odd one.
      due += dt * lerp(0.5, 5, 1 - smoothstep(out, 0, 8)) * smoothstep(level, 0.15, 0.4)
      while (due > 1) {
        due -= 1
        if (!player.crash) drip()
      }
    }

    // A print for each boot as it comes down.
    if (boots > 0.04 && ground && !wading)
      limbs.forEach(({ foot, k }, i) => {
        foot.getWorldPosition(at)
        // It has to lift clear before it can print again.
        const high = at.y - pos.y
        if (!down[i] && high < 0.2) print(k, foot)
        down[i] = high < (down[i] ? 0.27 : 0.2)
      })
    else down.fill(false)
    mesh.visible = time.value - newest < PRINT_LIFE
  }
  return { step, clear }
}
