import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { fabric, flightGear } from './flight-gear.js'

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
  // On its own the wingsuit needs a vest and its shoulder pads to read as a suit.
  const outfit = new T.Group(),
    vest = new T.Mesh(new RoundedBoxGeometry(0.66, 0.78, 0.36, 2, 0.12), paint.base)
  vest.position.y = 1.08
  gear.ready.visible = true
  outfit.add(gear.suit, gear.ready, vest)
  gear.suit.visible = gear.canopy.visible = true
  gear.canopy.scale.setScalar(1)
  const models = {
    // Both are worn facing away from the camera, so turn them to show the print.
    glider: stand(gear.canopy, 0.18),
    wingsuit: stand(outfit),
    roll: stand(makeRoll(), 0.1),
  }
  const angles = { glider: Math.PI - 0.42, wingsuit: Math.PI - 0.3, roll: -0.42 }

  function makeRoll() {
    const root = new T.Group()
    const print = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.6 })
    const card = new T.MeshStandardMaterial({ color: 0xc9a57a, roughness: 0.9 })
    const ends = new T.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.8 })
    const width = 2.3,
      radius = 0.36,
      length = 1.75
    const drum = new T.Mesh(new T.CylinderGeometry(radius, radius, width, 40), [print, ends, ends])
    drum.rotation.z = Math.PI / 2
    const core = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, width + 0.26, 20), card)
    core.rotation.z = Math.PI / 2
    // The sheet leaves the front of the drum, hangs, and curls at the hem.
    const sheet = new T.PlaneGeometry(width, length, 1, 28)
    const { position, uv } = sheet.attributes
    for (let i = 0; i < position.count; i++) {
      const down = 0.5 - position.getY(i) / length
      position.setY(i, -down * length)
      position.setZ(i, radius + 0.02 + 0.5 * down ** 4)
      uv.setXY(i, uv.getX(i), 1 - down * 2.1)
    }
    sheet.computeVertexNormals()
    const drumUv = drum.geometry.attributes.uv
    for (let i = 0; i < drumUv.count; i++) drumUv.setXY(i, drumUv.getY(i), drumUv.getX(i) * 2)
    root.add(drum, core, new T.Mesh(sheet, print))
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

  // A shallow crate with a lid that flies off.
  const crate = new T.Group(),
    lid = new T.Group()
  const board = new T.MeshStandardMaterial({ color: 0xff7a2c, roughness: 0.7 }),
    strap = new T.MeshStandardMaterial({ color: 0x173150, roughness: 0.7 })
  const slab = (parent, material, x, y, z, w, h, d) => {
    const part = new T.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.03), material)
    part.position.set(x, y, z)
    parent.add(part)
  }
  slab(crate, board, 0, -0.34, 0, 1.5, 0.08, 1.05)
  for (const k of [-1, 1]) {
    slab(crate, board, 0, 0, k * 0.5, 1.5, 0.74, 0.08)
    slab(crate, board, k * 0.72, 0, 0, 0.08, 0.74, 1.05)
    slab(crate, strap, k * 0.38, 0, 0.55, 0.16, 0.76, 0.04)
    slab(lid, strap, k * 0.38, 0.05, 0, 0.16, 0.05, 1.16)
  }
  slab(lid, board, 0, 0, 0, 1.6, 0.1, 1.14)
  crate.add(lid)
  crate.visible = false
  scene.add(crate)
  const confetti = Array.from({ length: 34 }, (_, i) => {
    const color = [0xffe98a, 0xffffff, 0xff9a4d, 0x6efab9][i % 4]
    const bit = new T.Mesh(new T.OctahedronGeometry(0.045), new T.MeshBasicMaterial({ color }))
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
