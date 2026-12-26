import * as T from 'three'
import { createCloth } from './cloth.js'
import { belt, core } from './figure.js'
import { fabric, flightGear } from './flight-gear.js'
import { sculptor } from './sculpt.js'

const { clamp, lerp, smoothstep } = T.MathUtils
const grey = 0x7f8c9d
// Overshoots a little before settling.
const spring = (t) => 1 + 2.70158 * (clamp(t, 0, 1) - 1) ** 3 + 1.70158 * (clamp(t, 0, 1) - 1) ** 2

// Things shown on their own, without the runner: each piece of equipment, a
// wrap on its roll, and the crate that opens when equipment is found. Draws with
// the wardrobe's renderer, so there is no second WebGL context.
export function createShowcase(gl, paint) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(28, 1, 0.1, 60)
  scene.add(new T.HemisphereLight(0xfffaff, 0xaebfe8, 2))
  for (const [x, y, z, color, power] of [
    [-3, 5, 6, 0xfff6da, 2.5],
    [4, 2, -4, 0x91dcff, 2.6],
  ]) {
    const light = new T.DirectionalLight(color, power)
    light.position.set(x, y, z)
    scene.add(light)
  }

  // Centre a model on a pivot and scale it to a radius of one.
  function stand(object, tilt = 0) {
    const pivot = new T.Group(),
      sized = new T.Group()
    const box = new T.Box3().setFromObject(object),
      middle = box.getCenter(new T.Vector3())
    const holder = new T.Group()
    holder.add(object)
    holder.position.copy(middle).negate()
    sized.add(holder)
    sized.scale.setScalar(2 / box.getSize(new T.Vector3()).length())
    sized.rotation.x = tilt
    pivot.add(sized)
    pivot.visible = false
    scene.add(pivot)
    return pivot
  }

  const gear = flightGear(new T.Group(), new T.Group(), paint)
  // On its own the wingsuit hangs from its harness like the cape seen in play.
  const outfit = new T.Group(),
    vest = new T.Mesh(makeVest(), paint.cloth)
  outfit.add(gear.suit, gear.ready, vest)
  gear.apply(null)
  gear.display('wingsuit', false)
  gear.canopy.visible = true
  gear.canopy.scale.setScalar(1)
  const models = {
    glider: stand(gear.canopy, 0.18),
    wingsuit: stand(outfit),
    roll: stand(makeRoll(), 0.1),
  }
  // Turned to show the print.
  const angles = { glider: Math.PI - 0.42, wingsuit: 0.42, roll: -0.42 }

  // A plain undersuit, so the harness and cape have shoulders to hang from.
  function makeVest() {
    const s = sculptor()
    core(s, 'base', { from: 0.98, to: 1.56, puff: 0.018, fold: 0.002, sub: 5 })
    belt(s, 'trim', 1.54, 0.05, { puff: 0.016, t: 0.026 })
    belt(s, 'trim', 0.99, 0.036, { puff: 0.022, t: 0.016 })
    return s.finish().torso
  }

  // The layers of the roll, seen from its end.
  function layers() {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d')
    x.fillStyle = '#e9e3d6'
    x.fillRect(0, 0, 128, 128)
    x.strokeStyle = '#a99f91'
    x.lineWidth = 1.6
    x.beginPath()
    for (let a = 0; a < 62; a += 0.1) {
      const r = 64 * (1 - a / 74)
      x.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a))
    }
    x.stroke()
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    return map
  }
  function makeRoll() {
    const root = new T.Group()
    const print = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.86 })
    const card = new T.MeshStandardMaterial({ color: 0xc9a57a, roughness: 0.9 })
    const ends = new T.MeshStandardMaterial({ map: layers(), roughness: 0.9 })
    const width = 2.3,
      radius = 0.36,
      length = 1.75
    const drum = new T.Mesh(new T.CylinderGeometry(radius, radius, width, 40), [print, ends, ends])
    drum.rotation.z = Math.PI / 2
    const core = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, width + 0.26, 20), card)
    core.rotation.z = Math.PI / 2
    // The sheet leaves the front of the drum, hangs, and curls at the hem.
    const sheet = new T.PlaneGeometry(width, length, 24, 32)
    const { position, uv } = sheet.attributes
    for (let i = 0; i < position.count; i++) {
      const down = 0.5 - position.getY(i) / length
      position.setY(i, -down * length)
      const x = position.getX(i)
      position.setZ(
        i,
        radius +
          0.02 +
          0.5 * down ** 4 +
          0.022 * down * Math.sin(x * 5.2 + down * 2.4) * (1 - down),
      )
      uv.setXY(i, uv.getX(i), 1 - down * 2.1)
    }
    sheet.computeVertexNormals()
    const drumUv = drum.geometry.attributes.uv
    for (let i = 0; i < drumUv.count; i++) drumUv.setXY(i, drumUv.getY(i), drumUv.getX(i) * 2)
    // A stitched hem weighs down the loose end.
    const hem = new T.Mesh(new T.CapsuleGeometry(0.024, width, 4, 10), ends)
    hem.rotation.z = Math.PI / 2
    hem.position.set(0, -length, radius + 0.52)
    const collars = [-1, 1].map((k) => {
      const collar = new T.Mesh(new T.TorusGeometry(0.165, 0.028, 8, 24), card)
      collar.rotation.y = Math.PI / 2
      collar.position.x = k * (width / 2 + 0.12)
      return collar
    })
    root.add(drum, core, new T.Mesh(sheet, print), hem, ...collars)
    root.userData.print = print
    return root
  }

  const { print } = models.roll.children[0].children[0].children[0].userData
  const rolls = new Map()
  // A wrap on its roll. With no wrap, the roll carries the outfit's own colours.
  function wrapRoll(pattern) {
    if (!pattern) {
      print.map = null
      print.color.copy(paint.shell.color)
    } else if (pattern === 'locked') {
      print.map = null
      print.color.set(grey)
    } else {
      if (!rolls.has(pattern.name)) {
        const map = fabric(pattern).clone()
        map.wrapS = map.wrapT = T.MirroredRepeatWrapping
        map.needsUpdate = true
        rolls.set(pattern.name, map)
      }
      print.map = rolls.get(pattern.name)
      print.color.set(0xffffff)
    }
    print.needsUpdate = true
  }

  // A planked supply crate with rope handles and a lid that flies off.
  const wood = createCloth()
  wood.dye(
    Object.fromEntries(
      Object.entries({
        shell: 0xd98a4a,
        trim: 0xf0eadb,
        base: 0x234f5c,
        plate: 0xf4c25a,
        light: 0x4ce0c4,
        glass: 0x14202e,
        pack: 0xa9622f,
        ear: 0x234f5c,
        skin: 0xe8b98a,
        hair: 0xc9a067,
        sole: 0x2a2a30,
        steel: 0x9aa6b4,
      }).map(([role, hex]) => [role, new T.Color(hex)]),
    ),
  )
  function makeCrate() {
    const s = sculptor()
    s.on('torso')
    s.slab('pack', [0, -0.34, 0], [1.46, 0.07, 1.0])
    for (const k of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const y = -0.275 + i * 0.185,
          role = (i + (k > 0)) % 2 ? 'shell' : 'pack'
        s.slab(role, [0, y, k * 0.5], [1.46, 0.176, 0.06], [0, 0, 0.006 * (i % 2 ? 1 : -1)], {
          bevel: 0.2,
        })
        s.slab(role, [k * 0.71, y, 0], [1.0, 0.176, 0.06], [0, Math.PI / 2, 0], { bevel: 0.2 })
      }
      for (const j of [-1, 1]) {
        s.slab('base', [k * 0.71, 0, j * 0.52], [0.13, 0.8, 0.07])
        s.slab('base', [k * 0.75, 0, j * 0.46], [0.07, 0.8, 0.13])
        for (const y of [-0.3, 0.3])
          s.ball('plate', [k * 0.71, y, j * 0.56], [0.026, 0.026, 0.016], { seg: 10, rows: 5 })
      }
      s.tube(
        'hair',
        [
          [k * 0.75, 0.12, -0.2],
          [k * 0.84, 0.02, -0.12],
          [k * 0.86, -0.02, 0],
          [k * 0.84, 0.02, 0.12],
          [k * 0.75, 0.12, 0.2],
        ],
        0.028,
      )
    }
    // A painted panel with the pine and sun.
    s.slab('trim', [0, 0, 0.545], [0.52, 0.44, 0.03])
    s.ball('plate', [0.1, 0.07, 0.562], [0.075, 0.075, 0.012], { seg: 16, rows: 6 })
    for (const [y, w] of [
      [-0.09, 0.15],
      [-0.01, 0.115],
      [0.07, 0.075],
    ])
      s.loft(
        'base',
        'y',
        [
          [y - 0.05, -0.05, 0.565, w, 0.014],
          [y + 0.07, -0.05, 0.565, 0.006, 0.01],
        ],
        { seg: 12 },
      )
    return s.finish().torso
  }
  function makeLid() {
    const s = sculptor()
    s.on('torso')
    for (let i = 0; i < 5; i++)
      s.slab(i % 2 ? 'shell' : 'pack', [0, 0, -0.44 + i * 0.22], [1.6, 0.07, 0.212], undefined, {
        bevel: 0.2,
      })
    for (const k of [-1, 1]) {
      s.slab('base', [k * 0.62, 0.05, 0], [0.13, 0.05, 1.14])
      for (const z of [-0.44, 0, 0.44])
        s.ball('plate', [k * 0.62, 0.08, z], [0.026, 0.014, 0.026], { seg: 10, rows: 5 })
    }
    return s.finish().torso
  }
  const crate = new T.Mesh(makeCrate(), wood.material),
    lid = new T.Mesh(makeLid(), wood.material)
  crate.add(lid)
  crate.visible = false
  scene.add(crate)
  // Curled paper streamers and small discs.
  const streamer = new T.PlaneGeometry(0.05, 0.19, 1, 8)
  for (let i = 0, p = streamer.attributes.position; i < p.count; i++)
    p.setZ(i, 0.03 * Math.sin(p.getY(i) * 38))
  const disc = new T.CircleGeometry(0.038, 14)
  const papers = [0xffd97a, 0xfff6e2, 0xff8a63, 0x4fd6bb].map(
    (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide }),
  )
  const confetti = Array.from({ length: 34 }, (_, i) => {
    const bit = new T.Mesh(i % 3 ? streamer : disc, papers[i % 4])
    bit.visible = false
    scene.add(bit)
    return bit
  })

  // How long the crate takes to open and hand its contents over.
  const opened = 0.8

  function frame(id, turn, width, height, reach) {
    for (const [name, model] of Object.entries(models)) model.visible = name === id
    models[id].rotation.y = angles[id] + turn
    models[id].position.y = 0
    models[id].scale.setScalar(1)
    camera.aspect = width / height
    const half = Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect)
    camera.position.set(0, 0.1, reach / half)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
  }
  function render(width, height) {
    const { width: w, height: h } = gl.domElement
    if (w !== width || h !== height) gl.setSize(width, height, false)
    gl.render(scene, camera)
  }
  function copy(target) {
    const ctx = target.getContext('2d')
    ctx.clearRect(0, 0, target.width, target.height)
    ctx.drawImage(gl.domElement, 0, 0)
  }
  function dress(id, pattern, look) {
    if (id === 'roll') wrapRoll(pattern)
    else gear.apply(pattern, look)
  }

  return {
    // Straight onto the renderer's own canvas, for the large preview.
    draw(id, { pattern, look, turn = 0, width, height, reach = 0.86 }) {
      dress(id, pattern, look)
      frame(id, turn, width, height, reach)
      render(width, height)
    },
    picture(target, id, { pattern, look, turn = 0, reach = 0.8 }) {
      const { width, height } = target
      this.draw(id, { pattern, look, turn, width, height, reach })
      copy(target)
    },
    // One frame of the reveal, `time` seconds after the crate appears.
    unveil(target, id, time, { pattern, look }) {
      const { width, height } = target
      dress(id, pattern, look)
      const out = spring((time - opened) / 0.85)
      const settle = smoothstep(time, opened, opened + 1.5)
      frame(id, (1 - settle) * 7 + 0.42 * Math.sin(time * 0.9), width, height, 0.86)
      const model = models[id]
      model.visible = time > opened
      model.position.y = lerp(-0.75, 0.06, out)
      model.scale.setScalar(Math.max(0.02, 0.94 * out))

      const gone = smoothstep(time, opened + 0.7, opened + 1.25)
      const tremble = time < opened ? smoothstep(time, 0.35, opened) : 0
      crate.visible = gone < 1
      crate.scale.setScalar(Math.max(0.01, 0.78 * spring(time / 0.36)))
      crate.position.set(0.035 * tremble * Math.sin(time * 70), -0.55 - 1.6 * gone, 0)
      crate.rotation.set(0.24, -0.5, 0.05 * tremble * Math.sin(time * 57))
      const flight = Math.max(0, time - opened)
      lid.position.set(0.7 * flight, 0.42 + 5.4 * flight - 3.6 * flight * flight, -1.6 * flight)
      lid.rotation.z = -7 * flight
      lid.visible = flight < 0.9
      confetti.forEach((bit, i) => {
        bit.visible = flight > 0 && flight < 1.4
        const a = i * 2.4,
          speed = 0.7 + (i % 5) * 0.23
        bit.position.set(
          Math.cos(a) * speed * flight * 1.3,
          -0.4 + (1.5 + (i % 7) * 0.25) * flight - 2 * flight * flight,
          Math.sin(a) * speed * flight,
        )
        bit.rotation.set(time * 5 + i, time * 7, 0)
        bit.scale.setScalar(Math.max(0.01, 1 - flight / 1.4))
      })
      render(width, height)
      copy(target)
      crate.visible = false
      for (const bit of confetti) bit.visible = false
    },
  }
}
