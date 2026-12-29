import {
  beds,
  bottomOf,
  isHeight,
  isHollow,
  heightOf,
  isRaised,
  levelFor,
  pieceDefaults,
  pieceName,
  pieceShapes,
  pieceLimits,
  startOf,
} from '../../worlds/format/land-pieces.js'
import { pieceLook } from '../library.js'
import { groundOf, surfaces } from '../../worlds/format/surfaces.js'

const percent = (v) => Math.round(v * 100) + '%',
  metres = (v) => (+v ? v + ' m' : 'None'),
  lerp = (a, b, t) => a + (b - a) * t
const height = ({ shape }) => isHeight(shape)
// The settings of a land piece one by one: the name, what each end means, how the value is
// written, and which shapes have it.
export const pieceControls = {
  sharp: {
    name: 'Sharpness',
    ends: ['Rounded', 'Sharp'],
    says: percent,
    used: (o) => !isHollow(o.shape),
  },
  bumps: { name: 'Weathering', ends: ['Smooth', 'Rugged'], says: percent, used: () => true },
  cliffs: { name: 'Cliffs', ends: ['None', 'Tall ledges'], says: percent, used: height },
  spread: {
    name: 'Foot',
    ends: ['Sharp', 'Runs out'],
    says: metres,
    used: (o) => o.joined !== false && !o.hollow,
  },
  soft: { name: 'Joins', ends: ['Tight', 'Flowing'], says: metres, used: () => true },
}

// ---- The bar's two broad sliders
// Each moves several settings together. Halfway along is how the shape comes, and the ends
// are as far as it looks good.
const usual = ({ shape }, key) => startOf(shape).options[key] ?? pieceDefaults[key] ?? 0
const feels = {
  landEdges: {
    reads: 'bumps',
    low: { bumps: 0, sharp: 0.1, cliffs: 0 },
    high: { bumps: 1, sharp: 1, cliffs: 0.85 },
  },
  landBlend: { reads: 'soft', low: { soft: 0, spread: 0 }, high: null },
}
const highest = (o, id, key) =>
  feels[id].high?.[key] ?? Math.min(pieceLimits[key][1], Math.max(8, usual(o, key) * 2))
const feelAt = (o, id, key, t) =>
  t < 0.5
    ? lerp(feels[id].low[key], usual(o, key), t * 2)
    : lerp(usual(o, key), highest(o, id, key), t * 2 - 1)
function feelOf(o, id) {
  const key = feels[id].reads,
    [low, middle, high] = [feels[id].low[key], usual(o, key), highest(o, id, key)]
  return o[key] <= middle
    ? (0.5 * (o[key] - low)) / (middle - low || 1)
    : 0.5 + (0.5 * (o[key] - middle)) / (high - middle || 1)
}

const freshBottom = (o) => {
  for (const key of ['deep', 'flat', 'tipX', 'tipZ', 'lowBumps', 'lowSurface'])
    o[key] = pieceDefaults[key]
}

// What each way offers. A rock is the one shape that does both.
const ways = {
  add: ['cone', 'ridge', 'mound', 'mesa', 'island', 'ball'],
  carve: ['cave', 'passage', 'ball', 'pool'],
}
const carves = (o) => isHollow(o.shape) || !!o.hollow
// How far each sort is sunk into the ground, as a share of its height.
const sunk = (o) => (o.shape === 'pool' ? 1 : carves(o) ? 0.45 : 0)

const fills = [
  ['fillNone', null],
  ['fillWater', 'Water'],
  ['fillLava', 'Lava'],
]

