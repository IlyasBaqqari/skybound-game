import { brushLimits } from '../../worlds/format/brush.js'
import { strokeLimits } from '../../worlds/format/mould.js'
import { createStrokes } from './strokes.js'
import { liquids, zoneShapes } from '../../worlds/format/format.js'

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

// The terrain brushes, and the older tool for pools.
export function createBrushes(studio) {
  const { $, isArea, lands, layer, models, number, orbit, select, tool } = studio
  function pour(way) {
    for (const k of ['carve', 'hollow']) $(k).classList.toggle('on', k === way)
    $('poolRadius').parentElement.hidden = way === 'hollow'
    $('liquidInfo').textContent =
      way === 'carve'
        ? 'Click the ground to dig and fill a pool. Dig beside existing water to extend it.'
        : 'Click inside a hollow to fill it up to the chosen depth, or to its lowest rim.'
  }
  $('carve').onclick = () => pour('carve')
  $('hollow').onclick = () => pour('hollow')
  pour('carve')
  // Each tool: what it does, the sliders it uses with their starting values, and the tool
  // Shift turns it into while you hold it.
  const sculpting = {
    Raise: {
      help: 'Drag to lift the land. One drag lifts it evenly. Hold still to keep going up.',
      use: { worldRadius: 14, strength: 4, hardness: 0.1, uneven: 0, jagged: 0.3 },
      strength: 'Height',
      flip: 'Lower',
    },
    Lower: {
      help: 'Drag to sink the land. Hold still to keep going down.',
      use: { worldRadius: 14, strength: 4, hardness: 0.1, uneven: 0, jagged: 0.3 },
      strength: 'Depth',
      flip: 'Raise',
    },
    Level: {
      mode: 'Flatten',
      help: 'Makes everything as high as the spot where you start. Raise it to build a plateau.',
      use: { worldRadius: 16, lift: 0, hardness: 0.6, uneven: 0, jagged: 0.3 },
    },
    Slope: {
      help: 'Drag from one place to another for a smooth ramp between them.',
      use: { worldRadius: 8, hardness: 0.5 },
    },
    Smooth: {
      help: 'Softens bumps and sharp edges.',
      use: { worldRadius: 14, amount: 0.7, hardness: 0 },
    },
    Roughen: {
      help: 'Adds natural bumps. Hold still to make them bigger.',
      use: { worldRadius: 20, strength: 1.5, hardness: 0.2, uneven: 0, jagged: 0.3 },
      strength: 'Bump height',
      flip: 'Smooth',
    },
    Terrace: {
      help: 'Cuts slopes into steps.',
      use: { worldRadius: 24, strength: 4, hardness: 0.5, uneven: 0, jagged: 0.3 },
      strength: 'Step height',
    },
    Erase: {
      mode: 'Restore',
      help: 'Takes your sculpting away and brings back the landscape underneath.',
      use: { worldRadius: 14, amount: 1, hardness: 0.3 },
    },
    Dig: {
      help: 'Digs straight in where you look. Drag for a trench, or hold still to go deeper.',
      use: { worldRadius: 6, strength: 3, hardness: 0.4, uneven: 0, jagged: 0.3 },
      strength: 'Depth',
      flip: 'Grow',
      along: 'view',
      ball: true,
      solid: true,
    },
    Grow: {
      help: 'Builds the land out the way it faces: up from the ground or sideways from a cliff. Hold still to keep going.',
      use: { worldRadius: 6, strength: 3, hardness: 0.2, uneven: 0, jagged: 0.3 },
      strength: 'Height',
      flip: 'Dig',
      along: 'land',
      ball: true,
      solid: true,
    },
    Tunnel: {
      help: 'Drag from one side of a hill to the other to cut straight through.',
      use: { worldRadius: 5 },
      ball: true,
    },
  }
  const radiusOf = (id) =>
    sculpting[id].solid
      ? strokeLimits.radius
      : sculpting[id].ball
        ? brushLimits.dig
        : brushLimits.radius
  const modeOf = (id) => sculpting[id]?.mode ?? id,
    sliders = ['worldRadius', 'strength', 'lift', 'amount', 'hardness', 'uneven', 'jagged']
  // Which tool this press uses. Shift gives the opposite, and Cmd or Ctrl smooths.
  function strokeFor(e = {}) {
    const { flip } = sculpting[studio.brush] ?? {},
      id = e.metaKey || e.ctrlKey ? 'Smooth' : e.shiftKey && flip ? flip : studio.brush
    return { id, mode: modeOf(id), ball: !!sculpting[id]?.ball, solid: !!sculpting[id]?.solid }
  }
  let lastBrush = 'Raise'
  let lastLiquid = 'Water'
  function landTool(id) {
    select(null)
    orbit.mouseButtons.LEFT = null
    $('select').classList.remove('on')
    if (id === 'Paths' || id === 'Region') {
      studio.brush = id
      return
    }
    if (liquids.includes(id)) {
      studio.liquid = lastLiquid = id
      $('pond').classList.toggle('on', id === 'Water')
      $('magma').classList.toggle('on', id === 'Lava')
      $('hint').textContent = 'Click the ground to add ' + id.toLowerCase()
      return
    }
    const { help, use, strength: title } = sculpting[id]
    // Every tool keeps its own settings.
    for (const key of sliders)
      if (key in (sculpting[studio.brush]?.use ?? {}))
        sculpting[studio.brush].use[key] = +$(key).value
    studio.brush = lastBrush = id
    $('worldRadius').limit(...radiusOf(id))
    $('strength').limit(...(sculpting[id].solid ? strokeLimits.strength : brushLimits.strength))
    for (const key of sliders) {
      $(key).parentElement.hidden = !(key in use)
      if (key in use) $(key).value = use[key]
      $(key).oninput()
    }
    if (title) $('strengthName').textContent = title
    $('brushTall').parentElement.hidden = id !== 'Tunnel'
    $('brushInfo').textContent = help
    tipButtons()
    for (const b of $('brushes').querySelectorAll('button'))
      b.classList.toggle('on', b.textContent === id)
    const { flip } = sculpting[id]
    $('hint').textContent =
      id +
      ' · [ ] size' +
      (flip ? ' · Shift ' + flip.toLowerCase() + 's' : '') +
      ' · ⌘ smooths · Alt-drag to orbit'
  }
  // The brush's outline, and whether it works on the ground, on shapes or both.
  let tip = 'round'
  let target = 'both'
  const targetHelp = {
    both: 'Everything under the brush, so hills and the ground change together.',
    ground: 'Only the base ground. Old shapes stay as they are, even where they overlap.',
    shapes: 'Only the old shapes. The ground around them stays as it is.',
  }
  function tipButtons() {
    for (const b of $('brushTips').children) {
      b.classList.toggle('on', b.dataset.tip === tip)
      // Nothing holds up the middle of a ring once it is dug.
      b.hidden = ball() && b.dataset.tip === 'ring'
    }
    const { solid: anywhere = false, along } = sculpting[studio.brush] ?? {}
    $('digWay').hidden = !anywhere
    $('alongView').classList.toggle('on', along === 'view')
    $('alongLand').classList.toggle('on', along === 'land')
    $('alongInfo').textContent =
      along === 'view'
        ? 'Straight along the way you are looking, whatever the land does.'
        : 'The way the land faces, so it goes straight down into flat ground from any angle.'
    // Only older worlds have shapes that these brushes work on.
    const plain = anywhere || !lands().length
    if (!lands().length) target = 'both'
    $('brushTarget').hidden = $('targetTitle').hidden = $('targetInfo').hidden = plain
    for (const id of ['Both', 'Ground', 'Shapes'])
      $('target' + id).classList.toggle('on', id.toLowerCase() === target)
    $('targetInfo').textContent = targetHelp[target]
  }
  $('brushTips').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    tip = b.dataset.tip
    tipButtons()
  }
  for (const id of ['Both', 'Ground', 'Shapes'])
    $('target' + id).onclick = () => {
      target = id.toLowerCase()
      tipButtons()
    }
  for (const [id, along] of [
    ['alongView', 'view'],
    ['alongLand', 'land'],
  ])
    $(id).onclick = () => {
      sculpting[studio.brush].along = along
      tipButtons()
    }
  // How smooth or jagged the edges are only matters once they are uneven.
  const slideUneven = $('uneven').oninput
  $('uneven').oninput = (e) => {
    slideUneven?.call($('uneven'), e)
    $('jaggedBox').hidden = !+$('uneven').value
  }
  // The edge changes with every stroke, and the highlight on the land shows the next one.
  const roll = () => Math.floor(Math.random() * 1000)
  let seed = roll()
  function edgeSettings(id) {
    if (!('uneven' in sculpting[id].use) || !('uneven' in sculpting[studio.brush].use)) return {}
    const uneven = number('uneven', 0, 1)
    return uneven ? { uneven, jagged: number('jagged', 0, 1), seed } : {}
  }
  function edgePreview(e, { direction }) {
    const { id, solid } = studio.painting ? studio.stroking : strokeFor(e),
      from = studio.strokeStart?.()
    return {
      ...edgeSettings(id),
      ...(from && { from }),
      ...(solid &&
        sculpting[id].along === 'view' && { sight: direction.clone().negate().toArray() }),
    }
  }
  // Only what differs from a plain round brush.
  function tipSettings() {
    const turn = number('brushTurn', 0, 360) % 360,
      stretch = number('stretch', 0.1, 10),
      tall = number('brushTall', 0.1, 10),
      op = {}
    if (tip !== 'round' && !(ball() && tip === 'ring')) op.tip = tip
    if (turn && (op.tip || stretch !== 1)) op.turn = turn
    if (stretch !== 1) op.stretch = stretch
    if (studio.brush === 'Tunnel' && tall !== 1) op.tall = tall
    return op
  }
  // The pages of the terrain tool: its tab, and what it shows.
  const landPages = {
    shapes: ['landShapes', 'shapePage'],
    scape: ['landScape', 'scapePage'],
    brushes: ['landBrushes', 'brushPage'],
    pools: ['landPools', 'poolPage'],
  }
  // Placing one or many works the same for assets and land, so they share its controls.
  const lendScatter = (page) =>
    page === 'shapePage' || page === 'keyCards'
      ? $(page === 'keyCards' ? 'pickupCards' : page).after($('scatterBox'))
      : $(page).children[0].after($('scatterBox'))
  // Water is a land shape now. The original worlds have no shapes, and some worlds still have
  // pools from before, so only those need this.
  function poolTab() {
    const { world, pools } = studio.draft
    $('landPools').hidden = !!world && !pools.length && studio.landPageName !== 'pools'
  }
  function landPage(name) {
    const { world, pools } = studio.draft
    if (name === 'pools' && world && !pools.length) name = 'shapes'
    // The original worlds keep the ground they came with.
    if (name === 'shapes' && !world) name = 'scape'
    $('landShapes').hidden = !world
    $('poolTools').hidden = !!world
    if (name === 'shapes') {
      lendScatter('shapePage')
      studio.variants.landCards()
    }
    studio.landPageName = name
    poolTab()
    for (const [key, [tab, page]] of Object.entries(landPages)) {
      $(page).hidden = key !== name
      $(tab).classList.toggle('on', key === name)
    }
    studio.landscape.outline()
    if (name === 'brushes') return landTool(lastBrush)
    if (name === 'pools' && !world) return landTool(lastLiquid)
    if (studio.brush || studio.liquid) select(null)
  }
  for (const [name, [tab]] of Object.entries(landPages)) $(tab).onclick = () => landPage(name)
  function openTool(key) {
    studio.routes.draw()
    studio.landscape.outline()
    if (key === 'library') lendScatter('palette')
    if (key === 'terrainTab') landPage(studio.landPageName)
    else if (key === 'pathsTab') studio.paths.open()
    else if (key === 'areasTab') select(isArea() ? studio.selected : null)
    else if (studio.brush || studio.liquid || isArea()) select(null)
    else tool('select')
    if (key === 'worldTab') studio.hub.render()
    if (key === 'keyTab') {
      studio.variants.keyCards()
      lendScatter('keyCards')
      studio.hub.render()
    }
    if (key === 'sceneTab') studio.hierarchy()
    $('landReadout').textContent = ''
  }
  for (const shape of zoneShapes)
    $('area-' + shape).onclick = () => {
      studio.areas.arm(shape)
      $('select').classList.remove('on')
      orbit.mouseButtons.LEFT = null
    }
  $('boundsShow').onchange = () => select(studio.selected)
  $('pond').onclick = () => landTool('Water')
  $('magma').onclick = () => landTool('Lava')
  $('brushes').onclick = (e) => {
    if (e.target.tagName === 'BUTTON') landTool(e.target.textContent)
  }
  // The ground or a land shape, whichever the pointer meets first.
  function landHit() {
    const ground = studio.volume.hit(studio.ray)
    if (target === 'ground' && !sculpting[studio.brush]?.solid)
      return { point: ground, shape: null }
    const [shape] = studio.ray.intersectObjects(
      lands()
        .map((o) => models.get(o.id))
        .filter(Boolean),
      true,
    )
    if (!shape || (ground && studio.ray.ray.origin.distanceTo(ground) <= shape.distance + 0.02))
      return { point: ground, shape: null }
    let root = shape.object
    while (root.parent !== layer) root = root.parent
    return { point: shape.point, shape: root.userData.id }
  }
  const ball = () => !!(studio.painting ? studio.stroking : strokeFor(studio.pointer ?? {}))?.ball
  // What the sliders say for the stroke in hand. A borrowed tool only brings settings that
  // aren't on show.
  function landSettings() {
    const { id } = studio.stroking,
      shown = sculpting[studio.brush].use,
      own = sculpting[id].use,
      read = (key) => (key in shown || !(key in own) ? +$(key).value : own[key])
    return {
      radius: clamp(+$('worldRadius').value, ...radiusOf(id)),
      strength: clamp(
        read('strength'),
        ...(sculpting[id].solid ? strokeLimits.strength : brushLimits.strength),
      ),
      amount: clamp(read('amount'), 0, 1),
      lift: read('lift'),
      hardness: clamp(read('hardness'), 0, 0.95),
      tip: { ...tipSettings(), ...edgeSettings(id) },
      target,
      along: sculpting[id].along,
    }
  }
  Object.assign(studio, { landTool, tipSettings, edgePreview, reseed: () => (seed = roll()) })
  Object.assign(studio, { openTool, landPage, poolTab, landHit, ball, strokeFor, landSettings })
  Object.assign(studio, createStrokes(studio))
}
