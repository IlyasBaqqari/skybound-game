import * as T from 'three'
import { edgesOf } from '../core/angled-shapes.js'
import { mechanics } from '../core/mechanics.js'

// Draws the shapes the game tests against, from the same live objects. The
// runner is drawn as a box because the game keeps 0.23 m around their centre.
const KEY = 'skybound-dev-shapes'
const HALF = 0.23,
  TALL = 1.96
const RANGE = 55
// From edgeReady in collision.js: how far ahead the game looks for an edge.
const LOOK = 1.18,
  GROUND_LOOK = LOOK + 2,
  GROUND_DROP = 0.7
// How solid the coloured areas are. The edge band has to show on any deck.
const FILL = 0.2,
  EDGE_FILL = 0.6
const GRID = 2,
  GROUND_RANGE = 26
const COLORS = {
  solid: 0x38d5ff,
  tree: 0x7dff6a,
  under: 0xffe14a,
  pickup: 0xffa63d,
  gate: 0xff5cc8,
  edge: 0x9a3dff,
}
export const SHAPES = [
  ['solid', 'Collision Boxes', 'Everything you can stand on or bump into. Yellow is under you.'],
  [
    'edge',
    'Edge Jump Zones',
    'Jump inside the purple band while running at the edge. Arrows show it on open ground.',
  ],
  [
    'pickup',
    'Pickup Ranges',
    'Where your middle has to be. Rings reach further just after landing or in a Super Jump.',
  ],
  ['gate', 'Level Gates', 'The areas that count as reaching a gate, checkpoint or finish.'],
]

