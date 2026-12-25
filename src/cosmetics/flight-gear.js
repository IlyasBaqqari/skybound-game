import { campaignPatterns } from './patterns/campaign.js'
import { islesPatterns } from './patterns/isles.js'
import { riftPatterns } from './patterns/rift.js'
import { highlandPatterns } from './patterns/highland.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Each place has its own half-panel illustration. Mirror it from the spine
// to the tips of both pieces of gear, and reuse it for the wardrobe swatch.
const prints = new Map()
const courses = new Map(Object.entries(campaignPatterns).map(([id, draw]) => [Number(id), draw]))
const destinations = new Map(
  Object.entries({ ...highlandPatterns, ...riftPatterns, ...islesPatterns }),
)

export function fabric(area) {
  if (prints.has(area.name)) return prints.get(area.name)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  const ink = '#101c3b',
    ice = '#f3faff',
    color = area.color
  function fill(c, d) {
    ctx.fillStyle = c
    ctx.fill(new Path2D(d))
  }
  function line(c, width, d) {
    ctx.strokeStyle = c
    ctx.lineWidth = width
    ctx.stroke(new Path2D(d))
  }
  function disc(c, x, y, r) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(x, y, r, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 512, 192)
  ctx.translate(256, 0)
  const draw = area.set !== undefined ? courses.get(area.design) : destinations.get(area.name)
  const panel = { ctx, fill, line, disc, ink, ice, color, area }
  for (const sign of [1, -1]) {
    ctx.save()
    ctx.scale(sign, 1)
    ctx.beginPath()
    ctx.rect(0, 0, 256, 192)
    ctx.clip()
    if (draw) draw(panel)
    ctx.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  prints.set(area.name, map)
  return map
}

export function flightGear(body, runner, paint) {
  const suit = new T.Group(),
    canopy = new T.Group()
  suit.position.y = 1.07
  body.add(suit)
  runner.add(canopy)
  suit.visible = canopy.visible = false
  // The wingsuit's emergency parachute. Its round dome never reads as a glider.
  const dome = new T.Group()
  dome.visible = false
  runner.add(dome)
  const cloth = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.74 })
  const cable = new T.MeshStandardMaterial({ color: 0x172942 })
  const wings = [],
    borders = [],
    panels = [],
    cords = []
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  paint.shell.side = T.DoubleSide
  for (const side of [-1, 1]) {
    const geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [0, 0.25, 0, side * 1.08, 0.16, 0, side * 0.3, -0.93, 0, 0, -0.83, 0],
        3,
      ),
    )
    geo.setAttribute(
      'uv',
      new T.Float32BufferAttribute([0.5, 1, 0.5 + side * 0.5, 1, 0.5 + side * 0.14, 0, 0.5, 0], 2),
    )
    geo.setIndex([0, 1, 2, 2, 3, 0])
    geo.computeVertexNormals()
    wings.push(add(suit, geo, paint.shell, 0, 0, 0))
    const stripe = add(
      suit,
      new T.BoxGeometry(0.07, 1.32, 0.035),
      paint.plate,
      side * 0.64,
      -0.4,
      0,
    )
    stripe.rotation.z = -side * 0.61
    borders.push(stripe)
    for (const depth of [-1, 1]) {
      const start = new T.Vector3(side * 0.36, 1.35, depth * 0.12),
        end = new T.Vector3(side * 2.7, 4.6, depth * 0.84)
      const cord = add(
        canopy,
        new T.BoxGeometry(0.028, start.distanceTo(end), 0.028),
        cable,
        0,
        0,
        0,
      )
      cords.push({ cord, start, side, depth, length: start.distanceTo(end) })
      cord.position.lerpVectors(start, end, 0.5)
      cord.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * 0.48
    const geo = new RoundedBoxGeometry(0.56, 0.52, 2.35, 1, 0.14)
    const { position, uv } = geo.attributes
    // Wrap the art around the rear lip so it's visible to the chase camera.
    for (let j = 0; j < position.count; j++) {
      const u = 0.5 + (x + position.getX(j)) / 6.32
      const v = j >= geo.groups[4].start ? uv.getY(j) : 0.5 - position.getZ(j) / 2.35
      uv.setXY(j, u, v)
    }
    const original = Math.abs(i) === 4 ? paint.plate : Math.abs(i) > 4 ? paint.base : paint.shell
    const panel = add(canopy, geo, original, x, 5.55 - x * x * 0.115, 0)
    panel.rotation.z = -x * 0.205
    panels.push({ panel, original })
  }
  const gores = 12
  for (let i = 0; i < gores; i++) {
    const turn = (2 * Math.PI) / gores
    const gore = new T.SphereGeometry(2.7, 3, 7, i * turn, turn, 0, Math.PI * 0.46)
    const panel = add(dome, gore, i % 2 ? paint.plate : paint.shell, 0, 3.9, 0)
    panel.scale.y = 0.72
    const angle = i * turn,
      start = new T.Vector3(0, 1.45, 0),
      end = new T.Vector3(-2.66 * Math.cos(angle), 4.14, 2.66 * Math.sin(angle))
    const cord = add(
      dome,
      new T.BoxGeometry(0.024, start.distanceTo(end), 0.024),
      cable,
      ...start.clone().lerp(end, 0.5),
    )
    cord.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
  }
  // Cut, camber and sweep belong to the equipped set across all worlds.
  function apply(area, look = 0) {
    const map = area ? fabric(area) : null
    if (map !== cloth.map) {
      cloth.map = map
      cloth.needsUpdate = true
    }
    const shape = area
      ? area.set !== undefined
        ? 3 + area.design
        : area.coin
          ? 1
          : area.slice
            ? 2
            : 0
      : look >= 19
        ? look - 16
        : look >= 10
          ? 2
          : look >= 5
            ? 1
            : 0
    const variant = area?.set === undefined ? (area?.variant ?? 0) : 0
    const [reach, tail, tip, sweep, bow, scallop] = [
      [1.08, 0.3, -0.93, 0, 0.115, 0],
      [1.21, 0.39, -1.13, 0.52, 0.164, 0.03],
      [1.29, 0.55, -0.97, -0.36, 0.072, 0.17],
      [1.14, 0.32, -0.86, 0.21, 0.097, 0.05],
      [1.28, 0.51, -1.04, 0.69, 0.125, 0.016],
      [1.22, 0.33, -1.22, -0.46, 0.176, 0.094],
      [1.39, 0.42, -1.16, 0.81, 0.143, 0.14],
      [1.34, 0.62, -1.05, -0.57, 0.105, 0.095],
      [1.53, 0.43, -1.29, 1.09, 0.164, 0.246],
    ][shape]
    const width = reach + variant * 0.042,
      drop = tip - variant * 0.042
    wings.forEach((wing, i) => {
      const side = i ? 1 : -1,
        geo = wing.geometry,
        edge = borders[i]
      const v = geo.attributes.position
      v.setXYZ(1, side * width, 0.16, 0)
      v.setXYZ(2, side * tail, drop, 0)
      v.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      wing.material = area ? cloth : paint.shell
      edge.material = area ? cable : paint.plate
      if (shape) {
        edge.position.set((side * (width + tail)) / 2, (0.16 + drop) / 2, 0)
        edge.rotation.z = -side * Math.atan2(width - tail, 0.16 - drop)
        edge.scale.y = Math.hypot(width - tail, 0.16 - drop) / 1.32
      } else {
        edge.position.set(side * 0.64, -0.4, 0)
        edge.rotation.z = -side * 0.61
        edge.scale.y = 1
      }
    })
    const arch = bow + variant * 0.008
    for (const [j, { panel, original }] of panels.entries()) {
      const i = j - 6,
        x = i * 0.48,
        u = Math.abs(i) / 6
      panel.material = area ? cloth : original
      panel.position.set(x, 5.55 - x * x * arch, u * u * sweep)
      panel.rotation.z = shape ? -Math.atan(2 * x * arch) : -x * 0.205
      panel.scale.z = 1 + (i % 2 ? scallop : 0) + u * (variant * 0.044 - Math.abs(sweep) * 0.32)
    }
    for (const { cord, start, side, depth, length } of cords) {
      const end = new T.Vector3(
        side * 2.7,
        shape ? 5.44 - 7.29 * arch : 4.6,
        depth * 0.84 + sweep * 0.87,
      )
      cord.scale.y = start.distanceTo(end) / length
      cord.position.lerpVectors(start, end, 0.5)
      cord.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
    }
  }
  return { suit, canopy, dome, apply }
}