// The bar along the bottom for selected land.
export function createPiecePanel(studio) {
  const { $, change, current, everyone, isGroup, randomSeed, redraw } = studio
  const some = () => everyone().filter((o) => o?.kind === 'Land')
  function label(key) {
    $('piece-' + key + 'Out').textContent = pieceControls[key].says($('piece-' + key).value)
  }

  // ---- Showing it
  // The number and colour fields are the ones every piece uses. They move to where they are
  // needed, so there is only ever one of each.
  function house(land) {
    $(land ? 'landPlace' : 'numbersHome').append($('numbers'))
    $(land ? 'landLook' : 'lookHome').append($('lookConfig'))
  }
  // Whether the selection is only land, which has the bar instead of the panel.
  const isLand = () => {
    const all = current() ? everyone() : []
    return all.length > 0 && all.every((o) => o?.kind === 'Land')
  }
  let housed = null
  function landBar(on) {
    if (on !== housed) house((housed = on))
    $('work').classList.toggle('land', on)
    $('landBar').hidden = !on
    if (on) show(some())
  }
  function show(all) {
    const [o] = all,
      one = !isGroup(),
      i = one ? studio.pointChosen() : -1,
      point = o.points?.[i],
      hollow = all.every(carves)
    $('landOne').hidden = !one || !!point
    $('landMany').hidden = one
    $('landPoint').hidden = !point
    const low = one && studio.shapingBottom()
    $('landFeel').hidden = !!point || low
    $('landLow').hidden = !!point || !low
    $('landGround').hidden = low
    $('landBottom').hidden = !one
    $('landBottom').classList.toggle('on', low)
    $('landBottom').setAttribute('aria-pressed', String(low))
    if (low) {
      $('lowBumps').value = o.lowBumps ?? o.bumps
      $('lowFlat').value = bottomOf(o).flat
      $('lowSurface').value = o.lowSurface ?? 'auto'
    }
    if (one && !point) shapes(o)
    if (!one) {
      const forms = studio.landforms().filter((form) => form.members.some((p) => all.includes(p)))
      $('landCount').textContent = all.length + ' shapes'
      $('landParts').textContent =
        forms.length === 1 ? 'One landform' : 'In ' + forms.length + ' landforms'
      $('landJoin').disabled =
        forms.length === 1 && !!o.group && all.every((p) => p.group === o.group)
      $('landSplit').disabled = forms.length === all.length
    }
    if (point) {
      $('pointReach').value = point[6]
      $('pointReachOut').textContent = percent(point[6])
    }
    for (const id of Object.keys(feels)) $(id).value = feelOf(o, id)
    const raised = all.some(isRaised)
    $('landSlope').hidden = !raised
    if (raised) $('piece-flare').value = all.find(isRaised).flare ?? pieceDefaults.flare
    const ground = isRaised(o) ? 'groundExtend' : o.joined !== false ? 'groundJoin' : 'groundApart'
    for (const id of ['groundApart', 'groundJoin', 'groundExtend'])
      $(id).classList.toggle('on', id === ground)
    // Islands hang free, and hollows only cut.
    $('landGround').firstElementChild.hidden = hollow || all.every((p) => p.shape === 'island')
    $('landCuts').parentElement.hidden = !hollow
    $('landCuts').checked = o.joined !== false
    $('landFill').hidden = !hollow
    $('landLevel').hidden = !hollow || !all.some((p) => p.liquid)
    if (hollow) {
      const filled = all.find((p) => p.liquid)
      for (const [id, liquid] of fills) $(id).classList.toggle('on', (o.liquid ?? null) === liquid)
      if (filled)
        $('piece-level').value = levelFor(
          filled,
          studio.basins.filling(filled)?.level ?? heightOf(filled, filled.level),
        )
    }
    const { world } = studio.draft,
      bed = o.surface === 'ground' && beds[o.liquid],
      tone = surfaces[bed || o.surface] ?? surfaces[world ? groundOf(world) : 'grass'],
      own = o.color !== '#ffffff' && o.color
    $('landSurface').children[0].style.background =
      own || (o.surface === 'ground' && !bed && world?.ground.color) || tone.color
    $('landSurface').children[1].textContent = o.surface === 'ground' ? 'Ground' : tone.name
    $('pieceSurface').value = o.surface
    $('pieceSides').value = o.sides
    for (const [key, { used }] of Object.entries(pieceControls)) {
      $('piece-' + key).value = o[key]
      $('piece-' + key).parentElement.hidden = !all.some(used)
      label(key)
    }
    $('pointsClear').hidden = !all.some((p) => p.points?.length)
    $('landAlone').hidden = !one || !!point || !mates(o)
  }
  const mates = (o) =>
    studio.landforms().find((form) => form.members.includes(o))?.members.length > 1
  // Its pictures: the shapes of the way it works now.
  let shown = ''
  function shapes(o) {
    const way = carves(o) ? 'carve' : 'add'
    $('landAdd').classList.toggle('on', way === 'add')
    $('landCarve').classList.toggle('on', way === 'carve')
    // One from before keeps its picture beside the rest while it is selected.
    const all = ways[way].includes(o.shape) ? ways[way] : [o.shape, ...ways[way]]
    if (shown !== all.join()) {
      shown = all.join()
      $('landShape').replaceChildren(
        ...all.map((id) => {
          const b = document.createElement('button'),
            name =
              { peak: 'Mountain', ball: way === 'carve' ? 'Hollow' : 'Rock' }[id] ??
              pieceShapes[id].name
          b.dataset.shape = id
          b.title = name
          b.innerHTML = '<span class="shot"></span><b></b>'
          b.lastChild.textContent = name
          b.onclick = () => turnInto(id)
          studio.thumbnail(b.firstChild, () => pieceLook(id), 'piece-' + id)
          return b
        }),
      )
    }
    for (const b of $('landShape').children) b.classList.toggle('on', b.dataset.shape === o.shape)
  }

  // ---- Changing its shape
  // Keeps its size and place. Points only carry over to a shape of the same sort.
  function turnInto(shape, hollow = carves(current())) {
    const o = current(),
      was = carves(o)
    if (o.shape === shape && was === (isHollow(shape) || hollow)) return
    change()
    const { options } = startOf(shape),
      named = o.name !== pieceName(o),
      depth = sunk(o),
      now = isHollow(shape) || (hollow && shape === 'ball')
    if (now !== was || isHeight(shape) !== isHeight(o.shape)) {
      delete o.points
      freshBottom(o)
    }
    Object.assign(o, { cliffs: 0, sharp: 0.5 }, options, { shape })
    // It stays connected the way it was, where the shape can be.
    if (options.joined === false) o.joined = false
    else if (now !== was) o.joined = true
    o.hollow = now
    o.raised = !now && (was ? !!last.get(o.id)?.raised : !!o.raised)
    if (!now) o.liquid = null
    if (!named) o.name = pieceName(o)
    // Hollows are centred on the ground, basins open at it, and land stands on it.
    o.y += (depth - sunk(o)) * o.h
    if (!isHeight(shape)) o.leanX = o.leanZ = 0
    redraw()
  }
  // Going back to the other way brings back the shape it had there.
  const last = new Map()
  function way(next) {
    const o = current(),
      now = carves(o) ? 'carve' : 'add'
    if (now === next) return
    const kept = last.get(o.id) ?? {}
    kept[now] = o.shape
    if (now === 'add') kept.raised = !!o.raised
    last.set(o.id, kept)
    turnInto(kept[next] ?? (next === 'carve' ? 'cave' : 'mound'), next === 'carve')
  }
  $('landAdd').onclick = () => way('add')
  $('landCarve').onclick = () => way('carve')

  // ---- Its settings
  // Sliders show the change as you drag, and undo as one step.
  function slide(id, apply) {
    const input = $(id)
    let sliding = false
    input.oninput = () => {
      if (!some().length) return
      if (!sliding) change()
      sliding = true
      apply(Number(input.value))
      studio.sketchLandPieces()
    }
    input.onchange = () => {
      sliding = false
      redraw()
    }
  }
  for (const key of Object.keys(pieceControls))
    slide('piece-' + key, (value) => {
      for (const o of some()) o[key] = value
      label(key)
    })
  // Its bottom has an edge, a shape and a surface of its own.
  slide('lowBumps', (value) => {
    for (const o of some()) o.lowBumps = value
  })
  slide('lowFlat', (value) => {
    for (const o of some()) o.flat = value
  })
  edit('lowSurface', 'onchange', (o, { value }) => (o.lowSurface = value))
  edit('lowReset', 'onclick', freshBottom)
  $('landBottom').onclick = () => studio.shapeBottom(!studio.shapingBottom())
  slide('piece-flare', (value) => {
    for (const o of some()) if (isRaised(o)) o.flare = value
  })
  for (const [id, { low }] of Object.entries(feels))
    slide(id, (value) => {
      for (const o of some())
        for (const key of Object.keys(low))
          o[key] = Math.round(feelAt(o, id, key, value) * 100) / 100
    })
  slide('pointReach', (value) => {
    const o = current(),
      i = studio.pointChosen()
    if (i < 0) return
    o.points = o.points.map((p, k) => (k === i ? [...p.slice(0, 6), value] : p))
    $('pointReachOut').textContent = percent(value)
  })
  function edit(id, event, apply) {
    $(id)[event] = () => {
      if (!some().length) return
      change()
      for (const o of some()) apply(o, $(id))
      redraw()
    }
  }
  const connect = (id, joined, raised) =>
    edit(id, 'onclick', (o) => {
      if (o.shape === 'island') return
      o.joined = joined
      o.raised = raised && !carves(o)
    })
  connect('groundApart', false, false)
  connect('groundJoin', true, false)
  connect('groundExtend', true, true)
  // What a hollow is filled with. Those that share their liquid change together.
  for (const [id, liquid] of fills)
    edit(id, 'onclick', (o) => {
      if (!carves(o)) return
      // Emptying one leaves the rest as they are.
      const all = liquid ? studio.basins.sharing(o) : [{ piece: o }]
      studio.basins.turn(all, liquid)
    })
  let sharing = null
  slide('piece-level', (value) => {
    sharing ??= some().flatMap((o) => (o.liquid ? [[o, studio.basins.sharing(o)]] : []))
    for (const [o, pools] of sharing) studio.basins.pour(pools, heightOf(o, value))
  })
  $('piece-level').addEventListener('change', () => (sharing = null))
  edit('landCuts', 'onchange', (o, { checked }) => (o.joined = checked))
  edit('pieceSurface', 'onchange', (o, { value }) => (o.surface = value))
  edit('pieceSides', 'onchange', (o, { value }) => (o.sides = value))
  edit('pieceSeed', 'onclick', (o) => (o.seed = randomSeed()))
  edit('pointsClear', 'onclick', (o) => delete o.points)
  $('pointRemove').onclick = () => studio.removePoint()

  // ---- Which shapes belong together
  function newGroup() {
    const used = studio.names() ?? new Set()
    for (const p of studio.draft.objects) if (p.group) used.add(p.group)
    for (const id of Object.keys(studio.draft.groups ?? {})) used.add(id)
    let n = 1
    while (used.has('land-' + n)) n++
    return 'land-' + n
  }
  // One of them may be a landform with a name already, which the rest then join.
  $('landJoin').onclick = () => {
    const all = some()
    if (all.length < 2) return
    change()
    const names = all.map((o) => o.group).filter(Boolean),
      group = names.find((id) => studio.draft.groups?.[id]) ?? names[0] ?? newGroup()
    for (const o of all) o.group = group
    studio.selected = group
    redraw()
  }
  function separate(all) {
    change()
    for (const o of all) o.group = newGroup()
    redraw()
  }
  $('landSplit').onclick = () => {
    const all = some()
    studio.picks = new Set(all.map((o) => o.id))
    studio.selected = '*'
    separate(all)
  }
  $('landAlone').onclick = () => {
    separate([current()])
  }
  for (const [id, like] of Object.entries({
    landDrop: 'ground',
    landCopy: 'clone',
    landDelete: 'delete',
    landKeep: 'saveVariant',
  }))
    $(id).onclick = () => $(like).onclick()
  Object.assign(studio, { landBar, isLand })
}