export function createShapes({
  scene,
  camera,
  freeCamera,
  pos,
  player,
  session,
  race,
  route,
  ...world
}) {
  const { platforms, rings, bolts, tide, abilities, surface, water, region } = world
  const config = { solid: false, edge: false, pickup: false, gate: false }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {}
    for (const key of Object.keys(config)) config[key] = saved[key] === true
  } catch {}

  const group = new T.Group()
  const lines = new T.BufferGeometry(),
    tops = new T.BufferGeometry()
  const material = (opacity, depthTest) =>
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      depthTest,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    })
  const clear = new T.LineSegments(lines, material(1, true))
  // Fainter where something is in front.
  const hidden = new T.LineSegments(lines, material(0.16, false))
  const fill = new T.Mesh(
    tops,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
      fog: false,
    }),
  )
  const runner = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(HALF * 2, TALL, HALF * 2).translate(0, TALL / 2, 0)),
    new T.LineBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false, fog: false }),
  )
  runner.matrixAutoUpdate = false
  // Read the position as it's drawn, so the box never trails behind.
  runner.onBeforeRender = () => {
    runner.matrixWorld.makeTranslation(pos.x, pos.y, pos.z)
    // Purple while a jump right now would be an edge jump.
    const ready = config.edge && player.edgeTime > 0 && (player.ground || player.grace > 0)
    runner.material.color.set(ready ? COLORS.edge : 0xffffff)
  }
  // Reaches as far ahead as the game looks. Past the edge means it's armed.
  const feeler = new T.LineSegments(
    new T.BufferGeometry().setFromPoints(
      [
        [0, 0, 0],
        [0, 0, LOOK],
        [-0.16, 0, LOOK],
        [0.16, 0, LOOK],
      ].map(([x, y, z]) => new T.Vector3(x, y + 0.06, z)),
    ),
    runner.material,
  )
  feeler.matrixAutoUpdate = false
  feeler.onBeforeRender = () => {
    const speed = Math.hypot(player.vx, player.vz)
    const size = config.edge && player.ground && speed >= 3 ? 1 : 0
    feeler.matrixWorld
      .makeRotationY(Math.atan2(player.vx, player.vz))
      .scale(new T.Vector3(size, size, size))
      .setPosition(pos.x, pos.y, pos.z)
  }
  group.add(fill, hidden, clear, runner, feeler)
  for (const o of group.children) {
    o.frustumCulled = false
    o.renderOrder = 50
  }

  let points, colors, faces, faceColors, ink
  const line = (a, b) => {
    points.push(...a, ...b)
    colors.push(ink.r, ink.g, ink.b, ink.r, ink.g, ink.b)
  }
  const loop = (outline, y) =>
    outline.forEach(([x, z], i) => {
      const [nx, nz] = outline[(i + 1) % outline.length]
      line([x, y, z], [nx, y, nz])
    })
  // An upright shape from a flat outline.
  function prism(outline, bottom, top, posts = 1, solid = false) {
    loop(outline, bottom)
    loop(outline, top)
    outline.forEach(([x, z], i) => {
      if (i % posts === 0) line([x, bottom, z], [x, top, z])
    })
    if (!solid) return
    for (let i = 1; i < outline.length - 1; i++)
      for (const [x, z] of [outline[0], outline[i], outline[i + 1]]) {
        // Just above the deck, or the two flicker.
        faces.push(x, top + 0.02, z)
        faceColors.push(ink.r, ink.g, ink.b, FILL)
      }
  }
  const circle = (x, z, r, sides = 24) =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2
      return [x + r * Math.cos(a), z + r * Math.sin(a)]
    })
  // A box grown by a margin, with the round corners that margin gives.
  const rounded = ({ x, z, w, d }, r, steps = r ? 5 : 1) =>
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].flatMap(([sx, sz], quarter) =>
      Array.from({ length: steps }, (_, i) => {
        const a = (quarter + i / Math.max(1, steps - 1)) * (Math.PI / 2)
        return [x + (sx * w) / 2 + r * Math.cos(a), z + (sz * d) / 2 + r * Math.sin(a)]
      }),
    )

  const near = (x, z, size = 0) => {
    const middle = freeCamera.on ? camera.position : pos
    return Math.hypot(x - middle.x, z - middle.z) < RANGE + size
  }

  // How far down each shape blocks you, as in underDeck in collision.js.
  function bottomOf(p) {
    if (p.bottom !== undefined) return p.bottom
    if (p.kind === 'bridge') return p.y - 2.6 + TALL
    return Math.min(p.y - 0.2, surface.height(p.x, p.z) - 0.5)
  }
  function drawSolid() {
    for (const p of platforms) {
      if (!near(p.x, p.z, Math.hypot(p.w, p.d) / 2)) continue
      ink = new T.Color(
        player.ground === p ? COLORS.under : p.kind === 'tree' ? COLORS.tree : COLORS.solid,
      )
      if (p.faces) {
        for (const [a, b] of edgesOf(p)) line(a, b)
        continue
      }
      if (p.kind === 'bend') {
        const at = (t, r) => [
          p.x + r * (p.fx * Math.sin(t) - p.bx * Math.cos(t)),
          p.z + r * (p.fz * Math.sin(t) - p.bz * Math.cos(t)),
        ]
        const steps = Array.from({ length: 13 }, (_, i) => (i / 12) * p.arc)
        const outline = [
          ...steps.map((t) => at(t, p.r)),
          ...steps.reverse().map((t) => at(t, p.r + 2)),
        ]
        prism(outline, p.y - 20, p.y, 4)
        continue
      }
      // Round shapes measure to the runner's centre, so take their margin off.
      const outline = p.radius ? circle(p.x, p.z, p.radius - HALF) : rounded(p, 0)
      prism(outline, bottomOf(p), p.y, p.radius ? 6 : 1, true)
    }
  }
  const quad = (y, a, b, c, d) => {
    for (const [x, z] of [a, b, c, a, c, d]) {
      faces.push(x, y, z)
      faceColors.push(ink.r, ink.g, ink.b, EDGE_FILL)
    }
  }
  // The band within reach of an edge when you run straight at it. Coming in at
  // an angle, the feeler has to cross the edge, so the band is a little thinner.
  function drawEdges() {
    ink = new T.Color(COLORS.edge)
    for (const p of platforms) {
      if (p.kind === 'start' || p.kind === 'bend' || p.kind === 'tree' || p.faces) continue
      if (!near(p.x, p.z, Math.hypot(p.w, p.d) / 2)) continue
      const y = p.y + 0.04
      const w = Math.max(0, p.w / 2 - LOOK),
        d = Math.max(0, p.d / 2 - LOOK)
      // Round decks use the same square rule, cut to the circle.
      const sides = p.radius ? 48 : 4
      const outer = p.radius ? circle(p.x, p.z, p.radius, sides) : rounded(p, 0)
      const inner = p.radius
        ? outer.map(([x, z]) => {
            const dx = x - p.x,
              dz = z - p.z
            const k = Math.min(1, w / (Math.abs(dx) || 1e-9), d / (Math.abs(dz) || 1e-9))
            return [p.x + dx * k, p.z + dz * k]
          })
        : rounded({ x: p.x, z: p.z, w: w * 2, d: d * 2 }, 0)
      loop(inner, y)
      outer.forEach((_, i) => {
        const j = (i + 1) % sides
        quad(y, outer[i], outer[j], inner[j], inner[i])
      })
    }
    drawSlopes()
  }
  // Open ground has no edge line, so mark spots with the way to run from them.
  const slopes = new Map()
  let slopesOf = null
  function drawSlopes() {
    // The ground is the same until another world or level is built.
    const place = region.worldIndex + ':' + session.mode
    if (slopesOf !== place) slopes.clear()
    slopesOf = place
    const middle = freeCamera.on ? camera.position : pos
    const cx = Math.round(middle.x / GRID),
      cz = Math.round(middle.z / GRID),
      n = Math.ceil(GROUND_RANGE / GRID)
    for (let i = cx - n; i <= cx + n; i++)
      for (let j = cz - n; j <= cz + n; j++) {
        if (Math.hypot(i - cx, j - cz) > n) continue
        const key = i + ':' + j
        if (!slopes.has(key)) slopes.set(key, steepest(i * GRID, j * GRID))
        const spot = slopes.get(key)
        if (!spot) continue
        const { x, y, z, dx, dz } = spot
        const tip = [x + dx, y, z + dz]
        line([x, y, z], tip)
        for (const side of [-0.3, 0.3])
          line(tip, [x + dx * 0.65 + dz * side, y, z + dz * 0.65 - dx * side])
      }
  }
  function steepest(x, z) {
    if (water.wet(x, z)) return null
    const y = surface.height(x, z)
    let best = y - GROUND_DROP,
      found = null
    for (let i = 0; i < 12; i++) {
      const dx = Math.sin((i * Math.PI) / 6),
        dz = Math.cos((i * Math.PI) / 6)
      const ahead = surface.height(x + dx * GROUND_LOOK, z + dz * GROUND_LOOK)
      if (ahead >= best) continue
      best = ahead
      found = { x, y: y + 0.12, z, dx, dz }
    }
    return found
  }
  function drawPickups() {
    ink = new T.Color(COLORS.pickup)
    const range = (x, y, z, r, up) => {
      if (near(x, z)) prism(circle(x, z, r, 20), y - up, y + up, 5)
    }
    for (const { visible, position: p } of rings)
      if (visible) range(p.x, p.y, p.z, mechanics.pickups.reach, 2.12)
    for (const b of bolts) if (b.cooldown <= 0) range(b.o.position.x, b.y, b.o.position.z, 1.6, 1.7)
    if (!session.mode)
      for (const { root } of tide.items)
        if (root.visible) range(root.position.x, root.position.y, root.position.z, 1.47, 1.86)
    for (const { x, y, z, root, refill, kind } of abilities.items)
      if (root.visible)
        // Powers are measured from 1.55 m up, not from the middle.
        range(x, y - 0.55, z, refill ? 3.8 : kind === 'surf' ? 2.15 : 1.55, refill ? 3.2 : 1.7)
  }
  function drawHoop(p) {
    const r = p.radius + (session.mode === 27 || session.mode === 28 ? 2 : 1)
    const outline = Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2
      return [r * Math.cos(a), r * Math.sin(a) + (Math.sin(a) > 0 ? 2.75 : 0)]
    })
    const at = ([side, up], depth) => [
      p.x + side * p.nz + depth * p.nx,
      p.y + up,
      p.z - side * p.nx + depth * p.nz,
    ]
    outline.forEach((spot, i) => {
      for (const depth of [-1.5, 1.5]) line(at(spot, depth), at(outline[(i + 1) % 32], depth))
      if (i % 4 === 0) line(at(spot, -1.5), at(spot, 1.5))
    })
  }
  function drawGates() {
    ink = new T.Color(COLORS.gate)
    if (!session.mode || race.won) return
    for (const p of route) {
      if (p.order % 4 || p.order < race.nextGate || !near(p.x, p.z, 60)) continue
      p.airLine?.slice(p.airIndex).forEach(drawHoop)
      if (p.hoop) drawHoop(p)
      else if (p.kind === 'finish')
        prism(p.pool ? circle(p.x, p.z, p.poolRadius) : rounded(p, 0), p.y, p.y + 0.05)
      else prism(rounded(p, p.aerial ? 4 : p.kind === 'check' ? 2.4 : 1.75), p.y - 1.25, p.y + 4.75)
    }
  }

  function draw() {
    points = []
    colors = []
    faces = []
    faceColors = []
    if (config.solid) drawSolid()
    if (config.edge) drawEdges()
    if (config.pickup) drawPickups()
    if (config.gate) drawGates()
    const put = (geometry, spots, tints, size) => {
      geometry.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
      geometry.setAttribute('color', new T.Float32BufferAttribute(tints, size))
    }
    // Free the old buffers. Each redraw can be a different size.
    lines.dispose()
    tops.dispose()
    put(lines, points, colors, 3)
    put(tops, faces, faceColors, 4)
  }

  let timer = 0
  const anyOn = () => Object.values(config).some(Boolean)
  function sync() {
    clearInterval(timer)
    if (!anyOn()) {
      scene.remove(group)
      return
    }
    scene.add(group)
    draw()
    // Often enough to follow a fast flight without rebuilding every frame.
    timer = setInterval(draw, 200)
  }
  function set(patch) {
    Object.assign(config, patch)
    try {
      localStorage.setItem(KEY, JSON.stringify(config))
    } catch {}
    sync()
  }
  sync()

  return {
    config,
    set,
    get on() {
      return anyOn()
    },
    // The shortcut hides everything, or brings back what was showing.
    toggle() {
      const last = this.last || { solid: true }
      if (anyOn()) {
        this.last = { ...config }
        set(Object.fromEntries(Object.keys(config).map((key) => [key, false])))
      } else set(last)
      return anyOn()
    },
    get size() {
      return { lines: points?.length / 6 || 0, region: region.worldIndex }
    },
    group,
  }
}
