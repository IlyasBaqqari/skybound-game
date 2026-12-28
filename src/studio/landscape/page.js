import * as T from 'three'
import {
  arrangements,
  islandDefaults,
  islandGroups,
  isMade,
  makeIslands,
  untouched,
} from '../../worlds/format/islands.js'
import {
  areaLimits,
  coverSurfaces,
  layerDefaults,
  layerGroups,
  maxLayers,
  mixes,
  patterns,
  pictureSize,
} from '../../worlds/format/landscape.js'
import { objectLimit } from '../../worlds/format/format.js'
import { surfaces } from '../../worlds/format/surfaces.js'
import { iconNode, node } from '../dom.js'
import { drawLand } from './picture.js'
import { favourites, anySeed, landscapes, surprise, vary } from './presets.js'
import { createSurroundings, setAround } from './surroundings.js'

const percent = (v) => Math.round(v * 100) + '%',
  // Settings that aren't a share of something.
  units = {
    height: 'm',
    size: 'm',
    lift: 'm',
    rough: 'm',
    river: 'm',
    riverWidth: 'm',
    riverGap: 'm',
    spread: 'm',
    gap: 'm',
    rise: 'm',
    turn: '°',
    tilt: '°',
    stretch: '×',
    terraces: '',
    count: '',
  },
  write = (key, v) => (key in units ? v + (units[key] === 'm' ? ' m' : units[key]) : percent(v))

