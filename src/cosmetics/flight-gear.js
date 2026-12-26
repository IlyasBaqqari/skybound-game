import { campaignPatterns } from './patterns/campaign.js'
import { islesPatterns } from './patterns/isles.js'
import { riftPatterns } from './patterns/rift.js'
import { highlandPatterns } from './patterns/highland.js'
import { onChest, sides, strap } from './robot.js'
import { pivots, sculptor } from './sculpt.js'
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

// Straps over the shoulders and round the thighs, a buckled chest band, and the
// packed canopy on the back.
function harness() {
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
  // The container on top of the pack, with a closing flap and a pull handle.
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
  return s.finish().torso.translate(...pivots.torso)
}

// Taut lines drawn as one thin mesh. Each is [from, to, radius].
function rigging(geometry, lines) {
  const points = [],
    index = [],
    a = new T.Vector3(),
    b = new T.Vector3(),
    along = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3(),
    normals = []
  for (const [from, to, radius] of lines) {
    a.set(...from)
    b.set(...to)
    along.subVectors(b, a).normalize()
    u.set(along.z, 0, -along.x)
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0)
    u.normalize()
    v.crossVectors(along, u)
    const start = points.length / 3
    for (const end of [a, b])
      for (let i = 0; i < 4; i++) {
        const c = Math.cos((i * Math.PI) / 2),
          d = Math.sin((i * Math.PI) / 2)
        const n = [0, 1, 2].map((j) => u.getComponent(j) * c + v.getComponent(j) * d)
        normals.push(...n)
        points.push(...n.map((w, j) => end.getComponent(j) + w * radius))
      }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      index.push(start + i, start + j, start + i + 4, start + j, start + j + 4, start + i + 4)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geometry.setIndex(index)
  geometry.computeBoundingSphere()
}

const CELLS = 13,
  ACROSS = 5,
  SPAN = 3.12,
  CHORD = 2.35
// Places round a cell, from the tail over the top to the nose and back underneath.
const profile = [
  ...[1, 0.86, 0.7, 0.54, 0.39, 0.26, 0.15, 0.07, 0.02, 0].map((c) => [c, 1]),
  ...[0.015, 0.07, 0.2, 0.4, 0.62, 0.82].map((c) => [c, -1]),
]
const thick = (c) =>
  0.86 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4)

// Where a point of the glider sits. `x` runs along the span and `c` nose to tail.
function wingPoint(x, c, side, puff, { arch, sweep, scallop, taper }) {
  const t = Math.abs(x) / SPAN,
    lean = -Math.atan(2 * x * arch)
  const chord = CHORD * (1 + taper * t - 0.24 * t ** 4)
  const cell = Math.round((x / SPAN) * (CELLS / 2 - 0.5))
  const tail = c > 0.8 ? (cell % 2 ? scallop : 0) * puff * (c - 0.8) * 5 : 0
  const h = (side * thick(c) * (0.74 + 0.34 * puff) + 0.1 * Math.sin(Math.PI * c ** 0.8)) * CHORD
  return [
    x * 0.985 - Math.sin(lean) * h * 0.5,
    5.55 - x * x * arch + Math.cos(lean) * h * 0.5 - 0.05 * c,
    (c - 0.5) * chord + t * t * sweep + tail,
  ]
}

// The glider is one skin of inflated cells, with open mouths along the nose.
function shapeCanopy(geometry, cut) {
  const columns = CELLS * ACROSS + 1,
    ring = profile.length
  const { position, uv } = geometry.attributes
  for (let i = 0; i < columns; i++) {
    const x = ((i / (columns - 1)) * 2 - 1) * SPAN,
      puff = Math.sin(((i % ACROSS) / ACROSS) * Math.PI) ** 0.7
    for (const [j, [c, side]] of profile.entries()) {
      position.setXYZ(i * ring + j, ...wingPoint(x, c, side, puff, cut))
      // The art covers both faces, so the chase camera sees it from below.
      uv.setXY(i * ring + j, 0.5 + x / (SPAN * 2), 1 - c)
    }
  }
  position.needsUpdate = uv.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
}
function canopySkin() {
  const columns = CELLS * ACROSS + 1,
    ring = profile.length,
    geometry = new T.BufferGeometry(),
    groups = [[], [], [], []]
  for (let i = 0; i < columns - 1; i++) {
    const cell = Math.abs(Math.floor(i / ACROSS) - 6)
    const color = cell === 4 || cell === 1 ? 1 : cell > 4 ? 2 : 0
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j,
        b = i * ring + ((j + 1) % ring)
      groups[j === 9 || j === 10 ? 3 : color].push(a, b, a + ring, b, b + ring, a + ring)
    }
  }
  // Close both wing tips.
  for (const [start, flip] of [
    [0, false],
    [(columns - 1) * ring, true],
  ])
    for (let j = 1; j < ring - 1; j++)
      groups[2].push(
        ...(flip ? [start, start + j, start + j + 1] : [start, start + j + 1, start + j]),
      )
  geometry.setAttribute('position', new T.Float32BufferAttribute(columns * ring * 3, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(columns * ring * 2, 2))
  paintGroups(geometry, groups)
  return geometry
}
function paintGroups(geometry, groups) {
  let start = 0
  geometry.setIndex(groups.flat())
  groups.forEach((faces, i) => {
    if (faces.length) geometry.addGroup(start, faces.length, i)
    start += faces.length
  })
}

