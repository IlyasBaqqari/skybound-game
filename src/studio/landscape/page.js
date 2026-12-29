import * as T from 'three'
import { arrangements, islandGroups, islandSettings } from '../../worlds/format/islands.js'
import {
  areaLimits,
  coverSurfaces,
  layerDefaults,
  layerGroups,
  layerSettings,
  maxLayers,
  mixes,
  patterns,
  pictureSize,
} from '../../worlds/format/landscape.js'
import { objectLimit } from '../../worlds/format/format.js'
import { surfaces } from '../../worlds/format/surfaces.js'
import { iconNode, node } from '../dom.js'
import { drawLand } from './picture.js'
import { isMade, makeIslands, untouched } from './islands.js'
import {
  anySeed,
  dressLand,
  favourites,
  landscapes,
  skyIslands,
  surprise,
  vary,
} from './presets.js'
import { createSurroundings } from './surroundings.js'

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
  write = (key, v) => (key in units ? v + (units[key] === 'm' ? ' m' : units[key]) : percent(v)),
  either = (more, less) => (v) => (v ? (v > 0 ? more : less) + ' ' + percent(Math.abs(v)) : 'Off'),
  // Settings that read better in words.
  says = {
    centre: either('Peak', 'Bowl'),
    rim: either('Up', 'Down'),
    river: (v) => (v ? v + ' m' : 'Off'),
    terraces: (v) => v || 'Off',
  },
  // Settings that do nothing until another is on.
  needs = {
    tread: (value) => value('terraces'),
    crater: (value) => value('centre') > 0,
    rimWidth: (value) => value('rim'),
    ...Object.fromEntries(
      ['riverWidth', 'riverGap', 'riverBank', 'riverBend'].map((k) => [k, (v) => v('river')]),
    ),
  }

