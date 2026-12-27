import { campaignPatterns } from './patterns/campaign.js'
import { islesPatterns } from './patterns/isles.js'
import { riftPatterns } from './patterns/rift.js'
import { highlandPatterns } from './patterns/highland.js'
import { onChest, sides, strap } from './robot.js'
import { suitOpening } from '../player/suit-opening.js'
import { pivots, sculptor } from './sculpt.js'
import { createCanopies, shoulder } from './canopies.js'
import * as T from 'three'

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

const { lerp, smoothstep } = T.MathUtils,
  RIBS = Math.PI * 4

// Straps over the shoulders and a buckled chest band. A canopy hangs from rings on the
// shoulders. The wingsuit also has its parachute packed on the back.
function harness(packed) {
  const s = sculptor()
  s.on('torso')
  for (const k of sides) {
    // One webbing loop goes up the chest, over the shoulder and down to the pack.
    s.tube(
      'plate',
      [
        onChest(k * 0.2, 0.76, 0.03),
        onChest(k * 0.15, 0.98, 0.034),
        onChest(k * 0.18, 1.2, 0.034),
        [k * 0.215, 1.375, -0.14],
        [k * 0.215, 1.425, 0.02],
        [k * 0.205, 1.36, 0.2],
        onChest(k * 0.19, 1.16, 0.05, true),
      ],
      [[0.034, 0.012]],
      { side: [1, 0, 0], power: 4, step: 5 },
    )
    // Padded shoulders, where the cloth is anchored.
    s.block('plate', [k * 0.4, 1.415, 0.01], [0.25, 0.075, 0.31], {
      r: 0.032,
      power: 3,
      turn: [0, 0, -k * 0.36],
    })
    const [x, y, z] = shoulder(k)
    s.ring('steel', [x, y - 0.012, z], 0.036, 0.011, [0, 0, 0], { step: 1 })
    s.ring('steel', [k * 0.205, 1.37, -0.18], 0.032, 0.009, [0.5, 0, 0], { step: 1 })
    s.block('steel', onChest(k * 0.168, 1.1, 0.054), [0.095, 0.05, 0.024], { r: 0.009 })
  }
  for (const [y, tone] of [
    [1.2, 'plate'],
    [0.86, 'plate'],
  ])
    strap(
      s,
      tone,
      [
        [-0.29, y],
        [-0.1, y - 0.015],
        [0.1, y - 0.015],
        [0.29, y],
      ],
      [0.03, 0.012],
      { side: [0, 1, 0], lift: 0.03 },
    )
  s.block('steel', onChest(0, 1.185, 0.052), [0.115, 0.085, 0.032], { r: 0.014 })
  s.block('light', onChest(0, 1.185, 0.072), [0.05, 0.028, 0.014], { r: 0.006 })
  s.block('steel', onChest(0, 0.845, 0.05), [0.1, 0.07, 0.028], { r: 0.012 })
  if (packed) container(s)
  return s.finish().torso.translate(...pivots.torso)
}
function container(s) {
  // Sits on top of the pack, with a closing flap and a pull handle.
  s.block('base', [0, 1.19, 0.455], [0.44, 0.34, 0.16], { r: 0.066, power: 3.6, grooves: [0.3] })
  s.block('trim', [0, 1.21, 0.54], [0.24, 0.17, 0.03], { r: 0.014, power: 4 })
  s.tube(
    'light',
    [
      [-0.045, 1.09, 0.54],
      [0, 1.045, 0.565],
      [0.045, 1.09, 0.54],
    ],
    0.012,
    { seg: 6 },
  )
}

function paintGroups(geometry, groups) {
  let start = 0
  geometry.setIndex(groups.flat())
  groups.forEach((faces, i) => {
    if (faces.length) geometry.addGroup(start, faces.length, i)
    start += faces.length
  })
}

