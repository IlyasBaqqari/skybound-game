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

// How far the arms lift to hold the wingsuit open.
export const wingArms = 1.62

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
    cords = [],
    gores = []
  const add = (parent, geometry, material, x, y, z) => {
    const mesh = new T.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  paint.shell.side = T.DoubleSide
  for (const side of [-1, 1]) {
    // One sheet of cloth per side. spread() shapes it from a cape to a wing.
    const cloak = new T.PlaneGeometry(1, 1, 10, 8)
    const grid = Array.from({ length: cloak.attributes.position.count }, (_, j) => ({
      across: cloak.attributes.position.getX(j) + 0.5,
      down: 0.5 - cloak.attributes.position.getY(j),
    }))
    for (const [j, { across, down }] of grid.entries())
      cloak.attributes.uv.setXY(j, 0.5 + side * across * 0.5, 1 - down)
    const wing = add(suit, cloak, paint.shell, 0, 0, 0)
    wing.frustumCulled = false
    wings.push({ wing, grid, side, width: 1.08, tail: 0.3, drop: -0.93 })
    borders.push(add(suit, new T.BoxGeometry(0.07, 1.32, 0.05), paint.plate, 0, 0, 0))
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
  const goreCount = 12
  for (let i = 0; i < goreCount; i++) {
    const turn = (2 * Math.PI) / goreCount
    const gore = new T.SphereGeometry(2.7, 3, 7, i * turn, turn, 0, Math.PI * 0.46)
    // One print runs right round the dome. Its mirrored ends meet at the seam.
    const { uv } = gore.attributes
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / goreCount)
    const original = i % 2 ? paint.plate : paint.shell
    const panel = add(dome, gore, original, 0, 3.9, 0)
    panel.scale.y = 0.72
    gores.push({ panel, original })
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
  // Shoulder pads and a harness go on when the suit is readied and stay on in flight.
  const ready = new T.Group()
  ready.visible = false
  body.add(ready)
  for (const side of [-1, 1]) {
    const pad = add(
      ready,
      new RoundedBoxGeometry(0.36, 0.17, 0.5, 1, 0.07),
      paint.plate,
      side * 0.47,
      1.45,
      0,
    )
    pad.rotation.z = -side * 0.3
    add(ready, new RoundedBoxGeometry(0.2, 0.07, 0.52, 1, 0.03), cable, side * 0.5, 1.545, 0)
    const strap = add(ready, new T.BoxGeometry(0.09, 0.62, 0.04), cable, side * 0.14, 1.14, -0.25)
    strap.rotation.z = side * 0.42
  }
  add(ready, new T.BoxGeometry(0.17, 0.15, 0.06), paint.plate, 0, 1.1, -0.27)

  // Shape the cloth, always behind the runner. At 0 it hangs from the shoulders
  // as a pleated cape that trails behind a run. At 1 its top edge is pulled out
  // along the backs of the arms. A stiff edge runs down each side throughout.
  const mix = T.MathUtils.lerp
  const up = new T.Vector3(0, 1, 0),
    top = new T.Vector3(),
    hem = new T.Vector3()
  let shaped = 1
  // Wind sends ripples down the cloth, strongest at the hem and still at the arms.
  function spread(amount, trail = 0, wind = 0, time = 0) {
    shaped = amount
    const sin = Math.sin(-trail),
      cos = Math.cos(trail)
    for (const [i, { wing, grid, side, width, tail, drop }] of wings.entries()) {
      const { position } = wing.geometry.attributes
      function place(point, across, down) {
        // Clear the backpack in the middle, and stay close to the arms outside.
        const pack = 0.16 * Math.min(1, down * 3) * (1 - across * across)
        const pleat = Math.sin(across * 13) * (0.25 + down)
        const hang = -down * (1.02 + 0.2 * across),
          back = 0.05 + 0.2 * down + pack + 0.085 * pleat - 0.16 * across * across
        const cape = across * (0.55 + 0.3 * down),
          wingX = across * mix(width, tail + 0.42, down)
        const loose = wind * down * (1 - 0.75 * across ** 4)
        const ruffle =
          loose *
          (0.075 * Math.sin(down * 6 - time * 15 + side * across * 2.2) +
            0.035 * Math.sin(across * 9 + side - time * 23))
        return point.set(
          side * mix(cape, wingX, amount),
          mix(0.35 + hang * cos - back * sin, mix(0.3, drop + 0.1 * (1 - across), down), amount),
          ruffle +
            mix(
              0.25 + hang * sin + back * cos,
              0.27 +
                0.24 * Math.min(1, 0.4 + down * 3) * (1 - across * across) +
                0.03 * pleat -
                0.09 * across,
              amount,
            ),
        )
      }
      for (const [j, { across, down }] of grid.entries()) {
        place(top, across, down)
        position.setXYZ(j, top.x, top.y, top.z)
      }
      position.needsUpdate = true
      wing.geometry.computeVertexNormals()
      place(top, 1, 0)
      place(hem, 1, 1)
      const edge = borders[i]
      edge.position.lerpVectors(top, hem, 0.5)
      edge.scale.y = top.distanceTo(hem) / 1.32
      edge.quaternion.setFromUnitVectors(up, top.sub(hem).normalize())
    }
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
    wings.forEach((sheet, i) => {
      const { wing } = sheet,
        edge = borders[i]
      Object.assign(sheet, { width, tail, drop })
      wing.material = area ? cloth : paint.shell
      edge.material = area ? cable : paint.plate
    })
    spread(shaped)
    for (const { panel, original } of gores) panel.material = area ? cloth : original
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
  // Every menu picture goes through here, so it always matches the suit in play:
  // pulled out along the arms when the runner wears it, or hanging as a cape.
  function display(id, worn) {
    suit.visible = ready.visible = id === 'wingsuit'
    canopy.visible = id === 'glider'
    if (id === 'wingsuit') spread(worn ? 1 : 0, worn ? 0 : 0.2)
  }
  return { suit, canopy, dome, ready, spread, display, apply }
}