// The Landscape page of Terrain: the land of the whole world as settings, redrawn as you
// change them. The page is for picking one by its picture. The bar along the bottom has the few
// settings that change it most, and every one there is behind its numbers button. They are all
// kept in the draft, so nothing here is ever final.
export function createLandscape(studio) {
  const { $, camera, change, helpers, invalidate, notify, orbit, region, surface } = studio
  let chosen = 0,
    built = '',
    rows = [],
    hides = [],
    keepUp = true
  const land = () => studio.draft.land,
    layers = () => land()?.layers ?? [],
    layer = () => layers()[chosen],
    // The chosen layer, or the sky islands.
    item = () => (chosen === 'sky' ? land()?.islands : layer())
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
    keepAbove()
    invalidate()
  }
  // Land that rises over the camera takes it along.
  function keepAbove() {
    const { x, z } = camera.position,
      least = surface.height(x, z) + 8
    if (camera.position.y >= least) return
    camera.position.y = least
    orbit.update()
  }
  // How high the land is, all over the world.
  function heights() {
    const all = []
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++)
        all.push(surface.height((i / 8.5) * region.limit, (j / 8.5) * region.limit))
    return all
  }
  // Step back far enough to see a new landscape, unless it is in view already.
  function reveal() {
    const { position: eye } = camera,
      { target } = orbit,
      p = new T.Vector3(),
      hidden = Array.from({ length: 12 }, (_, i) => p.lerpVectors(eye, target, i / 14).clone())
    if (
      orbit.getDistance() > region.limit * 0.6 &&
      hidden.every(({ x, y, z }) => y > surface.height(x, z) + 1)
    )
      return
    // Over open sky the islands are all there is to see.
    const { open } = studio.draft.world.ground,
      all = open ? studio.draft.objects.map((o) => o.y + (o.h ?? 0)) : heights()
    if (!all.length) return
    const top = Math.max(...all),
      middle = all.reduce((sum, y) => sum + y) / all.length,
      to = new T.Vector3(0, middle + (top - middle) * 0.25, 0),
      way = eye.clone().sub(target).setY(0)
    if (way.lengthSq() < 1) way.set(0.6, 0, 1)
    way.normalize().multiplyScalar(region.limit * 1.25)
    const from = to.clone().add(way)
    from.y = Math.max(to.y + region.limit * 0.62, top + 20)
    studio.glide(from, to)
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
        if (['island', 'sphere'].includes(o.shape) || o.float || Math.abs(o.y - y) > 2.5) continue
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
    keepAbove()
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
      // Marks on a land shape move with it.
      if (b.from) return b
      if (b.path) {
        const path = b.path.map(([x, y, z, ...facing]) => [x, y + by(x, z), z, ...facing])
        return path.some((p, i) => p[1] !== b.path[i][1]) ? { ...b, path } : b
      }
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
  function small(name, title, onclick) {
    const b = node('button', { className: 'iconOnly', title, onclick })
    b.ariaLabel = title
    b.append(iconNode(name))
    return b
  }
  // `needs` hides a slider while nothing on screen would answer to it.
  function slide(key, [name, min, max, , step], get, set, { text, needs } = {}) {
    const say = text ?? ((v) => write(key, v)),
      out = node('output'),
      input = node('input', { type: 'range', min, max, step }),
      row = node('label', { className: 'slide' }, node('span', {}, name, out), input)
    input.dataset.setting = key
    const show = () => (out.textContent = say(+input.value))
    input.oninput = () => {
      show()
      edit(() => set(+input.value), true)
      sync(input)
    }
    input.onchange = () => edit(() => set(+input.value))
    const update = () => {
      input.value = get()
      show()
    }
    update.of = input
    rows.push(update)
    if (needs) hides.push(() => (row.hidden = !needs()))
    return row
  }
  // One of the few settings on the bar, by feel and not by number. `curve` gives small sizes
  // as much of the slider as large ones.
  function dial(name, [low, high], [, min, max, , step], get, set, curve = false) {
    const go = curve ? (t) => min * (max / min) ** t : (t) => min + (max - min) * t,
      back = curve
        ? (v) => Math.log(v / min) / Math.log(max / min)
        : (v) => (v - min) / (max - min),
      input = node('input', { type: 'range', min: 0, max: 1, step: 0.005 }),
      value = () => +(Math.round(go(+input.value) / step) * step).toFixed(3)
    input.dataset.dial = name
    input.oninput = () => {
      edit(() => set(value()), true)
      sync(input)
    }
    input.onchange = () => edit(() => set(value()))
    const show = () => (input.value = T.MathUtils.clamp(back(get()), 0, 1))
    show.of = input
    rows.push(show)
    return node(
      'label',
      { className: 'slide' },
      node('span', {}, name),
      input,
      node('span', { className: 'ends' }, node('small', {}, low), node('small', {}, high)),
    )
  }
  // Bring every setting up to date, but for the one being dragged.
  function sync(except) {
    for (const row of rows) if (!except || row.of !== except) row()
    sift()
  }
  const sift = () => hides.forEach((hide) => hide())
  function choose(name, table, get, set, id) {
    const select = node(
      'select',
      { onchange: () => edit(() => set(select.value)) },
      ...Object.entries(table).map(([value, textContent]) =>
        node('option', { value, textContent }),
      ),
    )
    select.dataset.setting = id
    rows.push(() => (select.value = get()))
    return node('label', {}, name, select)
  }
  const names = (ids) => Object.fromEntries(ids.map((id) => [id, surfaces[id].name]))

  // ---- Ready-made landscapes
  // The draft as it would be with this land, for its picture.
  function imagine(land, world = studio.draft.world) {
    const { islands: sky } = land
    return {
      world,
      land,
      objects: sky ? makeIslands(sky, world.ground.height, region.limit) : [],
    }
  }
  function imaginePreset(preset) {
    const { world, land } = studio.draft,
      next = {
        world: { ...world, ground: { ...world.ground } },
        land: { cover: land?.cover ?? {}, layers: [] },
      }
    dressLand(next, preset)
    if (preset.islands) next.land.islands = skyIslands(preset.islands, 4)
    return imagine(next.land, next.world)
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
      dressLand(studio.draft, preset)
      if (preset.layer) {
        land.layers[0] = { ...full(preset.layer), id: studio.uid('Land'), mix: 'blend', seed }
        land.clearing ??= { at: [0, 0], radius: 14 }
        // The land comes back to where it was, so this only replaces the base.
        land.layers.push(...rest)
      }
      if (preset.islands) land.islands = skyIslands(preset.islands, seed)
      else delete land.islands
      chosen = 0
    })
    studio.light()
    if (!layer()?.area) reveal()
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
  // Ready-made landscapes, or six ways the chosen one could have gone.
  let gallery = '',
    all = false,
    varying = false,
    spread = 0.35,
    round = 0
  const order = [...new Set([...favourites, ...Object.keys(landscapes)])]
  function pictures() {
    const { world } = studio.draft,
      now = item(),
      box = $('scapePresets')
    if (!now) varying = false
    const key = JSON.stringify([
      [world.climate, world.ground.surface, world.ground.color, all, !now, several()],
      varying && [now, chosen, spread, round],
    ])
    if (gallery === key) return
    gallery = key
    $('scapeTitle').textContent = varying ? 'More like this' : 'Start from'
    $('scapeMore').textContent = varying ? 'Six more' : all ? 'Show less' : 'See all'
    $('scapeVary').classList.toggle('on', varying)
    $('scapeSpread').hidden = !varying
    $('scapeVary').hidden = !now
    $('scapeFollow').hidden = !layers().length
    if (varying) return box.replaceChildren(...variations(now))
    box.replaceChildren(
      ...order.slice(0, all ? undefined : several() ? 6 : favourites.length).map((id) => {
        const preset = landscapes[id],
          b = card(preset.name, () => use(preset), imaginePreset(preset))
        b.dataset.preset = id
        return b
      }),
    )
  }
  function variations(now) {
    return Array.from({ length: 6 }, (_, i) => {
      const o = vary(now, spread, chosen === 'sky' ? islandSettings : layerSettings),
        next = { ...land(), layers: layers().slice() }
      const put = (land) => (chosen === 'sky' ? (land.islands = o) : (land.layers[chosen] = o))
      put(next)
      const b = card('Option ' + (i + 1), () => edit(() => put(land())), imagine(next))
      b.dataset.option = i + 1
      return b
    })
  }
  $('scapeMore').onclick = () => {
    if (varying) round++
    else all = !all
    pictures()
  }
  $('scapeVary').onclick = () => {
    varying = !varying
    pictures()
  }
  $('scapeSurprise').onclick = () => use(surprise())
  $('scapeShuffle').onclick = () => edit(() => (item().seed = anySeed()))
  {
    const out = node('output', { textContent: percent(spread) }),
      input = node('input', { type: 'range', min: 0.05, max: 1, step: 0.05, value: spread })
    input.oninput = () => (out.textContent = percent(+input.value))
    input.onchange = () => {
      spread = +input.value
      pictures()
    }
    $('scapeSpread').append(
      node('label', { className: 'slide' }, node('span', {}, 'How different', out), input),
    )
  }

  // ---- What the landscape is made of
  const titleOf = (o, i) => o.name ?? (i ? 'Area ' + i : 'Whole world')
  const several = () => layers().length + !!land()?.islands > 1
  function parts() {
    const list = layers(),
      { islands: sky } = land() ?? {},
      many = several()
    const add = (text, title, onclick, id) =>
      node('button', { className: 'withIcon', title, onclick, id }, iconNode('add'), text)
    const row = (i, name, o, ...tools) =>
      node(
        'div',
        { className: 'layer' + (i === chosen ? ' on' : '') + (o.hidden ? ' off' : '') },
        button(name, () => pick(i)),
        ...tools,
      )
    return [
      many && node('h3', { textContent: 'Parts' }),
      many &&
        node(
          'div',
          { className: 'layers' },
          ...list.map((o, i) =>
            row(
              i,
              titleOf(o, i),
              o,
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
              small('close', 'Remove it', () => edit(() => list.splice(i, 1))),
            ),
          ),
          sky &&
            row(
              'sky',
              'Sky islands',
              sky,
              small('close', 'Remove them', () => edit(() => delete land().islands)),
            ),
        ),
      node(
        'div',
        { className: 'row' },
        !studio.draft.world.ground.open &&
          list.length < maxLayers &&
          add('Area', 'Shape one part of the world differently', addArea, 'scapeArea'),
        !sky && add('Sky islands', 'Floating land, over anything you like', addSky, 'islandsAdd'),
      ),
    ]
  }
  function pick(i) {
    chosen = i
    render()
  }
  function addSky() {
    const { ground } = studio.draft.world,
      [, least, most] = islandSettings.height,
      // Clear of whatever land is there already.
      height = ground.open ? undefined : Math.round(Math.max(...heights()) - ground.height + 25)
    edit(() => {
      need().islands = skyIslands({}, anySeed())
      if (height > 40) land().islands.height = T.MathUtils.clamp(height, least, most)
      chosen = 'sky'
    })
  }
  function addArea() {
    const { x, z } = orbit.target
    edit(() => {
      const list = need().layers
      // An area needs something to sit on, even if that is only flat ground.
      if (!list.length)
        list.push({ ...full({ pattern: 'flat', height: 0 }), id: studio.uid('Land'), seed: 1 })
      list.push({
        ...full(landscapes.hills.layer),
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
    notify('Drag on the ground to draw the area')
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
    showBar()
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

  // ---- Its settings
  // The few that change it most, for the bar.
  function dials() {
    if (chosen === 'sky') {
      const by = () => land().islands,
        one = (key, name, ends, curve) =>
          dial(
            name,
            ends,
            islandSettings[key],
            () => by()[key],
            (v) => (by()[key] = v),
            curve,
          )
      return [
        one('count', 'How many', ['Few', 'Lots']),
        one('size', 'Size', ['Small', 'Large'], true),
        one('spread', 'Spread', ['Close', 'Far apart']),
        one('height', 'Height', ['Low', 'High']),
      ]
    }
    const o = layer,
      one = (key, name, ends, curve) =>
        dial(
          name,
          ends,
          layerSettings[key],
          () => o()[key] ?? layerDefaults[key],
          (v) => (o()[key] = v),
          curve,
        ),
      { area } = o()
    return [
      one('height', 'Height', ['Low', 'High']),
      one('size', 'Size', ['Small', 'Large'], true),
      one('detail', 'Edges', ['Smooth', 'Jagged']),
      ...(area
        ? [
            dial(
              'Area',
              ['Small', 'Large'],
              ['', ...areaLimits.radius, 80, 1],
              () => o().area.radius,
              (v) => (o().area.radius = v),
              true,
            ),
            dial(
              'Blend',
              ['Crisp', 'Soft'],
              ['', ...areaLimits.fade, 0.5, 0.01],
              () => o().area.fade,
              (v) => (o().area.fade = v),
            ),
          ]
        : [one('river', 'Rivers', ['None', 'Deep'])]),
    ]
  }
  // Every one there is, in named groups.
  function layerSets() {
    const o = layer,
      value = (key) => o()[key] ?? layerDefaults[key],
      groups = Object.fromEntries(
        layerGroups.map(([name, group]) => [
          name,
          Object.entries(group).map(([key, setting]) =>
            slide(
              key,
              setting,
              () => value(key),
              (v) => (o()[key] = v),
              { text: says[key], needs: needs[key] && (() => needs[key](value)) },
            ),
          ),
        ]),
      )
    groups.Shape.unshift(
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
    )
    if (!chosen)
      groups.Steps.unshift(
        slide(
          'clearing',
          ['Level start', 0, 80, 14, 1],
          () => land().clearing?.radius ?? 0,
          (radius) => (land().clearing = { at: [0, 0], ...land().clearing, radius }),
          { text: (v) => (v ? v + ' m' : 'Off') },
        ),
      )
    if (o().area) groups.Area = areaRows()
    else groups.Surface = coverRows()
    return Object.entries(groups)
  }
  const areaRows = () => [
    choose(
      'How it joins',
      mixes,
      () => layer().mix,
      (v) => (layer().mix = v),
      'mix',
    ),
    slide(
      'radius',
      ['Radius', ...areaLimits.radius, 80, 1],
      () => layer().area.radius,
      (v) => (layer().area.radius = v),
      { text: (v) => v + ' m' },
    ),
    slide(
      'fade',
      ['Soft edge', ...areaLimits.fade, 0.5, 0.01],
      () => layer().area.fade,
      (v) => (layer().area.fade = v),
    ),
  ]
  // What the land is covered with.
  function coverRows() {
    const { ground } = studio.draft.world,
      cover = () => land().cover
    const band = (key, title, usual) => [
      choose(
        title,
        { '': 'Nothing extra', ...names(coverSurfaces) },
        () => cover()[key]?.surface ?? '',
        (v) => {
          if (v) cover()[key] = { ...(cover()[key] ?? { at: usual, fade: 0.3 }), surface: v }
          else delete cover()[key]
        },
        key,
      ),
      slide(
        key + '-at',
        [key === 'low' ? 'Up to' : 'From', -60, 260, 0, 0.5],
        () => cover()[key]?.at ?? usual,
        (v) => (cover()[key].at = v),
        { text: (v) => v + ' m', needs: () => cover()[key] },
      ),
      slide(
        key + '-fade',
        ['Soft edge', 0, 1, 0.3, 0.01],
        () => cover()[key]?.fade ?? 0.3,
        (v) => (cover()[key].fade = v),
        { needs: () => cover()[key] },
      ),
    ]
    return [
      ...band('high', 'High ground', ground.height + 50),
      ...band('low', 'Low ground', (ground.sea ?? ground.height) + 2),
      choose(
        'Cliffs',
        { '': 'Match the ground', ...names(coverSurfaces) },
        () => cover().sides ?? '',
        (v) => (cover().sides = v || undefined),
        'sides',
      ),
    ]
  }
  function skySets() {
    const by = () => land().islands,
      groups = islandGroups.map(([name, group]) => [
        name,
        Object.entries(group).map(([key, setting]) =>
          slide(
            'island-' + key,
            setting,
            () => by()[key],
            (v) => (by()[key] = v),
            { text: says[key] ?? ((v) => write(key, v)) },
          ),
        ),
      ])
    groups[0][1].unshift(
      choose(
        'Arranged',
        arrangements,
        () => by().layout,
        (v) => (by().layout = v),
        'layout',
      ),
    )
    groups[2][1].unshift(
      choose(
        'Surface',
        { ground: 'Same as the world', ...names(coverSurfaces) },
        () => by().surface,
        (v) => (by().surface = v),
        'islandSurface',
      ),
    )
    return groups
  }
  function settings() {
    const sets = (chosen === 'sky' ? skySets() : layerSets()).map(([title, content]) => [
      node('h3', { textContent: title }),
      ...content.filter(Boolean),
    ])
    // In three columns, with the short groups under the long ones.
    return [0, 1, 2].map((n) =>
      node('div', { className: 'lines' }, ...sets.filter((_, i) => i % 3 === n).flat()),
    )
  }
  // The bar is for the landscape while nothing is selected.
  function showBar() {
    const on =
      studio.landPageName === 'scape' &&
      studio.chrome.tool === 'terrainTab' &&
      !!studio.draft.world &&
      !!item() &&
      !studio.current() &&
      (chosen === 'sky' || !studio.draft.world.ground.open)
    $('scapeBar').hidden = !on
    $('work').classList.toggle('land', on || studio.isLand())
  }
  const around = createSurroundings([$('scapeAround'), $('waterAround'), $('worldAround')], {
    getDraft: () => studio.draft,
    edit,
  })
  $('scapeKeep').onchange = () => (keepUp = $('scapeKeep').checked)
  $('scapeClear').onclick = clear
  $('scapeDraw').onclick = arm

  function render() {
    const { world } = studio.draft
    $('scapeFields').hidden = !world
    $('scapeLegacy').hidden = !!world
    around()
    if (!world) return outline()
    const { cover = {}, islands: sky } = land() ?? {},
      list = layers()
    if (sky && !list.length) chosen = 'sky'
    else if (chosen === 'sky' && !sky) chosen = 0
    else if (chosen !== 'sky') chosen = Math.max(0, Math.min(chosen, list.length - 1))
    const key = JSON.stringify([
      [studio.level, chosen, !!sky, world.ground.open, !!cover.low, !!cover.high],
      list.map((o) => [o.id, o.name, o.hidden, o.pattern, !!o.area]),
    ])
    pictures()
    if (key !== built) {
      built = key
      rows = []
      hides = []
      $('scapeLayers').replaceChildren(...parts().filter(Boolean))
      const o = item()
      $('scapeName').textContent = chosen === 'sky' ? 'Sky islands' : o ? titleOf(o, chosen) : ''
      $('scapeDraw').hidden = !o?.area
      $('scapeDials').replaceChildren(...(o ? dials() : []))
      $('scapeDetail').replaceChildren(...(o ? settings() : []))
    }
    sync()
    outline()
  }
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
    showBar,
    down,
    move,
    up,
    reset() {
      chosen = 0
      built = gallery = ''
      varying = false
      gesture = null
      clearTimeout(timer)
      render()
    },
  }
}