export function flightGear(chest, runner, paint, limbs = []) {
  const suit = new T.Group()
  suit.position.y = 1.07
  suit.visible = false
  chest.add(suit)
  // The dome is the wingsuit's emergency parachute. It's round, so it never reads as a glider.
  const canopies = createCanopies({ paint, chest, limbs, runner }),
    { canopy, dome } = canopies
  const cloth = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.84 })
  const cable = new T.MeshStandardMaterial({ color: 0x2a3442, roughness: 0.8 })
  for (const role of ['shell', 'plate', 'base', 'trim']) paint[role].side = T.DoubleSide
  const wings = [],
    borders = []
  const add = (parent, geometry, material) => {
    const mesh = new T.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  const ACROSS_SUIT = 14,
    DOWN_SUIT = 12
  const plain = [paint.shell, paint.trim, paint.plate]
  for (const side of [-1, 1]) {
    // One sheet of cloth per side. spread() shapes it from a cape to a wing.
    const cloak = new T.PlaneGeometry(1, 1, ACROSS_SUIT, DOWN_SUIT)
    const grid = Array.from({ length: cloak.attributes.position.count }, (_, j) => ({
      across: cloak.attributes.position.getX(j) + 0.5,
      down: 0.5 - cloak.attributes.position.getY(j),
    }))
    for (const [j, { across, down }] of grid.entries())
      cloak.attributes.uv.setXY(j, 0.5 + side * across * 0.5, 1 - down)
    // A contrasting outer panel and hem, for a suit without a wrap.
    const faces = [...cloak.index.array],
      groups = [[], [], []]
    for (let i = 0; i < faces.length; i += 6) {
      const cell = i / 6,
        x = cell % ACROSS_SUIT,
        y = Math.floor(cell / ACROSS_SUIT)
      const role = y === DOWN_SUIT - 1 ? 2 : x > 10 ? 1 : 0
      groups[role].push(...faces.slice(i, i + 6))
    }
    cloak.clearGroups()
    paintGroups(cloak, groups)
    const wing = add(suit, cloak, plain)
    wing.frustumCulled = false
    wings.push({ wing, grid, side })
    // Piping along the free edge, reshaped with the cloth.
    const piping = new T.BufferGeometry(),
      loop = []
    for (let i = 0; i < DOWN_SUIT; i++)
      for (let j = 0; j < 4; j++) {
        const a = i * 4 + j,
          b = i * 4 + ((j + 1) % 4)
        loop.push(a, b, a + 4, b, b + 4, a + 4)
      }
    piping.setIndex(loop)
    piping.setAttribute('position', new T.Float32BufferAttribute((DOWN_SUIT + 1) * 12, 3))
    piping.setAttribute('normal', new T.Float32BufferAttribute((DOWN_SUIT + 1) * 12, 3))
    const edge = add(suit, piping, paint.plate)
    edge.frustumCulled = false
    borders.push(edge)
  }

  // Each lower corner is clipped to the heel of a shoe.
  const clip = new T.CapsuleGeometry(0.02, 0.07, 3, 8).rotateZ(Math.PI / 2)
  const clips = limbs.map(() => {
    const mesh = add(suit, clip, paint.trim)
    mesh.visible = false
    return mesh
  })

  // The harness goes on when the suit is readied and stays on in flight.
  const ready = new T.Group()
  ready.visible = false
  chest.add(ready)
  add(ready, harness(true), paint.cloth)
  const straps = add(chest, harness(false), paint.cloth)
  straps.visible = false

  // Shape the cloth, always behind the runner. At 0 it hangs from the shoulders
  // as a pleated cape that trails behind a run. At 1 its top edge is pulled out
  // along the backs of the arms. A stiff edge runs down each side throughout.
  const top = new T.Vector3(),
    held = new T.Quaternion()
  // Where each wrist and heel is now, so the cloth stays fixed to them.
  const ends = sides.map((k) => ({
    wrist: new T.Vector3(k * 0.86, 1.22, 0),
    ankle: new T.Vector3(k * 0.32, 0.25, 0),
  }))
  function findEnds() {
    if (!limbs.length) return
    suit.updateWorldMatrix(true, false)
    const find = (joint, point, at) => {
      joint.updateWorldMatrix(true, false)
      suit.worldToLocal(joint.localToWorld(point.set(...at))).y += suit.position.y
    }
    for (const [i, { fore, foot, k }] of limbs.entries()) {
      find(fore, ends[i].wrist, [k * 0.012, -0.19, 0.015])
      find(foot, ends[i].ankle, [k * 0.045, -0.1, 0.215])
    }
  }
  let shaped = 1
  // Wind sends ripples down the cloth, strongest at the hem and still at the arms. `fill`
  // goes above 0 as the suit is held wide to catch the air, and below 0 in a dart.
  function spread(amount, trail = 0, wind = 0, time = 0, fill = 0) {
    const belly = 0.07 + 0.075 * Math.max(0, fill) + 0.025 * Math.min(0, fill),
      quick = 1 - 0.5 * Math.min(0, fill)
    shaped = amount
    const { hands, heels, billow, twang } = suitOpening(amount)
    findEnds()
    const sin = Math.sin(-trail),
      cos = Math.cos(trail)
    for (const [i, mesh] of clips.entries()) {
      // The clip pops as it catches the heel.
      mesh.visible = heels > 0.9
      mesh.scale.setScalar(1 + Math.max(0, twang) * 0.9)
      mesh.position.copy(ends[i].ankle).y -= suit.position.y
    }
    for (const [i, { wing, grid, side }] of wings.entries()) {
      const { position } = wing.geometry.attributes
      function place(point, across, down) {
        // Clear the backpack in the middle, and stay close to the arms outside.
        // The edge goes first and the middle follows, so the pull runs through the cloth.
        const late = heels * across ** 0.5 * (1 - heels) + heels * heels
        const tight = lerp(hands, amount < 1 ? late : 1, smoothstep(down, 0.05, 0.95))
        const pack = 0.13 * Math.min(1, down * 3) * (1 - across * across)
        const pleat = Math.sin(across * 13) * (0.25 + down)
        const hang = -down * (1.04 + 0.12 * across),
          back = 0.03 + 0.18 * down + pack + 0.05 * pleat - 0.13 * across * across
        const cape = across * (0.35 + 0.2 * down)
        const ruffle =
          wind *
          down *
          (1 - 0.75 * across ** 4) *
          (0.09 * Math.sin(down * 6 - time * 13 + side * across * 2.2) +
            0.035 * Math.sin(across * 9 + side - time * 21))
        point.set(
          side * cape,
          0.4 + hang * cos - back * sin,
          0.17 + hang * sin + back * cos + ruffle * (1 - tight),
        )
        // The outer edge is sewn to the sleeves down to the elbow, so it moves with them.
        const { wrist, ankle } = ends[i]
        const sewn = across ** 3 * (1 - smoothstep(down, 0.3, 0.75)) * 0.85,
          reach = Math.min(1, down * 1.4)
        point.x = lerp(point.x, lerp(side * 0.38, wrist.x + side * 0.03, reach), sewn)
        point.y = lerp(point.y, lerp(1.3, wrist.y, reach) - suit.position.y, sewn)
        point.z = lerp(point.z, lerp(0.1, wrist.z + 0.13, reach), sewn)
        if (!tight) return point
        // In flight it's one taut sheet over the back: out along each arm to the hand,
        // then down in a nearly straight line to a corner clipped to the back of the shoe.
        const inward = 1 - 0.05 * Math.sin(Math.PI * down) * across ** 2
        const x = lerp(wrist.x * 1.1, ankle.x, down) * across * inward
        const y = lerp(
          lerp(1.3, wrist.y + 0.05, across ** 1.3),
          lerp(0.46, ankle.y, across ** 1.25),
          down,
        )
        // Air fills it from below in shallow cells between the ribs. Pulled this tight,
        // only the trailing edge has enough slack to shiver.
        const full = Math.sin(Math.PI * down ** 0.8) * Math.sin(Math.PI * across ** 0.8),
          cell = Math.abs(Math.sin(across * RIBS)) * Math.sin(Math.PI * down ** 0.8)
        const flap =
          wind *
          quick *
          Math.sin(Math.PI * down) *
          (0.022 * across ** 3 * Math.sin(down * 15 - time * 34 + side) +
            0.008 * Math.sin(across * 8 + down * 9 - time * 27))
        const z =
          lerp(
            lerp(0.27, wrist.z + 0.09, across ** 0.8),
            lerp(0.34, ankle.z, across ** 0.7),
            down,
          ) +
          (belly + 0.3 * billow - 0.16 * twang) * full +
          // Room for a pack, a coat or a kilt beneath.
          0.13 * (1 - across) ** 0.8 * Math.sin(Math.PI * down ** 1.2) +
          0.024 * cell +
          flap
        return point.set(
          lerp(point.x, x, tight),
          lerp(point.y, y - suit.position.y, tight),
          lerp(point.z, z, tight),
        )
      }
      for (const [j, { across, down }] of grid.entries()) {
        place(top, across, down)
        position.setXYZ(j, top.x, top.y, top.z)
      }
      position.needsUpdate = true
      wing.geometry.computeVertexNormals()
      const edge = borders[i],
        { position: rim, normal } = edge.geometry.attributes
      for (let r = 0; r <= DOWN_SUIT; r++) {
        place(top, 1, r / DOWN_SUIT)
        for (let j = 0; j < 4; j++) {
          const c = Math.cos((j * Math.PI) / 2),
            d = Math.sin((j * Math.PI) / 2),
            thick = 0.017 - 0.007 * (r / DOWN_SUIT)
          rim.setXYZ(r * 4 + j, top.x + c * thick, top.y, top.z + d * thick)
          normal.setXYZ(r * 4 + j, c, 0, d)
        }
      }
      rim.needsUpdate = normal.needsUpdate = true
    }
  }

  // Cut, camber and sweep belong to the equipped set across all worlds.
  let cutNow = ''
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
    const [sweep, bow, scallop] = [
      [0.08, 0.115, 0.04],
      [0.52, 0.164, 0.05],
      [-0.36, 0.072, 0.17],
      [0.21, 0.097, 0.07],
      [0.69, 0.125, 0.04],
      [-0.46, 0.176, 0.094],
      [0.81, 0.143, 0.14],
      [-0.57, 0.105, 0.095],
      [1.09, 0.164, 0.246],
    ][shape]
    wings.forEach((sheet, i) => {
      sheet.wing.material = area ? cloth : plain
      borders[i].material = area ? cable : paint.plate
    })
    spread(shaped)
    canopies.dress(map, area?.color)
    const key = shape + '/' + variant
    if (key === cutNow) return
    cutNow = key
    canopies.shape({
      arch: bow + variant * 0.008,
      sweep,
      scallop,
      taper: variant * 0.044 - Math.abs(sweep) * 0.3,
    })
  }
  // Every menu picture goes through here, so it always matches the suit in play:
  // pulled out along the arms when the runner wears it, or hanging as a cape.
  function display(id, worn) {
    suit.visible = ready.visible = id === 'wingsuit'
    canopy.visible = straps.visible = id === 'glider'
    canopies.stir(1.3, 0, 0, 0, 0.6)
    canopies.tie()
    if (id === 'wingsuit') spread(worn ? 1 : 0, worn ? 0 : 0.2)
  }
  apply(null)
  return {
    suit,
    canopy,
    dome,
    ready,
    straps,
    spread,
    display,
    apply,
    tie(gripped) {
      straps.visible = canopy.visible
      canopies.tie(gripped)
    },
    stir: canopies.stir,
  }
}