const GORES = 12
// Each gore billows between its two lines, and the skirt lifts in between.
function domeSkin() {
  const down = 10,
    across = 6,
    columns = GORES * across + 1
  const geometry = new T.BufferGeometry(),
    points = [],
    uvs = [],
    groups = [[], []]
  for (let i = 0; i < columns; i++) {
    const a = (i / (columns - 1)) * Math.PI * 2,
      puff = Math.sin(((i % across) / across) * Math.PI)
    for (let j = 0; j <= down; j++) {
      const t = 0.045 + (j / down) * 0.955,
        b = t * Math.PI * 0.5 - 0.05 * puff * t ** 6
      const r = 2.72 * Math.sin(b) ** 0.92 * (1 + 0.055 * puff * t) * (1 - 0.07 * t ** 8)
      points.push(
        -Math.cos(a) * r,
        3.86 + 1.96 * Math.cos(b) + 0.07 * puff * (1 - t),
        Math.sin(a) * r,
      )
      uvs.push(i / (columns - 1), 1 - j / down)
      if (i < columns - 1 && j < down) {
        const p = i * (down + 1) + j,
          q = p + down + 1
        groups[Math.floor(i / across) % 2].push(p, p + 1, q, p + 1, q + 1, q)
      }
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  paintGroups(geometry, groups)
  geometry.computeVertexNormals()
  return geometry
}

export function flightGear(chest, runner, paint, limbs = []) {
  const suit = new T.Group(),
    canopy = new T.Group()
  suit.position.y = 1.07
  chest.add(suit)
  runner.add(canopy)
  suit.visible = canopy.visible = false
  // The wingsuit's emergency parachute. Its round dome never reads as a glider.
  const dome = new T.Group()
  dome.visible = false
  runner.add(dome)
  const cloth = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.84 })
  const cable = new T.MeshStandardMaterial({ color: 0x2a3442, roughness: 0.8, side: T.DoubleSide })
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

  const lines = add(canopy, new T.BufferGeometry(), cable)
  const wing = canopySkin(),
    skin = [paint.shell, paint.plate, paint.base, cable]
  const sail = add(canopy, wing, skin)
  const gores = [paint.shell, paint.plate]
  const parachute = add(dome, domeSkin(), gores)
  const cords = add(dome, new T.BufferGeometry(), cable)
  rigging(cords.geometry, [
    ...sides.map((k) => [[k * 0.15, 1.52, 0.01], [k * 0.24, 2.15, 0], 0.017]),
    ...Array.from({ length: GORES }, (_, i) => {
      const a = (i / GORES) * Math.PI * 2,
        x = -2.53 * Math.cos(a),
        k = Math.abs(x) < 0.01 ? (i % 2 ? 1 : -1) : Math.sign(x)
      return [[k * 0.24, 2.15, 0], [x, 3.88, 2.53 * Math.sin(a)], 0.01]
    }),
  ])

  // The harness goes on when the suit is readied and stays on in flight.
  const ready = new T.Group()
  ready.visible = false
  chest.add(ready)
  add(ready, harness(), paint.cloth)

  // Shape the cloth, always behind the runner. At 0 it hangs from the shoulders
  // as a pleated cape that trails behind a run. At 1 its top edge is pulled out
  // along the backs of the arms. A stiff edge runs down each side throughout.
  const top = new T.Vector3(),
    held = new T.Quaternion()
  // Where each wrist and ankle is now, so the cloth stays fixed to them.
  const ends = sides.map((k) => ({
    wrist: new T.Vector3(k * 0.86, 1.22, 0),
    ankle: new T.Vector3(k * 0.32, 0.25, 0),
  }))
  function findEnds() {
    for (const [i, limb] of limbs.entries()) {
      const { arm, upper, leg, thigh, k } = limb
      ends[i].wrist
        .set(k * 0.012, -0.44, 0.015)
        .applyQuaternion(held.copy(arm.quaternion).multiply(upper.quaternion))
        .add(top.fromArray(pivots['arm' + k]))
      ends[i].ankle
        .set(k * 0.09, -0.44, 0.02)
        .applyQuaternion(held.copy(leg.quaternion).multiply(thigh.quaternion))
        .add(top.fromArray(pivots['leg' + k]))
    }
  }
  let shaped = 1
  // Wind sends ripples down the cloth, strongest at the hem and still at the arms.
  function spread(amount, trail = 0, wind = 0, time = 0) {
    shaped = amount
    findEnds()
    const sin = Math.sin(-trail),
      cos = Math.cos(trail)
    for (const [i, { wing, grid, side }] of wings.entries()) {
      const { position } = wing.geometry.attributes
      function place(point, across, down) {
        // Clear the backpack in the middle, and stay close to the arms outside.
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
          0.17 + hang * sin + back * cos + ruffle * (1 - amount),
        )
        // The outer edge is sewn to the sleeves down to the elbow, so it moves with them.
        const { wrist, ankle } = ends[i]
        const sewn = across ** 3 * (1 - smoothstep(down, 0.3, 0.75)) * 0.85,
          reach = Math.min(1, down * 1.4)
        point.x = lerp(point.x, lerp(side * 0.38, wrist.x + side * 0.03, reach), sewn)
        point.y = lerp(point.y, lerp(1.3, wrist.y, reach) - suit.position.y, sewn)
        point.z = lerp(point.z, lerp(0.1, wrist.z + 0.13, reach), sewn)
        if (!amount) return point
        // In flight it's one taut sheet over the back: out along each arm to the hand,
        // then down in a nearly straight line to a corner held wide by the foot.
        const inward = 1 - 0.13 * Math.sin(Math.PI * down) * across ** 2
        const x = lerp(wrist.x * 1.1, ankle.x + side * 0.2, down) * across * inward
        const y = lerp(
          lerp(1.3, wrist.y + 0.05, across ** 1.3),
          lerp(0.42, ankle.y - 0.04, across ** 1.2),
          down,
        )
        // Air fills it from below in shallow cells between the ribs. Pulled this tight,
        // only the trailing edge has enough slack to shiver.
        const full = Math.sin(Math.PI * down ** 0.8) * Math.sin(Math.PI * across ** 0.8),
          cell = Math.abs(Math.sin(across * RIBS)) * Math.sin(Math.PI * down ** 0.8)
        const flap =
          wind *
          Math.sin(Math.PI * down) *
          (0.022 * across ** 3 * Math.sin(down * 15 - time * 34 + side) +
            0.008 * Math.sin(across * 8 + down * 9 - time * 27))
        const z =
          lerp(lerp(0.27, wrist.z + 0.09, across ** 0.8), lerp(0.2, ankle.z + 0.08, across), down) +
          0.07 * full +
          0.024 * cell +
          flap
        return point.set(
          lerp(point.x, x, amount),
          lerp(point.y, y - suit.position.y, amount),
          lerp(point.z, z, amount),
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
    parachute.material = area ? cloth : gores
    sail.material = area ? cloth : skin
    const key = shape + '/' + variant
    if (key === cutNow) return
    cutNow = key
    const cut = {
      arch: bow + variant * 0.008,
      sweep,
      scallop: scallop * 1.6,
      taper: variant * 0.044 - Math.abs(sweep) * 0.3,
    }
    shapeCanopy(wing, cut)
    // Every line meets its side's riser, just above the hands.
    const rig = []
    for (const k of sides) {
      for (const z of [-0.05, 0.07])
        rig.push([[k * 0.15, 1.51, z * 0.6], [k * 0.44, 2.12, z], 0.017])
      for (const [c, z] of [
        [0.12, -0.05],
        [0.45, -0.02],
        [0.8, 0.07],
      ])
        for (const rib of [1, 3, 5])
          rig.push([
            [k * 0.44, 2.12, z],
            wingPoint((k * (rib + 0.5) * SPAN * 2) / CELLS, c, -1, 0, cut),
            0.0095,
          ])
    }
    rigging(lines.geometry, rig)
  }
  // Every menu picture goes through here, so it always matches the suit in play:
  // pulled out along the arms when the runner wears it, or hanging as a cape.
  function display(id, worn) {
    suit.visible = ready.visible = id === 'wingsuit'
    canopy.visible = id === 'glider'
    if (id === 'wingsuit') spread(worn ? 1 : 0, worn ? 0 : 0.2)
  }
  apply(null)
  return { suit, canopy, dome, ready, spread, display, apply }
}