// The Landscape page of Terrain: the land of the whole world as settings, redrawn as you
// change them. The numbers are kept in the draft, so nothing here is ever final.
export function createLandscape(studio) {
  const { $, change, helpers, invalidate, notify, orbit, region, surface } = studio
  let chosen = 0,
    built = '',
    rows = [],
    spread = 0.35,
    others = [],
    keepUp = true
  const open = new Set(['Shape']),
    land = () => studio.draft.land,
    layers = () => land()?.layers ?? [],
    layer = () => layers()[chosen]
  function need() {
    return (studio.draft.land ??= { layers: [], cover: {} })
  }
  const islands = () => {
    const { world } = studio.draft
    return land()?.islands ? makeIslands(land().islands, world.ground.height, region.limit) : []
  }

  // ---- Changing the land
  // One gesture, such as a slider being dragged, is one undo step. While it lasts only the
  // bare land is drawn. The rest catches up when it ends.
  let gesture = null,
    timer = null,
    drawn = 0
  function sample(heights, x, z) {
    const { xGrid: X, zGrid: Z, stride } = surface.grid,
      cell = (axis, v) => {
        let lo = 0,
          hi = axis.length - 1
        while (hi - lo > 1) {
          const m = (lo + hi) >> 1
          if (axis[m] <= v) lo = m
          else hi = m
        }
        return [lo, T.MathUtils.clamp((v - axis[lo]) / (axis[lo + 1] - axis[lo]), 0, 1)]
      },
      [i, u] = cell(X, x),
      [j, v] = cell(Z, z),
      k = j * stride + i,
      mix = T.MathUtils.lerp
    return mix(
      mix(heights[k], heights[k + 1], u),
      mix(heights[k + stride], heights[k + stride + 1], u),
      v,
    )
  }
  function edit(apply, live = false) {
    const { draft } = studio
    if (!draft.world) return
    if (!gesture) {
      change()
      gesture = {
        made: new Map(islands().map((o) => [o.id, o])),
        bare: draft.world.ground.open,
        // Where everything stands on the land as it is now.
        stood: draft.objects.map((o) => [o, surface.height(o.x, o.z)]),
        was: studio.original.slice(),
      }
    }
    apply()
    if (live) {
      clearTimeout(timer)
      const wait = Math.max(0, drawn - performance.now())
      timer = setTimeout(sketch, wait)
      return
    }
    clearTimeout(timer)
    finish()
  }
  function sketch() {
    const from = performance.now()
    studio.sketchLand(3)
    // Leave the page as long to breathe as this took.
    drawn = performance.now() + (performance.now() - from)
    invalidate()
  }
  function finish() {
    const { draft } = studio,
      { made, bare, stood, was } = gesture,
      follow = keepUp && !bare && !draft.world.ground.open
    gesture = null
    if (land()?.clearing) {
      const { x, z } = studio.beginning()
      land().clearing.at = [+x.toFixed(2), +z.toFixed(2)]
    }
    studio.layGround()
    if (follow) carry(was)
    studio.rebuildTerrain()
    if (follow)
      for (const [o, y] of stood) {
        // Whatever is up in the air was put there on purpose.
        if (o.shape === 'island' || o.float || Math.abs(o.y - y) > 2.5) continue
        o.y = +(o.y + surface.height(o.x, o.z) - y).toFixed(3)
      }
    // Make the islands again, leaving alone any that were changed by hand.
    const next = islands()
    if (made.size || next.length) {
      const kept = draft.objects.filter((o) => !isMade(o.id) || !untouched(o, made.get(o.id))),
        used = new Set(kept.map((o) => o.id))
      draft.objects = [...kept, ...next.filter((o) => !used.has(o.id))].slice(0, objectLimit)
    }
    studio.hub.render()
    studio.paths.paint()
    studio.redraw()
    studio.minimap.refresh()
    render()
  }
  // Brushwork at a fixed height, holes and pools follow the land they were made in.
  function carry(was) {
    const { draft } = studio,
      by = (x, z) => sample(studio.original, x, z) - sample(was, x, z)
    draft.brushes = draft.brushes.map((b) => {
      const [x, z] = b.path?.[0] ?? [b.x, b.z],
        dy = by(x, z)
      if (!dy || b.y === undefined) return b
      const next = { ...b, y: b.y + dy }
      if (b.end !== undefined) next.end = b.end + by(...b.path.at(-1))
      return next
    })
    draft.volumes = draft.volumes.map((b) => {
      const dy = by(b.x, b.z)
      return dy ? { ...b, y: b.y + dy } : b
    })
    for (const p of draft.pools) {
      const dy = by(p.x, p.z)
      p.y += dy
      if (p.bed !== undefined) p.bed += dy
    }
  }

  // ---- Pieces of the page
  const button = (textContent, onclick, more = {}) =>
    node('button', { textContent, onclick, ...more })
  const head = (text, ...more) =>
    node('div', { className: 'pageHead' }, node('h3', { textContent: text }), ...more)
  function small(name, title, onclick, on = false) {
    const b = node('button', { className: 'iconOnly' + (on ? ' on' : ''), title, onclick })
    b.ariaLabel = title
    b.append(iconNode(name))
    return b
  }
  function slide(key, [name, min, max, , step], get, set, text = (v) => write(key, v)) {
    const out = node('output'),
      input = node('input', { type: 'range', min, max, step }),
      row = node('label', { className: 'slide' }, node('span', {}, name, out), input)
    input.dataset.setting = key
    const show = () => (out.textContent = text(+input.value))
    input.oninput = () => {
      show()
      edit(() => set(+input.value), true)
    }
    input.onchange = () => edit(() => set(+input.value))
    rows.push(() => {
      input.value = get()
      show()
    })
    return row
  }
  function choose(name, table, get, set, id) {
    const select = node(
      'select',
      { onchange: () => edit(() => set(select.value)) },
      ...Object.entries(table).map(([value, textContent]) =>
        node('option', { value, textContent }),
      ),
    )
    if (id) select.dataset.setting = id
    rows.push(() => (select.value = get()))
    return node('label', {}, name, select)
  }
  function fold(name, ...children) {
    const box = node(
      'details',
      { className: 'fold', open: open.has(name) },
      node('summary', { textContent: name }),
      ...children,
    )
    box.ontoggle = () => {
      if (box.open) open.add(name)
      else open.delete(name)
    }
    return box
  }
  const names = (ids) => Object.fromEntries(ids.map((id) => [id, surfaces[id].name]))

  // ---- Ready-made landscapes
  // The draft as it would be with a different landscape, for its picture.
  function imagine(preset, whole = true) {
    const { world, land } = studio.draft,
      ground = { ...world.ground },
      next = { world: { ...world, ground }, land: { cover: land?.cover ?? {}, layers: [] } }
    if (whole) dress(next, preset)
    else next.land.layers = layers().slice()
    if (preset.islands)
      next.objects = makeIslands(
        { ...islandDefaults, layout: 'scatter', seed: 4, surface: 'ground', ...preset.islands },
        ground.height,
        region.limit,
      )
    return next
  }
  // Heights in a preset are written for ground at 14 metres.
  function dress(draft, { layer, sea, around, cover = {}, islands: sky }) {
    const { ground } = draft.world,
      land = draft.land
    if (sea !== undefined) setAround(draft, 'sea', ground.height + sea)
    if (around) setAround(draft, around[0], ground.height + around[1])
    ground.open = !layer
    if (!layer && ground.sea === null && !ground.below) ground.open = false
    land.layers = layer ? [{ seed: 7, ...layer }] : []
    const lift = (band) => band && { ...band, at: band.at + ground.height - 14 }
    land.cover = { low: lift(cover.low), high: lift(cover.high), sides: cover.sides }
    if (sky) land.islands = sky
  }
  function use(preset) {
    const seed = anySeed()
    edit(() => {
      const land = need(),
        area = layer()?.area
      // An area only takes the shape. The rest of the world stays as it is.
      if (area && preset.layer) {
        const { id, name, mix, hidden } = layer()
        land.layers[chosen] = { ...full(preset.layer), id, name, mix, hidden, area, seed }
        return
      }
      const rest = land.layers.slice(1)
      dress(studio.draft, preset)
      if (preset.layer) {
        land.layers[0] = { ...full(preset.layer), id: studio.uid('Land'), mix: 'blend', seed }
        land.clearing ??= { at: [0, 0], radius: 14 }
        // The land comes back to where it was, so this only replaces the base.
        land.layers.push(...rest)
      }
      if (preset.islands)
        land.islands = {
          ...islandDefaults,
          layout: 'scatter',
          surface: 'ground',
          ...preset.islands,
          seed,
        }
      else delete land.islands
      chosen = 0
    })
    studio.light()
  }
  const full = (some) => ({ ...layerDefaults, pattern: 'hills', mix: 'blend', ...some })
  // Pictures are drawn one at a time, so the page never waits for them.
  let queue = [],
    drawing = false
  function paint(canvas, draft) {
    queue.push([canvas, draft])
    if (drawing) return
    drawing = true
    const next = () => {
      const [item] = queue.splice(0, 1)
      if (!item) return (drawing = false)
      if (item[0].isConnected) drawLand(item[0], item[1], region.limit)
      setTimeout(next)
    }
    setTimeout(next)
  }
  const card = (name, onclick, draft, size = 88) => {
    const canvas = node('canvas', { width: size, height: size }),
      b = node('button', { onclick, title: name }, canvas, node('span', { textContent: name }))
    paint(canvas, draft)
    return b
  }
  let gallery = '',
    all = false
  function presets() {
    const { world } = studio.draft,
      key = JSON.stringify([world.climate, world.ground.surface, world.ground.color, all])
    if (gallery === key) return
    gallery = key
    const list = Object.entries(landscapes),
      shown = all ? list : favourites.map((id) => [id, landscapes[id]])
    $('scapePresets').replaceChildren(
      ...shown.map(([id, preset]) => {
        const b = card(preset.name, () => use(preset), imagine(preset))
        b.dataset.preset = id
        return b
      }),
    )
    $('scapeMore').textContent = all ? 'Show fewer' : 'Show all ' + list.length
  }
  $('scapeMore').onclick = () => {
    all = !all
    presets()
  }
  $('scapeSurprise').onclick = () => use(surprise())
  $('scapeShuffle').onclick = () => {
    if (!layers().length && !land()?.islands) return use(surprise())
    edit(() => {
      if (layer()) layer().seed = anySeed()
      if (land().islands && !layer()?.area) land().islands.seed = anySeed()
    })
  }

  // ---- Layers
  const titleOf = (o, i) => o.name ?? (i ? 'Area ' + i : 'Whole world')
  function layerList() {
    const list = layers()
    return [
      head(
        'Layers',
        list.length < maxLayers && button('Add an area', addArea, { id: 'scapeArea' }),
      ),
      node(
        'div',
        { className: 'layers' },
        ...list.map((o, i) =>
          node(
            'div',
            { className: 'layer' + (i === chosen ? ' on' : '') + (o.hidden ? ' off' : '') },
            button('', () => pick(i), {
              textContent: titleOf(o, i),
              title: patterns[o.pattern],
            }),
            i > 1 &&
              small('up', 'Put it under the one before', () =>
                edit(() => {
                  list.splice(i - 1, 0, ...list.splice(i, 1))
                  if (chosen === i) chosen--
                }),
              ),
            small(o.hidden ? 'hidden' : 'shown', o.hidden ? 'Show it' : 'Hide it', () =>
              edit(() => (o.hidden = !o.hidden)),
            ),
            small('close', 'Remove it', () =>
              edit(() => {
                list.splice(i, 1)
                chosen = Math.max(0, Math.min(chosen, list.length - 1))
              }),
            ),
          ),
        ),
      ),
    ]
  }
  function pick(i) {
    chosen = i
    others = []
    render()
  }
  function addArea() {
    const { x, z } = orbit.target,
      pick = landscapes.hills.layer
    edit(() => {
      const list = need().layers
      // An area needs something to sit on, even if that is only flat ground.
      if (!list.length)
        list.push({ ...full({ pattern: 'flat', height: 0 }), id: studio.uid('Land'), seed: 1 })
      list.push({
        ...full(pick),
        id: studio.uid('Land'),
        seed: anySeed(),
        area: {
          at: [x, z].map((v) => Math.round(T.MathUtils.clamp(v, -region.limit, region.limit))),
          radius: 80,
          fade: 0.5,
        },
      })
      chosen = list.length - 1
    })
    arm()
  }
  // Draw an area on the ground, from its middle outwards.
  function arm() {
    studio.landTool('Region')
    $('hint').textContent = 'Drag on the ground to draw the area, from the middle outwards'
  }
  let from = null
  function down(p) {
    from = p && layer()?.area ? [p.x, p.z] : null
    if (from) move(p)
  }
  function move(p) {
    if (!from || !p) return
    const far = Math.hypot(p.x - from[0], p.z - from[1])
    edit(() => {
      const { area } = layer()
      area.at = from.map((v) => Math.round(v))
      if (far > 8) area.radius = Math.round(T.MathUtils.clamp(far, ...areaLimits.radius))
    }, true)
    outline()
  }
  function up() {
    if (from) edit(() => {})
    from = null
  }
  const ring = new T.LineLoop(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(new Float32Array(97 * 3), 3),
    ),
    new T.LineBasicMaterial({ color: 0xffb36b, depthTest: false, transparent: true }),
  )
  ring.frustumCulled = ring.visible = false
  ring.renderOrder = 121
  helpers.add(ring)
  function outline() {
    const area =
      studio.landPageName === 'scape' && studio.chrome.tool === 'terrainTab' && layer()?.area
    if (ring.visible || area) invalidate()
    ring.visible = !!area
    if (!area) return
    const { position } = ring.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const a = (i / position.count) * Math.PI * 2,
        x = area.at[0] + area.radius * Math.cos(a),
        z = area.at[1] + area.radius * Math.sin(a)
      position.setXYZ(i, x, surface.height(x, z) + 0.4, z)
    }
    position.needsUpdate = true
  }

  // ---- The chosen layer
  async function choosePicture() {
    const file = $('scapeFile').files[0]
    $('scapeFile').value = ''
    if (!file) return
    try {
      const image = await createImageBitmap(file),
        canvas = node('canvas', { width: pictureSize, height: pictureSize }),
        ink = canvas.getContext('2d', { willReadFrequently: true }),
        side = Math.min(image.width, image.height)
      ink.imageSmoothingQuality = 'high'
      ink.drawImage(
        image,
        (image.width - side) / 2,
        (image.height - side) / 2,
        side,
        side,
        0,
        0,
        pictureSize,
        pictureSize,
      )
      const { data } = ink.getImageData(0, 0, pictureSize, pictureSize)
      let text = ''
      for (let k = 0; k < data.length; k += 4)
        text += String.fromCharCode(
          Math.round(data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11),
        )
      edit(() => Object.assign(layer(), { pattern: 'picture', picture: btoa(text) }))
    } catch {
      notify('That picture can’t be read')
    }
  }
  $('scapeFile').onchange = choosePicture
  function settings() {
    const o = layer,
      groups = layerGroups.map(([name, group]) =>
        fold(
          name,
          ...Object.entries(group).map(([key, setting]) =>
            slide(
              key,
              setting,
              () => o()?.[key] ?? layerDefaults[key],
              (v) => (o()[key] = v),
            ),
          ),
        ),
      )
    const area = o().area && [
      choose(
        'How it joins',
        mixes,
        () => o().mix,
        (v) => (o().mix = v),
        'mix',
      ),
      slide(
        'radius',
        ['Radius', ...areaLimits.radius, 80, 1],
        () => o().area.radius,
        (v) => (o().area.radius = v),
        (v) => v + ' m',
      ),
      slide(
        'fade',
        ['Soft edge', ...areaLimits.fade, 0.5, 0.01],
        () => o().area.fade,
        (v) => (o().area.fade = v),
      ),
      button('Draw it on the ground', arm, { className: 'wide' }),
    ]
    return [
      head(titleOf(o(), chosen)),
      ...(area ?? []),
      choose(
        'Pattern',
        patterns,
        () => o().pattern,
        (v) => {
          o().pattern = v
          if (v === 'picture' && !o().picture) $('scapeFile').click()
        },
        'pattern',
      ),
      o().pattern === 'picture' &&
        button('Choose a picture', () => $('scapeFile').click(), {
          className: 'wide',
          title: 'White is high and black is low',
        }),
      ...groups,
      variations(),
    ].filter(Boolean)
  }
  // Six ways the chosen layer could have gone.
  function variations() {
    const box = node('div', { className: 'scapes' })
    function fill(fresh) {
      if (fresh || !others.length) others = Array.from({ length: 6 }, () => vary(layer(), spread))
      box.replaceChildren(
        ...others.map((o, i) => {
          const draft = imagine({}, false)
          draft.land.layers[chosen] = o
          return card(
            'Variation ' + (i + 1),
            () => {
              others = []
              edit(() => (layers()[chosen] = { ...o }))
            },
            draft,
          )
        }),
      )
    }
    const amount = node('input', { type: 'range', min: 0.05, max: 1, step: 0.05, value: spread }),
      out = node('output', { textContent: percent(spread) })
    amount.oninput = () => (out.textContent = percent((spread = +amount.value)))
    amount.onchange = () => fill(true)
    const part = fold(
      'Variations',
      node('label', { className: 'slide' }, node('span', {}, 'How different', out), amount),
      box,
      button('Show six more', () => fill(true), { className: 'wide' }),
    )
    const toggled = part.ontoggle
    part.ontoggle = () => {
      toggled()
      if (part.open) fill()
    }
    if (part.open) queueMicrotask(() => fill())
    return part
  }

  // ---- Sky islands
  function skyIslands() {
    const set = land()?.islands
    if (!set)
      return [
        head('Sky islands'),
        node('p', { className: 'note', textContent: 'Floating land, over anything you like.' }),
        button(
          'Add sky islands',
          () =>
            edit(() => {
              need().islands = {
                ...islandDefaults,
                layout: 'scatter',
                surface: 'ground',
                seed: anySeed(),
              }
            }),
          { className: 'wide', id: 'islandsAdd' },
        ),
      ]
    const by = () => land().islands
    return [
      head(
        'Sky islands',
        small('shuffle', 'Shuffle them', () => edit(() => (by().seed = anySeed()))),
        small('close', 'Remove them', () => edit(() => delete land().islands)),
      ),
      choose(
        'Layout',
        arrangements,
        () => by().layout,
        (v) => (by().layout = v),
        'layout',
      ),
      choose(
        'Surface',
        { ground: 'Same as the world', ...names(coverSurfaces) },
        () => by().surface,
        (v) => (by().surface = v),
        'islandSurface',
      ),
      ...islandGroups.map(([name, group]) =>
        fold(
          'Island ' + name.toLowerCase(),
          ...Object.entries(group).map(([key, setting]) =>
            slide(
              'island-' + key,
              setting,
              () => by()[key],
              (v) => (by()[key] = v),
              (v) => write(key, v),
            ),
          ),
        ),
      ),
      node('p', {
        className: 'note',
        textContent:
          'Select any island to move, resize or sculpt it. Ones you change by hand stay as they are.',
      }),
    ]
  }

  // ---- What the land is covered with
  function cover() {
    const band = (key, title, usual) => [
      choose(
        title,
        { '': 'Nothing extra', ...names(coverSurfaces) },
        () => land()?.cover[key]?.surface ?? '',
        (v) => {
          const { cover } = need()
          if (v) cover[key] = { ...(cover[key] ?? { at: usual(), fade: 0.3 }), surface: v }
          else delete cover[key]
        },
        key,
      ),
      ...(land()?.cover[key]
        ? [
            slide(
              key + '-at',
              [key === 'low' ? 'Up to' : 'From', -60, 260, 0, 0.5],
              () => land().cover[key].at,
              (v) => (land().cover[key].at = v),
              (v) => v + ' m',
            ),
            slide(
              key + '-fade',
              ['Soft edge', 0, 1, 0.3, 0.01],
              () => land().cover[key].fade,
              (v) => (land().cover[key].fade = v),
            ),
          ]
        : []),
    ]
    const { ground } = studio.draft.world
    return fold(
      'What covers it',
      ...band('low', 'Low ground', () => (ground.sea ?? ground.height) + 2),
      ...band('high', 'High ground', () => ground.height + 50),
      choose(
        'Cliffs',
        { '': 'Match the ground', ...names(coverSurfaces) },
        () => land()?.cover.sides ?? '',
        (v) => (need().cover.sides = v || undefined),
        'sides',
      ),
    )
  }
  function level() {
    const keep = node('input', { type: 'checkbox', checked: keepUp })
    keep.onchange = () => (keepUp = keep.checked)
    return fold(
      'Fitting around your work',
      slide(
        'clearing',
        ['Level ground at the start', 0, 80, 14, 1],
        () => land()?.clearing?.radius ?? 0,
        (radius) => (need().clearing = { at: [0, 0], radius }),
        (v) => (v ? v + ' m' : 'Off'),
      ),
      node(
        'label',
        { className: 'check' },
        node('span', { textContent: 'Pieces follow the ground' }),
        keep,
      ),
    )
  }
  const around = createSurroundings([$('scapeAround'), $('waterAround'), $('worldAround')], {
    getDraft: () => studio.draft,
    edit,
  })

  function render() {
    const { world } = studio.draft
    $('scapeFields').hidden = !world
    $('scapeLegacy').hidden = !!world
    around()
    if (!world) return outline()
    chosen = Math.min(chosen, Math.max(0, layers().length - 1))
    const { cover: over = {}, islands: sky } = land() ?? {},
      key = JSON.stringify([
        studio.level,
        chosen,
        layers().map((o) => [o.id, o.name, o.hidden, o.pattern, !!o.area]),
        !!sky,
        !!over.low,
        !!over.high,
      ])
    presets()
    if (key !== built) {
      built = key
      rows = []
      $('scapeLayers').replaceChildren(
        ...(layers().length ? [...layerList(), ...settings()] : [emptyLayers()]),
      )
      $('scapeIslands').replaceChildren(...skyIslands())
      $('scapeRest').replaceChildren(
        ...(layers().length ? [cover(), level()] : []),
        ...(layers().length || sky
          ? [button('Remove the landscape', clear, { className: 'wide danger', id: 'scapeClear' })]
          : []),
      )
    }
    for (const sync of rows) sync()
    outline()
  }
  const emptyLayers = () =>
    node('p', {
      className: 'note',
      textContent: studio.draft.world.ground.open
        ? 'The ground is off, so there is nothing to tune here.'
        : 'The ground is flat. Pick a landscape above, then tune it here.',
    })
  function clear() {
    edit(() => {
      studio.draft.land = null
      chosen = 0
    })
  }
  return {
    render,
    edit,
    outline,
    down,
    move,
    up,
    reset() {
      chosen = 0
      built = gallery = ''
      others = []
      gesture = null
      clearTimeout(timer)
      render()
    },
  }
}
