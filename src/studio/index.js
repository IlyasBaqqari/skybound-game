import * as T from 'three'
import { brushLimits, tipOf } from '../worlds/format/brush.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import {
  catalog,
  makeAsset,
  fitProp,
  fitTerrain,
  positionAsset,
  fitPlatform,
  dispose,
  colliders,
  gameplay,
  variant as piece,
} from '../worlds/format/assets.js'
import { platformStyles, paints } from '../worlds/format/styles.js'
import { landControls, landValue, panel } from './panel.js'
import { blank, database, readAudio, validate } from './project.js'
import { bumpsOf, controls, seedOf, shapes } from '../worlds/format/terrain.js'
import { finish, own } from '../worlds/format/materials.js'
import { effects, groundOf, surfaces } from '../worlds/format/surfaces.js'
import { sculpt } from '../worlds/format/sculpt.js'
import { markers, newId, objectLimit, plainTint, rules } from '../worlds/format/format.js'
import { forget } from '../worlds/format/progress.js'
import { createFiles, fileId } from './files.js'
import { createGroups, scatterSpots } from './groups.js'
import { createHub } from './hub.js'
import { createLevelHub } from './level-hub.js'
import { createOrder } from './order.js'
import { createRouteTool } from './route-tool.js'
import { pathEditor } from './routes-editor.js'
import { covers } from '../worlds/shared/areas.js'
import { brushMask } from './brush-mask.js'
import { createAreas } from './areas.js'
import { createDeckPlan } from './deck-plan.js'
import { createMinimap } from './minimap.js'
import { createLibrary } from './library.js'
import { createBasins } from './basins.js'
import { scenes } from './scenes.js'
import { extrusion } from './extrude.js'
import { followSun, hazeAt } from '../core/view.js'
import { volumes } from '../worlds/format/volume.js'
import { playtest } from './play.js'
import { createProps } from './props.js'
import { createShapes } from './shapes.js'
import { fromEdits, publish, worldFiles } from './publish.js'
import { trainingRoute, jumpGuide } from './routes.js'
import { sources } from './sources.js'
import { createKit } from './kit.js'
import { soundtrack } from './music.js'
import { createSkyTool } from './sky-tool.js'

const clamp = T.MathUtils.clamp,
  round = (n) => Math.round(n * 100) / 100
const vec = (v) => ({ x: v.x, y: v.y, z: v.z })
function download(name, url) {
  const a = document.createElement('a')
  a.download = name
  a.href = url
  a.click()
}
export async function createStudio(game) {
  const {
    display,
    lighting,
    terrain,
    landscapeSource,
    session,
    actor,
    race,
    blocks,
    build,
    navigation,
    skyLayers,
    stands,
    grass,
    worldScene,
  } = game
  const { scene, renderer } = display,
    { region, surface } = terrain,
    { waterMaterial } = terrain.water,
    { shadowCenter, runner } = actor.avatar
  // The ground stays open to edits for as long as Studio is.
  region.studio = true
  const kit = createKit(game),
    native = sources(
      game,
      (p) => session.mode || navigation.zones.find((zone) => covers(zone, p))?.name,
    )
  const chrome = panel(kit)
  const { $, ui, thumbnail } = chrome
  const style = document.createElement('style')
  style.textContent =
    'body.editing > :not(#game,#studio,#loading,script,style){display:none!important} body:not(.editing)>header{top:56px!important}'
  document.head.append(style)
  document.body.classList.add('editing')
  const storage = await database().catch(() => null)
  const viewport = $('viewport'),
    camera = display.camera.clone()
  const gizmo = new TransformControls(camera, viewport)
  const orbit = new OrbitControls(camera, viewport)
  orbit.maxDistance = 900
  orbit.minDistance = 0.5
  orbit.zoomToCursor = true
  orbit.mouseButtons.MIDDLE = T.MOUSE.PAN
  gizmo.setSize(0.78)
  const layer = new T.Group(),
    helpers = new T.Group(),
    boxes = new T.Group(),
    models = new Map()
  const outline = new T.BoxHelper(new T.Group(), 0x72ffda)
  helpers.add(gizmo.getHelper(), boxes, outline)
  scene.add(layer, helpers)
  const props = createProps(layer, stands)
  const notify = (text) => {
    $('status').textContent = text
  }
  const audio = soundtrack($, notify)
  const test = playtest(game, $, layer, helpers, models, orbit, gizmo, notify, audio, (o) => {
    areas.placeFor(o).found++
  })
  const past = [],
    future = [],
    keys = new Set()
  let draft = blank(),
    music = null,
    level = 0,
    selected = null,
    asset = '',
    brush = '',
    flat = null,
    original,
    dirty = false,
    loading = false,
    // Highland loads first, behind the main menu.
    ready = false,
    measuring = null,
    dragging = false
  let sourceObject = null,
    sourceProxy,
    sourcePage = 0,
    relocate = null
  // Pickups and markers keep one size in a world file.
  // These only turn level.
  const upright = (o) => ['Area', 'Terrain', 'Group'].includes(o?.kind) || !!markers[o?.kind]
  const fixedSize = (o) =>
    (!!markers[o?.kind] && o.kind !== 'Route step') || (!!draft.world && gameplay.includes(o?.kind))
  // Original levels are built by code. New ones are files, like worlds.
  const isLevel = () => !!session.mode || draft.world?.type === 'level'
  const current = () => sourceObject ?? draft.objects.find((o) => o.id === selected)
  const mask = brushMask()
  // World files get short readable ids. Older drafts keep the long ones.
  function uid(kind, used = names()) {
    if (!draft.world) return crypto.randomUUID()
    const id = newId(kind, used)
    used.add(id)
    return id
  }
  // Every id in the file. Ask once when adding many pieces.
  function names() {
    if (!draft.world) return null
    const used = new Set(
      [
        'objects',
        'routes',
        'brushes',
        'volumes',
        'pools',
        'paths',
        'pois',
        'oob',
        'bookmarks',
      ].flatMap((key) => (draft[key] ?? []).map((o) => o.id)),
    )
    for (const o of draft.objects) {
      if (o.group) used.add(o.group)
      for (const stroke of o.strokes ?? []) used.add(stroke.id)
    }
    return used
  }
  // A few lists only need ids in the file, so they are named as it is written.
  function nameParts() {
    const used = names()
    for (const [key, kind] of [
      ['brushes', (o) => o.mode],
      ['volumes', (o) => o.mode],
      ['pools', (o) => o.kind],
      ['bookmarks', () => 'View'],
    ])
      for (const o of draft[key]) o.id ??= uid(kind(o), used)
    for (const land of draft.objects)
      for (const stroke of land.strokes ?? []) stroke.id ??= uid(stroke.mode, used)
  }
  const groups = createGroups({
    getDraft: () => draft,
    height: (x, z) => surface.height(x, z),
  })
  const files = createFiles()
  const paths = pathEditor(game, $, () => draft, change, focus, notify, landTool, uid)
  const areas = createAreas(game, helpers, {
    $,
    getDraft: () => draft,
    change,
    select,
    notify,
    focus,
    redraw,
    topView: () => overhead(170),
    newId: uid,
    selected: () => selected,
  })
  // Select something and bring it into view.
  function show(id) {
    select(id)
    $('focus').click()
  }
  const routes = createRouteTool($, helpers, {
    getDraft: () => draft,
    geometry: game.geometry,
    isLevel,
    change,
    select,
    show,
    notify,
    redraw,
    newId: uid,
    selected: () => selected,
    isOpen: () => chrome.tool === 'routesTab',
  })
  const quota = () => rules[draft.world.rules]
  const hub = createHub($, {
    getDraft: () => draft,
    change,
    show,
    quota,
    arm: chooseGameplay,
    open: chrome.open,
    selected: () => selected,
    isOutside: (o) => Math.max(Math.abs(o.x), Math.abs(o.z)) > region.limit,
    renamed() {
      $('sceneTitle').textContent = draft.world.name
      files.preview(draft)
    },
    reload: () => load(level, true, { draft, music, dirty: true, history: true }),
  })
  const levelHub = createLevelHub($, game, {
    getDraft: () => draft,
    show,
    areas,
    open: chrome.open,
    arm: chooseGameplay,
    armGate: (style) => chooseVariant(piece('Platform', style), 'Platform'),
    addStart(at) {
      change()
      const start = { ...piece('Start'), ...at, id: uid('Start'), pitch: 0, roll: 0, parts: 12 }
      draft.objects.push(start)
      redraw()
      show(start.id)
    },
  })
  createOrder($, files, {
    getDraft: () => draft,
    level: () => level,
    load: (n) => load(n),
    notify,
    setGoal(goal) {
      change()
      draft.world.goal = goal
      hub.render()
    },
  })
  let variant = null
  function chooseVariant(o, kind) {
    select(null)
    variant = o
    asset = kind
    $('hint').textContent = 'Place ' + o.name + ' · Shift-click to repeat'
  }
  const forms = createShapes($, thumbnail, files, {
    everyone: () => everyone(),
    change,
    redraw,
    notify,
    allowed: (only) => variants.allowed(only),
    place: (o) => chooseVariant(o, o.kind),
    listed: () => variants.filter(),
    // Show a setting as it is dragged, without drawing everything again.
    live(some) {
      if (isGroup()) props.sync(draft.objects.filter((o) => o.kind === 'Prop'))
      for (const o of some) if (models.has(o.id)) positionAsset(models.get(o.id), o)
      renderer.shadowMap.needsUpdate = true
      invalidate()
    },
  })
  const variants = createLibrary($, native, thumbnail, game, storage, {
    presets: forms.items,
    choose: chooseVariant,
    chooseGameplay,
    notify,
  })
  for (const id of ['carve', 'hollow'])
    $(id).onclick = () => {
      for (const k of ['carve', 'hollow']) $(k).classList.toggle('on', k === id)
      $('poolRadius').parentElement.hidden = id === 'hollow'
      $('liquidInfo').textContent =
        id === 'carve'
          ? 'Click the ground to dig and fill a pool. Dig beside existing water to extend it.'
          : 'Click inside a hollow to fill it up to the chosen depth, or to its lowest rim.'
    }
  $('carve').click()
  const sceneTitle = scenes(
    $,
    storage,
    load,
    () => level,
    files,
    () => dirty,
  )
  const volume = volumes(game, () => draft)
  // Tell a land shape what it stands on and what it touches. The key changes
  // only when it needs drawing again.
  let soil = 0
  // A short number for a list or hole that is replaced, never changed.
  const marks = new WeakMap()
  let marked = 0
  const mark = (item) => marks.get(item) ?? (marks.set(item, ++marked), marked)
  const brief = (key, value) => (key === 'strokes' && value ? mark(value) : value)
  const plainLand = finish(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      defines: { STANDARD: '', ART_GROUND: '' },
    }),
  )
  plainLand.userData.shared = true
  kit.land = (o) => {
    const own = o.id && volume.terrain.find(o.id),
      base = draft.world ? groundOf(draft.world) : 'grass'
    if (!own)
      return {
        material: plainLand,
        key: base + JSON.stringify(o),
        options: { base, baseColor: draft.world?.ground.color },
      }
    const { material } = landscapeSource.ground,
      around = volume.terrain.list
        .filter((p) => Math.hypot(p.o.x - o.x, p.o.z - o.z) < p.reach + own.reach)
        .map((p) => p.o)
    return {
      material,
      key:
        soil +
        base +
        material.uuid +
        JSON.stringify([o, around, volume.terrain.holes(own).map(mark)], brief),
      options: {
        terrain: volume.terrain,
        ground: surface.baseHeight,
        span: region.wide ? 1080 : 800,
        base,
        baseColor: draft.world?.ground.color,
        baseEffect: draft.world?.ground.effect,
      },
    }
  }
  const lands = () => draft.objects.filter((o) => o.kind === 'Terrain')
  // Only redraw what changed, then let water settle around it.
  let landText = ''
  function syncLand() {
    const text = soil + JSON.stringify([lands(), draft.volumes.map(mark)], brief)
    if (text === landText) return
    landText = text
    volume.land()
    if (draft.pools.length || draft.world?.ground.sea != null) basins.rebuild(true)
  }
  const minimap = createMinimap(game, {
    $,
    getDraft: () => draft,
    areas,
    paths,
    camera,
    orbit,
    title: () => $('sceneTitle').textContent,
    climate: () => navigation.climateFor(session.mode),
    invalidate,
    vector: () => new T.Vector3(),
    travel,
  })
  const plan = createDeckPlan($, current, change, () => {
    const o = current()
    positionAsset(models.get(o.id), o)
    renderer.shadowMap.needsUpdate = true
    invalidate()
  })
  chrome.onTool(openTool)
  const basins = createBasins(game, volume, {
    $,
    notify,
    change,
    cancelChange,
    newId: uid,
    getDraft: () => draft,
    focus,
    excavate: rebuildTerrain,
  })
  let liquid = '',
    mode = 'select',
    cameraMode = 'flat',
    lastMotion = 0
  let invalid = true
  function invalidate() {
    invalid = true
  }
  for (const event of [
    'pointerdown',
    'pointerup',
    'pointerleave',
    'keydown',
    'input',
    'change',
    'click',
    'resize',
    'focus',
  ])
    window.addEventListener(event, invalidate, true)
  gizmo.addEventListener('change', invalidate)
  const motion = () => {
    invalidate()
    lastMotion = performance.now()
  }
  orbit.addEventListener('change', motion)
  // Areas share the object handles, but live in their own list.
  function commitArea() {
    const { id, name, color, shape, points, x, y, z, w, h, d, yaw } = sourceObject
    const zone = { id, name, color, shape, x, y, z, w, h, d, yaw }
    if (points) zone.points = points
    const zones = areas.zones(),
      i = zones.findIndex((p) => p.id === id)
    if (i < 0) zones.push(zone)
    else zones[i] = zone
  }
  const isArea = () => sourceObject?.kind === 'Area'
  const isGroup = () => sourceObject?.kind === 'Group'
  const everyone = () => (isGroup() ? groups.members(selected) : [current()])
  function commitSource() {
    if (!sourceObject || isGroup()) return
    if (isArea()) return commitArea()
    draft.edits[sourceObject.id] = sourceObject
    native.apply(sourceObject)
    kit.general($, draft)
  }
  const number = (id, min, max) => clamp(Number($(id).value) || 0, min, max)
  function setDirty(value) {
    invalidate()
    dirty = value
    $('dirty').textContent = value ? 'Unsaved' : 'Saved'
    $('undo').disabled = !past.length
    $('redo').disabled = !future.length
    if (value) minimap.refresh()
  }
  const copyOf = (o) => (o.arrows ? { ...o, arrows: o.arrows.map((a) => ({ ...a })) } : { ...o })
  // Undo steps share the copy of every piece that didn't change between them.
  const copies = new WeakMap()
  function unchanged(o, copy) {
    const keys = Object.keys(o)
    return (
      keys.length === Object.keys(copy).length &&
      keys.every((k) =>
        k === 'arrows' ? JSON.stringify(o[k]) === JSON.stringify(copy[k]) : o[k] === copy[k],
      )
    )
  }
  function keep(o) {
    const last = copies.get(o)
    if (last && unchanged(o, last)) return last
    const copy = copyOf(o)
    copies.set(o, copy)
    return copy
  }
  // Bring a step back as pieces that can be edited without changing the step.
  function revive(entry) {
    const objects = entry.draft.objects.map((copy) => {
      const o = copyOf(copy)
      copies.set(o, copy)
      return o
    })
    return { ...entry, draft: { ...entry.draft, objects } }
  }
  function snapshot(soil = false) {
    if (soil)
      return {
        soil: true,
        brushes: draft.brushes.map((b) => (b.id ? { ...b } : b)),
        volumes: draft.volumes.slice(),
        strokes: lands().map((o) => [o.id, o.strokes]),
      }
    // Replica geometry is immutable; keep a single copy throughout undo history.
    const copy = structuredClone({ ...draft, objects: [] })
    copy.objects = draft.objects.map(keep)
    return { draft: copy, music, selected }
  }
  function change(soil = false) {
    // Scrolling a number through many values is one step back.
    if (chrome.scrub.joins()) return setDirty(true)
    past.push(snapshot(soil))
    if (past.length > 50) past.shift()
    future.length = 0
    setDirty(true)
  }
  // Back out of an edit that turned out to be impossible, leaving no undo step.
  function cancelChange() {
    const entry = revive(past.pop())
    draft = entry.draft
    music = entry.music
    setDirty(past.length > 0)
  }
  function restore(from, to) {
    if (!from.length) return
    const entry = from.pop()
    to.push(snapshot(entry.soil))
    if (entry.soil) {
      draft.brushes = entry.brushes
      draft.volumes = entry.volumes
      for (const [id, strokes] of entry.strokes) {
        const o = draft.objects.find((item) => item.id === id)
        if (o) o.strokes = strokes
      }
      rebuildTerrain()
      refitLand()
      fields()
      renderer.shadowMap.needsUpdate = true
    } else {
      const activeTool = brush || liquid
      const before = JSON.stringify(draft.world)
      ;({ draft, music, selected } = revive(entry))
      // Settings such as the sea or climate need the world built again.
      if (JSON.stringify(draft.world) !== before)
        return load(level, true, { draft, music, dirty: true, history: true })
      refresh(true)
      if (activeTool) landTool(activeTool)
    }
    setDirty(true)
  }
  $('undo').onclick = () => restore(past, future)
  $('redo').onclick = () => restore(future, past)
  function syncSound() {
    audio.set(music)
    $('trackName').textContent = music?.name || 'No track'
    $('remove').disabled = !music
    $('volume').value = draft.volume
    $('loop').checked = draft.loop
    $('trim').checked = draft.trim ?? true
    audio.volume()
  }
  const skyTool = createSkyTool($, {
    getDraft: () => draft,
    change,
    apply: light,
    climate: () => region.climate,
  })
  function light() {
    region.sky = draft.sky
    region.light = draft.light
    region.mist = draft.light.mist
    worldScene.setLook()
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  function focus(p, d = 16) {
    orbit.target.copy(p)
    camera.position.copy(p).add(new T.Vector3(0.72, 0.78, 1).multiplyScalar(d))
    orbit.update()
  }
  const beginning = () => draft.objects.find((o) => o.kind === 'Start') ?? race.start
  function home() {
    focus(beginning(), 22)
  }
  // Buttons glide, so it's clear where the camera went. Any other input stops it.
  let gliding = null
  function glide(eye, target) {
    gliding = {
      from: [camera.position.clone(), orbit.target.clone()],
      to: [eye, target],
      t: 0,
    }
    invalidate()
  }
  function stepGlide(dt) {
    if (!gliding) return
    gliding.t = Math.min(1, gliding.t + dt / 0.3)
    const { from, to, t } = gliding,
      s = T.MathUtils.smoothstep(t, 0, 1)
    camera.position.lerpVectors(from[0], to[0], s)
    orbit.target.lerpVectors(from[1], to[1], s)
    if (t === 1) gliding = null
    motion()
  }
  // Look at the same spot from a set side.
  function lookFrom(x, y, z) {
    const target = current() ? pivot() : orbit.target.clone()
    const eye = new T.Vector3(x, y, z).multiplyScalar(Math.max(12, orbit.getDistance()))
    glide(eye.add(target), target)
  }
  function overhead(distance) {
    camera.position
      .copy(orbit.target)
      .add(new T.Vector3(0, Math.max(distance, orbit.getDistance()), 0.01))
    orbit.update()
  }
  // Keep the current angle and distance when jumping across the map.
  function travel(x, z) {
    const limit = region.limit,
      to = new T.Vector3(clamp(x, -limit, limit), 0, clamp(z, -limit, limit))
    to.y = surface.height(to.x, to.z) || 0
    const offset = camera.position.clone().sub(orbit.target)
    orbit.target.copy(to)
    camera.position.copy(to).add(offset)
    orbit.update()
    invalidate()
  }
  function pivot() {
    const o = current()
    if (o) return new T.Box3().setFromObject(models.get(o.id)).getCenter(new T.Vector3())
    cast(innerWidth / 2, innerHeight / 2)
    return hit() ?? orbit.target.clone()
  }
  function setCamera(next) {
    cameraMode = next
    for (const k of ['flat', 'free', 'orbit']) $(k).classList.toggle('on', next === k)
    if (next === 'orbit') {
      orbit.target.copy(pivot())
      orbit.update()
    }
    $('hint').textContent =
      next === 'flat'
        ? 'Level · WASD keeps your height · Right-drag to look'
        : next === 'free'
          ? 'Fly · W follows your view · Right-drag to look'
          : 'Orbit · Drag around the pivot · Right-drag to pan'
    $('lookHelp').textContent = next === 'orbit' ? 'Pan' : 'Look around'
  }
  $(cameraMode).classList.add('on')
  for (const k of ['flat', 'free', 'orbit']) $(k).onclick = () => setCamera(k)
  let look
  viewport.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button === 0 && e.altKey) {
        orbit.mouseButtons.LEFT = T.MOUSE.ROTATE
        if (current()) orbit.target.copy(pivot())
        orbit.update()
      }
      if (cameraMode !== 'orbit' && e.button === 2) {
        e.stopImmediatePropagation()
        gliding = null
        viewport.setPointerCapture(e.pointerId)
        look = {
          x: e.clientX,
          y: e.clientY,
          dist: orbit.getDistance(),
          angle: camera.rotation.clone().reorder('YXZ'),
        }
      }
    },
    true,
  )
  viewport.addEventListener('pointermove', (e) => {
    if (!look) return
    camera.rotation.set(
      clamp(look.angle.x - (e.clientY - look.y) * 0.004, -1.55, 1.55),
      look.angle.y - (e.clientX - look.x) * 0.004,
      0,
      'YXZ',
    )
    orbit.target
      .copy(camera.position)
      .addScaledVector(camera.getWorldDirection(new T.Vector3()), look.dist)
    orbit.update()
  })
  function setSpeed(value) {
    $('speed').value = value
    $('speedOut').textContent = $('speed').value
  }
  $('speed').oninput = () => setSpeed($('speed').value)
  viewport.addEventListener(
    'wheel',
    (e) => {
      gliding = null
      if (!look) return
      e.preventDefault()
      e.stopImmediatePropagation()
      setSpeed(number('speed', 3, 150) * Math.exp(-e.deltaY / 500))
      $('hint').textContent = 'Camera speed ' + $('speed').value + ' m/s'
    },
    { capture: true, passive: false },
  )
  viewport.addEventListener('pointerdown', () => (gliding = null), true)
  viewport.addEventListener('lostpointercapture', () => {
    look = null
    orbit.mouseButtons.LEFT = brush || liquid ? null : T.MOUSE.ROTATE
  })
  $('home').onclick = () => {
    const p = new T.Vector3().copy(beginning())
    glide(p.clone().add(new T.Vector3(15.8, 17.2, 22)), p)
  }
  $('focus').onclick = () => {
    const o = current()
    if (!o) return notify('Select something to focus on it')
    const centre = pivot()
    const dir = camera.position.clone().sub(orbit.target).normalize()
    glide(centre.clone().addScaledVector(dir, Math.max(4, o.h, o.w, o.d) * 1.9), centre)
  }
  $('overview').onclick = () => {
    const far = region.limit * (camera.aspect < 1.3 ? 1.9 : 1.45)
    glide(new T.Vector3(0, far * 0.78, far * 0.7), new T.Vector3(0, 10, 0))
  }
  $('top').onclick = () => lookFrom(0, 1, 0.001)
  $('front').onclick = () => lookFrom(0, 0.12, 1)
  $('side').onclick = () => lookFrom(1, 0.12, 0)
  function button(parent, title, fn, on = false) {
    const b = document.createElement('button')
    b.textContent = title
    b.onclick = fn
    b.classList.toggle('on', on)
    $(parent).append(b)
  }
  // Several pieces in a file can share a name, so show the id as well.
  const titleOf = (o) => (draft.world ? o.name + ' · ' + o.id : o.name)
  // Groups take one row. Opening one lists its pieces under it.
  const PAGE = 60
  let rows = PAGE
  function hierarchy() {
    const q = $('findPlaced').value.trim().toLowerCase(),
      open = isGroup() ? selected : current()?.group,
      seen = new Map(),
      list = []
    for (const o of draft.objects) {
      if (q && !titleOf(o).toLowerCase().includes(q)) continue
      if (!o.group || q) list.push({ id: o.id, name: titleOf(o) })
      else if (!seen.has(o.group)) {
        const row = { id: o.group, group: true, pieces: [] }
        seen.set(o.group, row)
        list.push(row)
      }
      seen.get(o.group)?.pieces.push(o)
    }
    list.sort((a, b) => !!b.group - !!a.group)
    $('objects').replaceChildren()
    const go = (id) => () => {
      select(id)
      $('focus').click()
    }
    for (const row of list.slice(0, rows)) {
      const name = row.group ? groups.titleOf(row.pieces) : row.name
      button('objects', name, go(row.id), selected === row.id)
      if (row.group) $('objects').lastChild.classList.add('groupRow')
      if (row.id !== open) continue
      for (const o of row.pieces.slice(0, rows)) {
        button('objects', titleOf(o), go(o.id), selected === o.id)
        $('objects').lastChild.classList.add('inGroup')
      }
    }
    const most = Math.max(list.length, seen.get(open)?.pieces.length ?? 0)
    if (most > rows)
      button('objects', 'Show more', () => {
        rows += PAGE * 3
        hierarchy()
      })
    if (!list.length) $('objects').textContent = q ? 'Nothing matches that search.' : ''
    originalList()
    $('marks').replaceChildren()
    draft.bookmarks.forEach((b, i) =>
      button('marks', 'View ' + (i + 1), () => {
        orbit.target.copy(b.target)
        camera.position.copy(b.eye)
        orbit.update()
      }),
    )
  }
  function originalList() {
    const q = $('findOriginal').value.toLowerCase()
    const list = Array.from(native.entries.values()).filter((r) =>
      (native.describe(r).name + ' ' + r.id + ' ' + (draft.edits[r.id]?.name || ''))
        .toLowerCase()
        .includes(q),
    )
    const start = sourcePage * 24
    $('originals').replaceChildren()
    for (const r of list.slice(start, start + 24)) {
      const o = draft.edits[r.id]
      button(
        'originals',
        (o?.removed ? 'Hidden · ' : '') + (o?.name ?? native.describe(r).name),
        () => {
          select(r.id)
          $('focus').click()
        },
        selected === r.id,
      )
    }
    $('prevPage').disabled = !sourcePage
    $('nextPage').disabled = start + 24 >= list.length
  }
  $('findPlaced').oninput = () => {
    rows = PAGE
    hierarchy()
  }
  $('findOriginal').oninput = () => {
    sourcePage = 0
    originalList()
  }
  $('prevPage').onclick = () => {
    sourcePage--
    originalList()
  }
  $('nextPage').onclick = () => {
    sourcePage++
    originalList()
  }
  $('bookmark').onclick = () => {
    if (draft.bookmarks.length >= 20) return notify('20 viewpoints saved')
    change()
    draft.bookmarks.push({ eye: vec(camera.position), target: vec(orbit.target) })
    hierarchy()
  }
  function showCollision() {
    while (boxes.children.length) dispose(boxes.children[0])
    if (!$('collision').checked) return
    for (const p of [
      ...game.platforms,
      ...draft.objects.filter((o) => o.solid).flatMap(colliders),
    ]) {
      if (!p.w || !p.d) continue
      const box = new T.Box3(
        new T.Vector3(p.x - p.w / 2, p.bottom ?? p.y - 0.35, p.z - p.d / 2),
        new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
      )
      boxes.add(new T.Box3Helper(box, p.studio ? 0x58ffab : 0xff8a45))
    }
  }
  $('collision').onchange = showCollision
  function fields() {
    const o = current()
    $('work').classList.toggle('selected', !!o)
    $('right').hidden = !o
    outline.visible = !!o && !isArea()
    if (!o) return
    const area = isArea(),
      source = native.entries.get(o.id),
      style = o.kind === 'Platform' ? platformStyles[o.style] : null
    const group = isGroup()
    $('objectName').textContent = group
      ? 'Group'
      : area
        ? isLevel()
          ? 'Out of bounds'
          : 'Area'
        : style
          ? style.group
          : o.native
            ? 'Original piece'
            : catalog[o.kind]?.group === 'Earlier draft'
              ? o.kind + ' · Earlier draft'
              : gameplay.includes(o.kind) || markers[o.kind]
                ? o.kind
                : 'Placed piece'
    const show = (id, value) => ($(id).hidden = !value)
    show('areaDetails', area)
    show('platformConfig', style)
    show('landConfig', o.kind === 'Terrain')
    if (o.kind === 'Terrain') landFields(o)
    show('pitchField', !upright(o) && !fixedSize(o))
    show('rollField', !upright(o) && !fixedSize(o))
    show('ground', !area)
    const fixed = fixedSize(o),
      single = o.kind === 'Start' || o.kind === 'Portal'
    show(
      'clone',
      area
        ? !areas.isNative(o.id)
        : !o.native && !single && (session.mode || draft.world || o.kind !== 'Collectible'),
    )
    show('dimensions', !fixed)
    show('sizeTitle', !fixed)
    $('sizeTitle').textContent = group ? 'Spread (m)' : 'Size (m)'
    show('groupConfig', group)
    show('memberConfig', !group && o.group)
    $('rename').disabled = group
    $('h').parentElement.hidden = group
    if (group) groupFields()
    show('repeatField', o.kind === 'Prop')
    $('repeat').checked = !!o.repeat
    show('hintField', o.kind === 'Puzzle piece')
    $('pieceHint').value = o.hint ?? ''
    show('measure', !area && o.solid)
    show(
      'saveVariant',
      !area &&
        !source?.root &&
        (o.native || ['Platform', 'Prop', 'Replica', 'Terrain'].includes(o.kind)),
    )
    show(
      'customise',
      !area &&
        !o.removed &&
        ((source?.p && !source.stand) ||
          (!o.native && catalog[o.kind]?.group === 'Earlier draft' && o.solid)),
    )
    $('partOf').textContent = draft.world ? routes.describe(o.id) : ''
    show('revert', area ? areas.isNative(o.id) && areas.edited(o.id) : o.native)
    show('markField', source?.parts)
    show(
      'solidField',
      !area &&
        !group &&
        !o.native &&
        !style &&
        !fixed &&
        o.kind !== 'Terrain' &&
        !gameplay.includes(o.kind),
    )
    const [first = o] = group ? bunch.list.map((item) => item.o) : []
    lookFields(first, area || o.native || fixedSize(first) || gameplay.includes(first.kind))
    $('marksOn').checked = !o.hideMarks
    $('delete').disabled = !!o.removed
    if (area) {
      $('areaColor').value = o.color
      for (const b of $('areaColors').children) b.classList.toggle('on', b.title === o.color)
      const place = areas.places.find((p) => p.id === o.id)
      show('areaLook', !isLevel())
      if (isLevel())
        $('areaInfo').textContent =
          'Entering it sends the player back to their last checkpoint. Drag the coloured faces with Extrude to reshape it.'
      else
        $('areaInfo').textContent =
          (place?.total ?? 0) +
          (place?.total === 1 ? ' collectible inside' : ' collectibles inside') +
          '. Drag the coloured faces with Extrude to reshape it.'
    } else outline.setFromObject(models.get(o.id))
    if (style) {
      $('ink').value = o.ink
      $('guides').value = o.guides
      paintSwatches(o, style)
      plan.render()
    }
    $('rename').value = o.name
    for (const key of ['x', 'y', 'z', 'w', 'h', 'd', 'pitch', 'yaw', 'roll'])
      $(key).value = round(o[key] ?? 0)
    $('solid').checked = o.solid
    const warning = area || !o.solid ? '' : forms.collision(o)
    $('boxWarning').textContent = warning
    $('boxWarning').hidden = !warning
    gizmo.setRotationSnap(T.MathUtils.degToRad(Number($('angle').value)) || null)
  }
  function groupFields() {
    const kinds = new Set(bunch.list.map(({ o }) => o.kind))
    $('groupInfo').textContent =
      bunch.list.length +
      (bunch.list.length === 1 ? ' piece. ' : ' pieces. ') +
      'Click any of them to edit just that one. Escape comes back to the group.'
    $('groupSizeField').hidden = [...kinds].every((kind) => fixedSize({ kind }))
    $('groupSize').value = 100
    $('groupSizeOut').textContent = 'As placed'
  }
  let resizing = false
  $('groupSize').oninput = () => {
    if (!isGroup()) return
    if (!resizing) {
      change()
      dim()
    }
    resizing = true
    const by = $('groupSize').value / 100
    $('groupSizeOut').textContent = Math.round(by * 100) + '%'
    for (const { o, w, h, d } of bunch.list) {
      if (fixedSize(o)) continue
      const most = o.kind === 'Terrain' ? 900 : 400
      Object.assign(o, {
        w: clamp(w * by, 0.1, most),
        h: clamp(h * by, 0.1, most),
        d: clamp(d * by, 0.1, most),
      })
      if (o.kind === 'Prop') props.move(o)
      else if (o.kind !== 'Terrain') positionAsset(models.get(o.id), o)
    }
  }
  $('groupSize').onchange = () => {
    if (resizing) redraw()
    resizing = false
  }
  $('groupShuffle').onclick = () => {
    if (!isGroup()) return
    change()
    for (const { o } of bunch.list)
      if (o.kind === 'Terrain') o.seed = randomSeed()
      else o.yaw = Math.random() * 360
    redraw()
  }
  $('ungroup').onclick = () => {
    if (!isGroup()) return
    change()
    for (const { o } of bunch.list) delete o.group
    selected = null
    redraw()
    notify('Ungrouped. Each piece is on its own now')
  }
  $('wholeGroup').onclick = () => select(current()?.group)
  $('leaveGroup').onclick = () => {
    if (!current()?.group) return
    change()
    delete current().group
    redraw()
  }
  const styled = (o) => ['Platform', 'Prop', 'Terrain'].includes(o.kind)
  // The colours a piece shows until you choose others.
  function usualColour(o, side) {
    const tint = o.kind === 'Platform' && platformStyles[o.style].tint,
      top =
        o.kind === 'Terrain'
          ? (surfaces[o.surface] ?? surfaces[draft.world ? groundOf(draft.world) : 'grass'])
          : surfaces[o.material]
    if (side)
      return (surfaces[o.sides] ?? surfaces[top?.sides])?.color ?? own(o.color) ?? usualColour(o)
    if (tint) return plainTint(o.material)
    if (o.kind === 'Terrain' && !surfaces[o.surface] && draft.world?.ground.color)
      return draft.world.ground.color
    return top?.color ?? '#ffffff'
  }
  function lookFields(o, none) {
    const sides =
        o.kind === 'Platform' || o.kind === 'Terrain' || (o.kind === 'Prop' && o.material),
      base = usualColour(o)
    forms.fields(none ? null : o)
    $('lookConfig').hidden = none
    if (none) return
    $('materialField').hidden = !['Platform', 'Prop'].includes(o.kind)
    $('material').value = o.material ?? ''
    const usual = o.color === base || (!own(o.color) && styled(o))
    $('colourName').textContent = o.kind === 'Terrain' ? 'Top colour' : 'Colour'
    $('color').value = usual ? base : o.color
    $('colourReset').hidden = usual || !styled(o)
    $('sideField').hidden = !sides
    $('sideColor').value = o.sideColor ?? usualColour(o, true)
    $('sideReset').hidden = !o.sideColor
    $('effectField').hidden = !styled(o)
    $('effect').value = o.effect ?? 'standard'
    for (const option of $('effect').options)
      option.hidden = o.kind === 'Terrain' && !!effects[option.value].pieces
  }
  // White means no colour of its own, so a chosen white is a hair darker.
  const chosen = (value) => (value === '#ffffff' ? '#fefefe' : value)
  function lookEdit(id, event, apply) {
    $(id)[event] = () => {
      const some = everyone().filter((o) => o && !o.native && (!isGroup() || styled(o))),
        { value } = $(id)
      if (!some.length) return
      change()
      for (const o of some) {
        // Glass needs a piece of its own, so land in a mixed group keeps its look.
        if (id === 'effect' && o.kind === 'Terrain' && effects[value]?.pieces) continue
        apply(o, value)
      }
      redraw()
    }
  }
  lookEdit('color', 'onchange', (o, value) => (o.color = styled(o) ? chosen(value) : value))
  lookEdit(
    'colourReset',
    'onclick',
    (o) => (o.color = platformStyles[o.style]?.tint ? usualColour(o) : '#ffffff'),
  )
  lookEdit('sideColor', 'onchange', (o, value) => (o.sideColor = chosen(value)))
  lookEdit('sideReset', 'onclick', (o) => (o.sideColor = null))
  lookEdit('effect', 'onchange', (o, value) => (o.effect = value === 'standard' ? null : value))
  // Bumps and the seed follow other settings until they are chosen.
  const landSetting = (o, key) =>
    key === 'seed'
      ? seedOf(o)
      : key === 'bumps'
        ? bumpsOf(o)
        : (o[key] ?? shapes[o.shape].options[key] ?? 0)
  function landFields(o) {
    const used = controls(o)
    $('landShape').value = o.shape
    $('landSurface').value = o.surface
    $('landSides').value = o.sides
    $('landCap').value = o.capSurface ?? 'snow'
    $('capField').hidden = !o.cap
    $('landGrounded').checked = !o.float
    $('floatField').hidden = o.shape === 'island'
    $('landClean').disabled = !o.strokes?.length
    for (const key of Object.keys(landControls)) {
      const input = $('land-' + key)
      input.parentElement.hidden = !used.includes(key) || (key === 'ledge' && !o.ledges)
      input.value = landSetting(o, key)
      landLabel(key)
    }
    for (const group of ui.querySelectorAll('.landGroup'))
      group.hidden = ![...group.querySelectorAll('.slide')].some((row) => !row.hidden)
  }
  const landLabel = (key) =>
    ($('land-' + key + 'Out').textContent = landValue(key, +$('land-' + key).value))
  function redrawLand() {
    volume.land()
    fitTerrain(models.get(selected), current())
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  // Sliders show the change as you drag, and undo as one step.
  for (const key of Object.keys(landControls)) {
    let sliding = false
    $('land-' + key).oninput = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      if (!sliding) change()
      sliding = true
      // Bumps stop following the outline once either is changed.
      if (key === 'rough') o.bumps = bumpsOf(o)
      o[key] = Number($('land-' + key).value)
      landLabel(key)
      redrawLand()
    }
    $('land-' + key).onchange = () => {
      sliding = false
      redraw()
    }
  }
  const landChoice = (id, apply) =>
    ($(id).onchange = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      change()
      apply(o, $(id))
      redraw()
    })
  landChoice('landSurface', (o, { value }) => (o.surface = value))
  landChoice('landSides', (o, { value }) => (o.sides = value))
  landChoice('landCap', (o, { value }) => (o.capSurface = value))
  function landEdit(id, apply) {
    $(id).onclick = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      change()
      apply(o)
      redraw()
    }
  }
  const randomSeed = () => Math.floor(Math.random() * 10000)
  landEdit('landShuffle', (o) => (o.seed = randomSeed()))
  landEdit('landClean', (o) => delete o.strokes)
  landEdit('landReset', (o) => {
    const { surface, sides } = o
    clearShape(o)
    Object.assign(o, shapes[o.shape].options, { surface, sides })
  })
  $('landSculpt').onclick = () => {
    shapeMode = false
    chrome.open('terrainTab')
  }
  function clearShape(o) {
    for (const key of [...Object.keys(landControls), 'capSurface'])
      if (key !== 'seed') delete o[key]
  }
  landChoice('landGrounded', (o, { checked }) => (o.float = !checked))
  // Keep the size, place and surface, and take the new shape's usual sides.
  landChoice('landShape', (o, { value }) => {
    const from = shapes[o.shape],
      { name, options } = shapes[value]
    if (o.name === from.name) o.name = name
    clearShape(o)
    Object.assign(o, options, { shape: value, surface: o.surface, sides: o.sides })
  })
  $('material').onchange = () => {
    const material = $('material').value || null
    const some = everyone().filter((o) => ['Platform', 'Prop'].includes(o?.kind))
    if (!some.length) return
    change()
    for (const o of some) {
      // A plain shape follows its material until it has a colour of its own.
      if (platformStyles[o.style]?.tint && o.color === usualColour(o)) o.color = plainTint(material)
      o.material = material
    }
    redraw()
  }
  $('repeat').onchange = () => {
    const o = current()
    if (o?.kind !== 'Prop') return
    change()
    o.repeat = $('repeat').checked
    redraw()
  }
  function swatches(parent, colours, active, pick) {
    $(parent).replaceChildren(
      ...colours.map((color, i) => {
        const b = document.createElement('button')
        b.style.background = b.title = color
        b.classList.toggle('on', i === active)
        b.onclick = () => pick(color, i)
        return b
      }),
    )
  }
  function paintSwatches(o, style) {
    const colours = style.paints ?? paints
    $('paintField').hidden = style.paint === undefined
    swatches('paint', colours, o.paint ?? style.paint, (_, i) => {
      change()
      current().paint = i
      redraw()
    })
  }
  swatches('areaColors', [...paints, '#a3ed22', '#ffffff'], -1, (color) => {
    $('areaColor').value = color
    $('areaColor').onchange()
  })
  $('areaColor').onchange = () => {
    if (!isArea()) return
    change()
    sourceObject.color = $('areaColor').value
    commitSource()
    redraw()
  }
  $('deselect').onclick = () => select(null)
  $('angle').onchange = fields
  function tool(next = 'select') {
    basins.cancel()
    paths.stop()
    routes.stop()
    areas.cancel()
    mode = next
    liquid = ''
    clearHover()
    relocate = null
    variant = null
    orbit.mouseButtons.LEFT = T.MOUSE.ROTATE
    asset = brush = ''
    flat = null
    if (fixedSize(current()) && ['scale', 'extrude'].includes(mode)) mode = 'translate'
    if (isGroup() && mode === 'extrude') mode = 'scale'
    variants.clear()
    for (const b of $('brushes').children) b.classList.remove('on')
    for (const k of ['select', 'translate', 'rotate', 'scale', 'extrude'])
      $(k).classList.toggle('on', mode === k)
    gizmo.detach()
    if (mode !== 'select' && mode !== 'extrude' && current()) {
      gizmo.setMode(mode)
      gizmo.attach(models.get(selected))
      // Areas stay upright, so they only turn.
      gizmo.showX = gizmo.showZ = !(upright(current()) && mode === 'rotate')
      gizmo.showY = !(isGroup() && mode === 'scale')
      fields()
    }
    $('hint').textContent =
      mode === 'extrude'
        ? 'Drag a coloured face handle · Opposite face stays fixed'
        : mode === 'rotate'
          ? 'Drag a ring · X pitch · Y yaw · Z roll'
          : isGroup()
            ? mode === 'scale'
              ? 'Drag to spread the group out or bring it closer together'
              : 'Whole group · Click one of its pieces to edit just that one'
            : chrome.tool === 'areasTab' && !current()
              ? 'Click a box to edit it, or draw a new one'
              : 'Click to select · Drag to orbit · Right-drag to look around'
  }
  // A prop edited on its own steps out of its batch and gets a model.
  let lifted = null
  function lift(id) {
    const o = draft.objects.find((item) => item.id === id)
    if (o?.kind !== 'Prop') return
    const m = makeAsset(o, kit)
    models.set(id, m)
    layer.add(m)
    props.hide(id)
    lifted = id
  }
  function lower() {
    if (!lifted) return
    if (models.has(lifted)) dispose(models.get(lifted))
    models.delete(lifted)
    const o = draft.objects.find((item) => item.id === lifted)
    if (o) props.move(o)
    lifted = null
  }
  // Pieces in a group come as one. Once the group is held, a click picks one out.
  function picked(id) {
    const group = draft.objects.find((o) => o.id === id)?.group
    if (!group || selected === group) return id
    return draft.objects.find((o) => o.id === selected)?.group === group ? id : group
  }
  const glowMaterial = new T.MeshBasicMaterial({
    color: 0x83ffed,
    opacity: 0.2,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  let glow = null,
    bunch = null
  function dim() {
    if (!glow) return
    for (const copy of glow.children) {
      copy.geometry.dispose()
      copy.dispose()
    }
    glow.removeFromParent()
    glow = null
  }
  function moveGroup() {
    groups.carry(bunch, sourceObject, $('groupFollow').checked)
    for (const { o } of bunch.list)
      if (o.kind === 'Prop') props.move(o)
      else if (o.kind === 'Terrain') {
        // Land is drawn again once it lands.
        models.get(o.id).position.copy(o)
        models.get(o.id).rotation.y = T.MathUtils.degToRad(o.yaw)
      } else positionAsset(models.get(o.id), o)
  }
  function select(id) {
    dim()
    lower()
    bunch = null
    if (sourceProxy) {
      models.delete(sourceObject.id)
      dispose(sourceProxy)
      sourceProxy = sourceObject = null
    }
    if (guide) dispose(guide)
    guide = null
    $('report').textContent = ''
    selected = id
    if (native.entries.has(id)) {
      sourceObject = { ...(draft.edits[id] ?? native.describe(native.entries.get(id))) }
      sourceProxy = native.proxy(sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
    } else if (areas.get(id)) {
      sourceObject = {
        ...structuredClone(areas.get(id)),
        kind: 'Area',
        solid: false,
        pitch: 0,
        roll: 0,
      }
      sourceProxy = native.proxy(sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
    } else if ((sourceObject = groups.get(id))) {
      bunch = groups.grab(sourceObject)
      sourceProxy = native.proxy(sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
      glow = props.glow(
        bunch.list.map(({ o }) => o.id),
        glowMaterial,
      )
      helpers.add(glow)
    } else if (draft.objects.some((o) => o.id === id)) lift(id)
    else selected = null
    areas.show(chrome.tool === 'areasTab' || isArea() || (isLevel() && $('boundsShow').checked))
    areas.highlight(selected)
    if (areas.visible) areas.renderList()
    hub.render()
    levelHub.render()
    routes.render()
    if (id !== planned) plan.reset()
    planned = id
    const o = current()
    tool(o ? 'translate' : 'select')
    fields()
    hierarchy()
    if (o) {
      if (measuring) {
        const analysis = jumpGuide(measuring, o)
        guide = analysis.group
        helpers.add(guide)
        $('report').textContent = analysis.description
        measuring = null
      }
    }
  }
  let guide = null,
    planned
  $('measure').onclick = () => {
    measuring = { ...current() }
    $('report').textContent = 'Select another object…'
    tool()
  }
  for (const id of ['select', 'translate', 'rotate', 'scale', 'extrude'])
    $(id).onclick = () => tool(id)
  function redraw() {
    invalidate()
    bare = true
    if (sourceProxy) {
      dispose(sourceProxy)
      models.delete(sourceObject.id)
    }
    sourceProxy = sourceObject = null
    lower()
    syncLand()
    props.sync(draft.objects.filter((o) => o.kind === 'Prop'))
    const keep = new Set(draft.objects.map((o) => o.id))
    for (const [id, m] of models)
      if (!keep.has(id)) {
        dispose(m)
        models.delete(id)
      }
    native.sync(draft.edits)
    areas.sync()
    kit.sync(draft.style, native.entries, areas.placeFor)
    kit.general($, draft)
    for (const o of draft.objects) {
      if (o.kind === 'Prop') continue
      const old = models.get(o.id)
      const signature = JSON.stringify({ ...o, model: undefined }, brief)
      if (
        old &&
        o.kind !== 'Collectible' &&
        old.userData.signature === signature &&
        old.userData.geometrySource === o.model
      ) {
        positionAsset(old, o)
        continue
      }
      if (old) dispose(old)
      const m = makeAsset(o, kit)
      m.userData.signature = signature
      m.userData.geometrySource = o.model
      m.userData.courseRing = o.kind === 'Collectible' && !!session.mode
      models.set(o.id, m)
      layer.add(m)
    }
    renderer.shadowMap.needsUpdate = true
    // Keep the tool in hand, such as Extrude, while the piece is drawn again.
    const last = mode
    select(selected)
    if (current() && last !== 'select') tool(last)
    showCollision()
  }
  function refresh(soil = false) {
    paths.paint()
    if (soil) rebuildTerrain()
    else basins.rebuild()
    redraw()
    syncSound()
    light()
    skyTool.render()
  }
  function refitLand(some = lands()) {
    for (const o of some) if (models.has(o.id)) fitTerrain(models.get(o.id), o)
  }
  function rebuildTerrain() {
    volume.reset()
    sculpt(surface, landscapeSource.ground, original, draft.brushes)
    soil++
    volume.rebuild()
    basins.rebuild(true)
  }
  // A kept draft is one already open, put back after the page or world changed.
  async function load(n, discard = false, kept = null) {
    if (loading) return
    const template = sceneTitle.info(n),
      base = template?.source ?? n,
      file = fileId(n)
    const title = template?.name ?? $('level').options[base].textContent
    if (dirty && !discard) {
      $('level').selectedIndex = level
      $('pending').textContent = 'Switch to ' + title
      $('unsaved').showModal()
      $('stay').onclick = () => $('unsaved').close()
      $('discard').onclick = () => {
        $('unsaved').close()
        load(n, true)
      }
      $('saveSwitch').onclick = async () => {
        await $('save').onclick()
        $('unsaved').close()
        if (!dirty) load(n, true)
      }
      return
    }
    loading = true
    $('busy').hidden = false
    $('busy').lastChild.textContent = 'Opening ' + title
    keys.clear()
    $('work').inert = true
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const data = kept ?? (storage ? await storage('scene:' + n) : null)
      const next =
        kept ??
        (file
          ? { draft: await files.open(file), music: data?.music }
          : data
            ? validate(data)
            : { draft: blank(), music: null })
      if (file && data && !kept) Object.assign(next.draft, data.sound)
      // The game reads settings such as the climate and sea from the file.
      const index = file && files.preview(next.draft)
      const eye = kept?.history && [camera.position.clone(), orbit.target.clone()]
      level = n
      basins.clear()
      volume.clear()
      landText = ''
      isolate(false)
      sceneTitle(n)
      region.studioBlank = session.studioBlank = false
      region.editing = !!file
      region.selectedWorld = file ? index : base < 3 ? base : 0
      build(file || base < 3 ? 0 : base - 2)
      mask.install(landscapeSource.ground.material)
      native.capture()
      areas.capture()
      sourcePage = 0
      $('findOriginal').value = ''
      session.paused = true
      actor.avatar.runner.visible = false
      original = surface.heights.slice()
      basins.capture()
      surface.waterCeiling = Math.max(terrain.water.waterAt(0, 0), base === 18 ? 100 : 6)
      draft = next.draft
      music = next.music
      // Without a saved draft, start from the edits the game already has.
      const shipped = !data && n < 3 ? fromEdits(native, n) : null
      if (shipped) draft.edits = shipped.edits
      $('publish').hidden = !(n < 3)
      chrome.setKind(!!file, draft.world?.type === 'level')
      routes.reset()
      selected = measuring = null
      if (!kept?.history) past.length = future.length = 0
      test.clear()
      if (eye) {
        camera.position.copy(eye[0])
        orbit.target.copy(eye[1])
      } else {
        chrome.open(file ? 'worldTab' : 'library')
        home()
      }
      refresh(!!(draft.brushes.length || draft.volumes.length))
      variants.reset()
      setDirty(!!kept?.dirty)
      minimap.refresh()
      $('report').textContent = ''
      document.title = 'Skybound Studio · ' + title
      if (ready) sceneTitle.opened(n)
      notify(
        file
          ? 'Opened src/worlds/files/' + file + '.json'
          : storage
            ? 'Local draft · ' +
              (data ? 'Restored' : 'Ready') +
              (shipped?.skipped.length
                ? ' · ' + shipped.skipped.length + ' game edits no longer match'
                : '')
            : 'Storage unavailable · use Export',
      )
    } catch (e) {
      notify(e.message)
      $('level').selectedIndex = level
      console.error(e)
    } finally {
      $('busy').hidden = true
      loading = false
      $('work').inert = false
    }
  }
  $('level').onchange = () => load($('level').selectedIndex)
  async function saveFile() {
    const stamp = past.at(-1)
    try {
      nameParts()
      const path = await files.save(draft)
      // Music is a local reference track, so it stays out of the file.
      const { volume, loop, trim } = draft
      await storage?.('scene:' + level, { music, sound: { volume, loop, trim } })
      if (stamp === past.at(-1)) setDirty(false)
      notify('Saved to ' + path)
    } catch (e) {
      notify('Not saved · ' + e.message)
    }
  }
  $('save').onclick = async () => {
    if (draft.world) return saveFile()
    if (!storage) return notify('Storage unavailable · use Export')
    const id = level,
      stamp = past.at(-1)
    try {
      await storage('scene:' + level, { draft, music })
      if (level === id && stamp === past.at(-1)) {
        setDirty(false)
        notify('Saved locally · ' + draft.objects.length + ' objects')
      }
    } catch {
      notify('Save failed · export a backup instead')
    }
  }
  window.addEventListener('beforeunload', (e) => {
    if (dirty) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  $('export').onclick = async () => {
    if (draft.world) {
      nameParts()
      const url = URL.createObjectURL(new Blob([files.text(draft)], { type: 'application/json' }))
      download(draft.world.id + '.json', url)
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      return
    }
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ level, template: sceneTitle.info(level), draft, music })], {
        type: 'application/json',
      }),
    )
    download('skybound-' + level + '.json', url)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  $('publish').onclick = async () => {
    try {
      const { edits, skipped, dropped } = await publish(native, draft, level),
        lines = [
          ...skipped.map(({ name, reason }) => 'Not sent: ' + name + '. ' + reason + '.'),
          ...dropped.map((e) => 'No longer in the game: ' + (e.name ?? e.type) + '.'),
        ]
      $('publishedInfo').textContent =
        edits.length +
        (edits.length === 1 ? ' edit is' : ' edits are') +
        ' now in src/worlds/edits/' +
        worldFiles[level] +
        '.json.'
      $('publishedSkips').replaceChildren(
        ...lines.map((text) => {
          const li = document.createElement('li')
          li.textContent = text
          return li
        }),
      )
      $('published').showModal()
    } catch (e) {
      notify('Edits were not sent · ' + e.message)
    }
  }
  $('publishedClose').onclick = () => $('published').close()
  $('import').onclick = () => $('file').click()
  $('file').onchange = async () => {
    const file = $('file').files[0]
    $('file').value = ''
    if (!file) return
    try {
      if (file.size > 50 * 1024 * 1024) throw Error('Project exceeds 50 MB.')
      const data = JSON.parse(await file.text())
      if (data.format) return await load(await files.add(data))
      if (data.level !== level && data.template) {
        validate(data)
        await sceneTitle.restore(data)
        return
      }
      if (data.level !== level) throw Error('Open the source level before importing this file.')
      const next = validate(data)
      change()
      draft = next.draft
      music = next.music
      selected = null
      refresh(true)
      notify('Imported · Save to keep this draft')
    } catch (e) {
      notify(e.message)
    }
  }
  $('upload').onclick = () => $('track').click()
  $('track').onchange = async () => {
    const file = $('track').files[0],
      id = level
    $('track').value = ''
    if (!file) return
    try {
      const next = await readAudio(file)
      if (id !== level) return
      change()
      music = next
      syncSound()
      notify('Track ready · Save to keep it with this level')
    } catch (e) {
      notify(e.message)
    }
  }
  $('remove').onclick = () => {
    change()
    music = null
    syncSound()
  }
  $('volume').oninput = () => {
    audio.volume()
  }
  $('volume').onchange = () => {
    change()
    draft.volume = Number($('volume').value)
  }
  $('loop').onchange = () => {
    change()
    draft.loop = $('loop').checked
    audio.refresh()
  }
  $('trim').onchange = () => {
    change()
    draft.trim = $('trim').checked
    audio.refresh()
  }
  for (const k of ['shape', 'tint', 'size'])
    $(k).onchange = () => {
      change()
      draft.style[k] = k === 'size' ? number(k, 0.25, 3) : $(k).value
      redraw()
    }
  $('resetStyle').onclick = () => {
    change()
    draft.style = blank().style
    redraw()
  }
  for (const k of ['sun', 'fill', 'mist']) {
    $(k).oninput = () => {
      const value = Number($(k).value)
      region.light = { ...draft.light, [k]: value }
      region.mist = region.light.mist
      worldScene.setLook()
      renderer.shadowMap.needsUpdate = true
    }
    $(k).onchange = () => {
      change()
      draft.light[k] = Number($(k).value)
      light()
    }
  }
  $('resetLight').onclick = () => {
    change()
    draft.light = blank().light
    refresh()
  }
  $('photo').onclick = () => {
    helpers.visible = false
    renderer.render(scene, camera)
    download('skybound-view.png', renderer.domElement.toDataURL())
    helpers.visible = true
  }
  function updateModel(o) {
    if (isArea() || isGroup() || (o.kind === 'Collectible' && !session.mode)) {
      commitSource()
      redraw()
      return
    }
    commitSource()
    // Neighbours and water settle around a land shape once it has moved.
    if (o.kind === 'Terrain') {
      syncLand()
      for (const land of lands()) positionAsset(models.get(land.id), land)
    } else positionAsset(models.get(o.id), o)
    fields()
    showCollision()
    renderer.shadowMap.needsUpdate = true
  }
  function editPlatform(id, apply) {
    $(id).onchange = () => {
      const o = current()
      if (o?.kind !== 'Platform') return
      change()
      apply(o, $(id).value)
      redraw()
    }
  }
  editPlatform('guides', (o, value) => (o.guides = value))
  editPlatform('ink', (o, value) => (o.ink = value))
  $('saveVariant').onclick = () => variants.save(current())
  $('marksOn').onchange = () => {
    change()
    sourceObject.hideMarks = !$('marksOn').checked
    commitSource()
  }
  // Swap an original, or a piece from an early draft, for the matching style.
  function matchingStyle(kind) {
    const local = [
      {},
      { bridge: 'timber', rock: 'pillar', masonry: 'terrace', house: 'roof' },
      { bridge: 'pier', rock: 'coral', masonry: 'temple', house: 'beach' },
    ][region.worldIndex]
    const id =
      local[kind] ??
      { Bridge: 'bridge', Crate: 'crate', Wall: 'wallrun', Island: 'rock', Pillar: 'masonry' }[
        kind
      ] ??
      kind
    return platformStyles[id] ? id : 'deck'
  }
  $('customise').onclick = () => {
    const old = current(),
      p = native.entries.get(selected)?.p
    if (!old || draft.objects.length >= objectLimit) return
    change()
    const base = piece('Platform', matchingStyle(p?.kind ?? old.kind))
    const o = { ...base, id: uid(base.style), parts: 12, yaw: p ? 0 : old.yaw, name: old.name }
    if (p) {
      const top = p.y,
        bottom = Math.min(top - 0.5, Math.max(old.y, surface.height(p.x, p.z) || old.y))
      Object.assign(o, { x: p.x, y: bottom, z: p.z, h: clamp(top - bottom, 0.5, 400) })
      Object.assign(o, { w: clamp(p.w, 0.1, 400), d: clamp(p.d, 0.1, 400) })
      sourceObject.removed = true
      commitSource()
    } else {
      for (const k of ['x', 'y', 'z', 'w', 'h', 'd']) o[k] = old[k]
      draft.objects = draft.objects.filter((item) => item.id !== old.id)
    }
    draft.objects.push(o)
    selected = o.id
    redraw()
  }
  $('pieceHint').onchange = () => {
    change()
    current().hint = $('pieceHint').value.trim()
  }
  for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 'pitch', 'yaw', 'roll', 'solid', 'rename'])
    $(k).onchange = () => {
      const o = current()
      if (!o) return
      change()
      if (k === 'rename') o.name = $(k).value.trim() || o.kind
      else if (k === 'solid') o.solid = $(k).checked
      else if (fixedSize(o) && 'whd'.includes(k)) return
      else
        o[k] = 'whd'.includes(k)
          ? number(k, 0.1, isArea() || isGroup() ? 1200 : o.kind === 'Terrain' ? 900 : 400)
          : number(k, -1500, 1500)
      if (isGroup()) moveGroup()
      updateModel(o)
      hierarchy()
    }
  $('ground').onclick = () => {
    if (isGroup()) {
      change()
      for (const { o } of bunch.list) {
        const y = o.kind === 'Terrain' ? surface.baseHeight(o.x, o.z) : surface.height(o.x, o.z)
        if (Number.isFinite(y)) o.y = y
      }
      return redraw()
    }
    const o = current(),
      y = o.kind === 'Terrain' ? surface.baseHeight(o.x, o.z) : surface.height(o.x, o.z)
    if (Number.isFinite(y)) {
      change()
      o.y = y
      updateModel(o)
    }
  }
  $('delete').onclick = () => {
    if (!current()) return
    change()
    if (isArea()) areas.remove(selected)
    else if (isGroup()) {
      const gone = new Set(bunch.list.map(({ o }) => o.id))
      for (const route of draft.routes ?? [])
        route.steps = route.steps.filter((step) => !gone.has(step.id))
      draft.objects = draft.objects.filter((o) => !gone.has(o.id))
    } else if (sourceObject) {
      sourceObject.removed = true
      commitSource()
    } else {
      // A route can't step on something that's gone.
      for (const route of draft.routes ?? [])
        route.steps = route.steps.filter((step) => step.id !== selected)
      draft.objects = draft.objects.filter((o) => o.id !== selected)
    }
    selected = null
    redraw()
  }
  $('revert').onclick = () => {
    if (!sourceObject) return
    change()
    if (isArea()) areas.revert(selected)
    else delete draft.edits[selected]
    redraw()
  }
  $('clone').onclick = () => {
    if (isArea()) return areas.copy(selected)
    if (isGroup()) return cloneGroup()
    if (
      sourceObject ||
      !current() ||
      draft.objects.length >= objectLimit ||
      (!session.mode && current().kind === 'Collectible' && !room('Collectible'))
    )
      return notify('This world has no room for another')
    change()
    const o = { ...current(), id: uid(current().style ?? current().shape ?? current().kind) }
    if (o.arrows) o.arrows = o.arrows.map((a) => ({ ...a }))
    o.x += o.w + 1
    draft.objects.push(o)
    selected = o.id
    redraw()
  }
  function cloneGroup() {
    const list = bunch.list.map((item) => item.o),
      rings = list.filter((o) => o.kind === 'Collectible').length
    if (
      draft.objects.length + list.length > objectLimit ||
      (rings && !session.mode && rings > room('Collectible'))
    )
      return notify('This ' + (session.mode ? 'level' : 'world') + ' has no room for another group')
    change()
    const used = names(),
      group = uid('group', used),
      step = bunch.from.w + 2
    for (const old of list) {
      const o = { ...copyOf(old), group, x: old.x + step }
      o.id = uid(o.style ?? o.shape ?? o.kind, used)
      const from = surface.height(old.x, old.z),
        to = surface.height(o.x, o.z)
      if (Math.abs(old.y - from) < 0.4 && Number.isFinite(to)) o.y += to - from
      draft.objects.push(o)
    }
    selected = group
    redraw()
  }
  const snap = () => Number($('snap').value) || 0
  const drawFaces = extrusion(
    $,
    camera,
    current,
    change,
    (s) => {
      if (s.kind === 'Terrain') volume.land()
      positionAsset(models.get(s.id), s)
      if (isArea()) areas.follow(s)
      else commitSource()
      fields()
      motion()
    },
    snap,
    () => updateModel(current()),
  )
  $('snap').onchange = () => gizmo.setTranslationSnap(snap() || null)
  let moved = false
  gizmo.addEventListener('dragging-changed', (e) => {
    dragging = e.value
    orbit.enabled = !dragging
    if (dragging) {
      moved = false
      change()
      dim()
    } else {
      // A click on a handle that moved nothing leaves no undo step.
      if (!moved) {
        past.pop()
        setDirty(dirty)
      }
      if (current()) updateModel(current())
    }
  })
  gizmo.addEventListener('objectChange', () => {
    const m = gizmo.object,
      o = current()
    if (!m || !o) return
    moved = true
    const most = isArea() || isGroup() ? 1200 : o.kind === 'Terrain' ? 900 : 400
    Object.assign(o, vec(m.position), {
      w: clamp(m.scale.x, 0.1, most),
      h: clamp(m.scale.y, 0.1, most),
      d: clamp(m.scale.z, 0.1, most),
    })
    const rot = m.rotation.clone().reorder('YXZ')
    o.pitch = T.MathUtils.radToDeg(rot.x)
    o.yaw = T.MathUtils.radToDeg(rot.y)
    o.roll = T.MathUtils.radToDeg(rot.z)
    if (o.native) native.apply(o)
    if (isArea()) areas.follow(o)
    if (isGroup()) moveGroup()
    if (o.kind === 'Platform') fitPlatform(m, o)
    if (o.kind === 'Prop') fitProp(m, o)
    if (o.kind === 'Terrain') {
      volume.land()
      fitTerrain(m, o)
    }
    fields()
  })
  function chooseGameplay(kind) {
    const prior = sourceObject
    select(null)
    asset = kind
    $('hint').textContent =
      'Place ' + kind.toLowerCase() + ' · Shift-click to repeat · Esc to cancel'
    if (!session.mode && !session.studioBlank && kind === 'Collectible') {
      relocate =
        prior?.kind === 'Collectible'
          ? prior
          : Object.values(draft.edits).find((o) => o.removed && o.kind === 'Collectible')
      $('hint').textContent = relocate
        ? 'Click to place this collectible'
        : 'This world is full. Click a collectible to move it.'
    }
  }
  const brushHelp = {
    Dig: 'Hollow out the surface along your view. Aim into a bank to tunnel.',
    Grow: 'Build outwards from any face. Aim underneath a ledge to extend it downwards.',
    Raise: 'Lift the ground to form hills and ridges.',
    Lower: 'Carve a hollow. Use Water to fill it.',
    Smooth: 'Soften sharp changes without flattening the landscape.',
    Flatten: 'Paint at the elevation of your first click.',
    Plateau: 'Create a raised shelf above your first click.',
    Restore: 'Blend the ground back towards its original elevation.',
  }
  let lastBrush = 'Raise',
    lastLiquid = 'Water'
  function landTool(id) {
    select(null)
    orbit.mouseButtons.LEFT = null
    $('select').classList.remove('on')
    if (id === 'Paths') {
      brush = id
      return
    }
    if (['Water', 'Lava'].includes(id)) {
      liquid = lastLiquid = id
      $('pond').classList.toggle('on', id === 'Water')
      $('magma').classList.toggle('on', id === 'Lava')
      $('hint').textContent = 'Click the ground to add ' + id.toLowerCase()
      return
    }
    const ball = ['Dig', 'Grow'].includes(id)
    $('worldRadius').limit(...(ball ? brushLimits.dig : brushLimits.radius))
    $('worldRadius').oninput()
    $('strength').parentElement.hidden = ['Smooth', 'Flatten', 'Restore'].includes(id) || ball
    $('hardness').parentElement.hidden = ball
    $('brushTall').parentElement.hidden = !ball
    brush = lastBrush = id
    $('brushInfo').textContent = brushHelp[id]
    tipButtons()
    for (const b of $('brushes').children) b.classList.toggle('on', b.textContent === id)
    $('hint').textContent = id + ' · Hold to repeat · [ ] size · Shift [ ] turn · Alt-drag to orbit'
  }
  // The brush's outline, and whether it works on the ground, on shapes or both.
  let tip = 'round',
    target = 'both'
  const targetHelp = {
    both: 'Everything under the brush, so hills and the ground change together.',
    ground: 'Only the base ground. Shapes stay as they are, even where they overlap.',
    shapes: 'Only the shapes you placed. The ground around them stays as it is.',
  }
  function tipButtons() {
    for (const b of $('brushTips').children) {
      b.classList.toggle('on', b.dataset.tip === tip)
      // Nothing holds up the middle of a ring once it is dug.
      b.hidden = ball() && b.dataset.tip === 'ring'
    }
    $('brushTarget').hidden = brush === 'Grow'
    for (const id of ['Both', 'Ground', 'Shapes'])
      $('target' + id).classList.toggle('on', id.toLowerCase() === target)
    $('targetInfo').textContent =
      brush === 'Grow' ? 'Growing adds new land, so it works anywhere.' : targetHelp[target]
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
  // Only what differs from a plain round brush.
  function tipSettings() {
    const turn = number('brushTurn', 0, 360) % 360,
      stretch = number('stretch', 0.1, 10),
      tall = number('brushTall', 0.1, 10),
      op = {}
    if (tip !== 'round' && !(ball() && tip === 'ring')) op.tip = tip
    if (turn && (op.tip || stretch !== 1)) op.turn = turn
    if (stretch !== 1) op.stretch = stretch
    if (ball() && tall !== 1) op.tall = tall
    return op
  }
  let shapeMode = true
  function landPage(brushes) {
    $('shapePage').hidden = brushes
    $('brushPage').hidden = !brushes
    $('landShapes').classList.toggle('on', !brushes)
    $('landBrushes').classList.toggle('on', brushes)
    if (brushes) return landTool(lastBrush)
    variants.fillShapes()
    if (brush || liquid) select(null)
  }
  $('landShapes').onclick = () => {
    shapeMode = true
    landPage(false)
  }
  $('landBrushes').onclick = () => {
    shapeMode = false
    landPage(true)
  }
  function openTool(key) {
    routes.draw()
    if (key === 'terrainTab') landPage(!shapeMode)
    else if (key === 'waterTab') landTool(lastLiquid)
    else if (key === 'pathsTab') paths.open()
    else if (key === 'areasTab') select(isArea() ? selected : null)
    else if (brush || liquid || isArea()) select(null)
    else tool('select')
    $('landReadout').textContent = ''
  }
  for (const shape of ['box', 'circle', 'polygon'])
    $('area-' + shape).onclick = () => {
      areas.arm(shape)
      $('select').classList.remove('on')
      orbit.mouseButtons.LEFT = null
    }
  $('boundsShow').onchange = () => select(selected)
  $('pond').onclick = () => landTool('Water')
  $('magma').onclick = () => landTool('Lava')
  $('brushes').onclick = (e) => {
    if (e.target.tagName === 'BUTTON') landTool(e.target.textContent)
  }
  $('presets').onclick = (e) => {
    const preset = { Detail: [4, 0.6, 0.15], Hills: [28, 4, 0.12], Basin: [18, 7, 0.47] }[
      e.target.textContent
    ]
    if (!preset) return
    ;['worldRadius', 'strength', 'hardness'].forEach((k, i) => {
      $(k).value = preset[i]
      $(k).oninput()
    })
    landTool(e.target.textContent === 'Basin' ? 'Lower' : 'Raise')
  }
  const ray = new T.Raycaster()
  function cast(x, y) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  }
  // The ground or a land shape, whichever the pointer meets first.
  function landHit() {
    const ground = volume.hit(ray)
    if (target === 'ground' && brush !== 'Grow') return { point: ground, shape: null }
    const [shape] = ray.intersectObjects(
      lands()
        .map((o) => models.get(o.id))
        .filter(Boolean),
      true,
    )
    if (!shape || (ground && ray.ray.origin.distanceTo(ground) <= shape.distance + 0.02))
      return { point: ground, shape: null }
    let root = shape.object
    while (root.parent !== layer) root = root.parent
    return { point: shape.point, shape: root.userData.id }
  }
  function hit() {
    const ground = volume.hit(ray),
      reach = ground ? ray.ray.origin.distanceTo(ground) : Infinity,
      [model] = ray.intersectObjects(
        layer.children.filter((m) => m !== props.root),
        true,
      ),
      solid = [model, props.hit(ray.ray), native.pick(ray)]
        .filter(Boolean)
        .sort((a, b) => a.distance - b.distance)[0]
    return solid && solid.distance < reach ? solid.point : ground
  }
  $('course').onclick = () => {
    cast(innerWidth / 2, innerHeight / 2)
    const p = hit()
    if (!p) return notify('Aim at terrain or a structure first')
    const dir = camera.getWorldDirection(new T.Vector3())
    const yaw = Math.round(Math.atan2(dir.x, dir.z) / (Math.PI / 2)) * (Math.PI / 2)
    p.y += 9
    const pieces = trainingRoute(p, yaw, number('gap', 0, 18), number('rise', -4, 4))
    if (
      pieces.some((o) => Math.max(Math.abs(o.x), Math.abs(o.z)) > region.limit - 3) ||
      draft.objects.length + pieces.length > objectLimit
    )
      return notify('Not enough space for the route')
    change()
    draft.objects.push(...pieces)
    selected = pieces[0].id
    redraw()
    orbit.target.copy(p)
    camera.position.copy(p).add(new T.Vector3(-Math.sin(yaw) * 14, 9, -Math.cos(yaw) * 14))
    orbit.update()
    notify('Practice route ready · Play here starts on deck 1')
  }
  // Scatter places many at once. Props are cheap to draw, the rest less so.
  const scattered = ['Platform', 'Prop', 'Terrain', 'Replica', ...gameplay]
  const scatterMost = (kind) =>
    kind === 'Prop' ? 2000 : kind === 'Terrain' ? 40 : kind === 'Replica' ? 100 : 300
  let many = false
  const spreading = () =>
    many &&
    (scattered.includes(asset) || catalog[asset]?.group === 'Earlier draft') &&
    !(asset === 'Collectible' && !session.mode && !session.studioBlank)
  const spread = () => ({
    count: Math.round(number('scatter', 2, 2000)),
    radius: number('radius', 1, 450),
    apart: number('apart', 0, 60),
    vary: number('vary', 0, 80) / 100,
    turn: $('scatterTurn').checked,
    dry: $('scatterDry').checked,
  })
  function snapped({ x, z }) {
    const step = snap()
    return step ? { x: Math.round(x / step) * step, z: Math.round(z / step) * step } : { x, z }
  }
  function setMany(value) {
    many = value
    $('placeOne').classList.toggle('on', !many)
    $('placeMany').classList.toggle('on', many)
    $('scatterMore').hidden = !many
    mask.hide()
    scatterText()
  }
  function scatterText() {
    const { count, radius, apart, vary } = spread()
    $('scatterRange').value = Math.round((100 * Math.log(count / 2)) / Math.log(1000))
    $('radiusOut').textContent = radius + ' m'
    $('apartOut').textContent = apart ? apart + ' m' : 'Any'
    $('varyOut').textContent = vary ? '± ' + Math.round(vary * 100) + '%' : 'None'
    $('scatterNote').textContent =
      'Pick an asset, then click the ground. It lands as one group. Up to 2,000 props, 300 platforms or pickups, or 40 land shapes at once.'
  }
  $('placeOne').onclick = () => setMany(false)
  $('placeMany').onclick = () => setMany(true)
  // Fine steps for a few copies, big ones for a forest.
  $('scatterRange').oninput = () => {
    $('scatter').value = Math.round(2 * 1000 ** ($('scatterRange').value / 100))
    scatterText()
  }
  for (const id of ['scatter', 'radius', 'apart', 'vary']) $(id).oninput = scatterText
  $('scatter').onchange = () => ($('scatter').value = spread().count)
  setMany(false)
  // How many more of a kind this scene can hold.
  function room(kind) {
    const have = draft.objects.filter((o) => o.kind === kind).length
    if (kind === 'Collectible' && !session.mode)
      return (draft.world ? rules[draft.world.rules] : region.isles ? 500 : 300) - have
    if (kind === 'Puzzle piece') return 12 - have
    return Infinity
  }
  function place(point, repeat) {
    if (asset === 'Out of bounds') return areas.drop(point)
    if (asset === 'Collectible' && !session.mode && !session.studioBlank) {
      if (!relocate) return
      change()
      selected = relocate.id
      draft.edits[selected] = { ...relocate, ...vec(point), y: point.y + 0.58, removed: false }
      redraw()
      return
    }
    // A world has one start and one portal, so placing it again moves it.
    const single =
      (asset === 'Start' || asset === 'Portal') && draft.objects.find((o) => o.kind === asset)
    if (single) {
      change()
      Object.assign(single, vec(point))
      selected = single.id
      redraw()
      return
    }
    const kind = asset,
      def = variant ?? catalog[kind],
      wanted = spreading() ? spread() : { count: 1, vary: 0 },
      free = Math.min(room(kind), objectLimit - draft.objects.length),
      count = Math.min(free, scatterMost(kind), wanted.count)
    if (count < 1) return notify('No room for more of these here')
    const wet = (x, z) => terrain.water.waterAt(x, z) > surface.height(x, z) + 0.1
    const spots =
      count > 1
        ? scatterSpots(
            {
              ...wanted,
              count,
              snap: snap(),
              allowed: (x, z) =>
                Math.max(Math.abs(x), Math.abs(z)) <= region.limit && !(wanted.dry && wet(x, z)),
            },
            point,
          )
        : [snapped(point)]
    if (!spots.length) return notify('Nothing fits there. Try more spread, or allow water')
    change()
    const used = names(),
      group = spots.length > 1 ? uid('group', used) : undefined,
      title = def.name ?? kind
    let same = draft.world ? 0 : draft.objects.filter((o) => o.name.startsWith(title)).length
    spots.forEach(({ x, z }, i) => {
      const on = surface.height(x, z),
        size = fixedSize({ kind }) ? 1 : 1 + wanted.vary * (Math.random() * 2 - 1),
        most = kind === 'Terrain' ? 900 : 400
      const o = {
        ...def,
        ...(def.arrows && { arrows: def.arrows.map((a) => ({ ...a })) }),
        x,
        // The first lands exactly where you clicked, such as on a deck.
        y: i || !Number.isFinite(point.y) ? on : point.y,
        z,
        w: clamp(def.w * size, 0.1, most),
        h: clamp(def.h * size, 0.1, most),
        d: clamp(def.d * size, 0.1, most),
        kind,
        group,
        name: draft.world ? title : title + ' ' + ++same,
        id: uid(def.style ?? def.shape ?? kind, used),
        yaw: 0,
        parts: def.parts ?? 12,
      }
      // Collision boxes stay level with the map, so solid pieces take quarter turns.
      if (group && wanted.turn)
        o.yaw = def.solid ? Math.floor(Math.random() * 4) * 90 : Math.round(Math.random() * 72) * 5
      if (group === undefined) delete o.group
      if (kind === 'Terrain') {
        if (group) o.seed = randomSeed()
        else o.seed ??= randomSeed()
      }
      draft.objects.push(o)
      selected = group ?? o.id
    })
    if (group)
      notify(
        spots.length < wanted.count
          ? 'Placed ' +
              spots.length +
              ' of ' +
              wanted.count +
              (spots.length < count
                ? '. More spread or less space between them fits the rest'
                : '. That is the most at once here')
          : 'Placed ' + spots.length + ' as one group',
      )
    redraw()
    if (repeat) {
      if (def !== catalog[kind]) chooseVariant(def, kind)
      else chooseGameplay(kind)
    }
  }
  let shorelineDirty = false
  let down,
    hover,
    hoverId,
    pointer,
    painting = false,
    lastStamp
  const ring = new T.Mesh(
    new T.RingGeometry(0.96, 1, 144).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x76ffe1,
      depthTest: false,
      transparent: true,
      opacity: 0.92,
      side: T.DoubleSide,
    }),
  )
  ring.visible = false
  ring.renderOrder = 120
  helpers.add(ring)
  function clearHover() {
    invalidate()
    mask.hide()
    ring.visible = false
    if (hover) {
      dispose(hover)
      hover = null
      hoverId = null
    }
    viewport.style.cursor = ''
  }
  function pick() {
    if (chrome.tool === 'areasTab') return areas.pick(ray)
    // Out of bounds boxes surround a course, so anything else comes first.
    return pickPiece() ?? (isLevel() ? areas.pick(ray) : null)
  }
  function pickPiece() {
    // Props are found through their lists, as only the ones in view are drawn.
    const [model] = ray.intersectObjects(
        layer.children.filter((m) => m !== props.root && m.visible),
        true,
      ),
      prop = props.root.visible ? props.hit(ray.ray) : null,
      stock = native.pick(ray),
      near = (hit) => hit?.distance ?? Infinity
    if (near(stock) < Math.min(near(model), near(prop))) return stock.piece?.id ?? null
    if (near(prop) < near(model)) return prop.id
    if (!model) return null
    let obj = model.object
    while (obj.parent !== layer) obj = obj.parent
    return obj.userData.id
  }
  function preview(id) {
    if (areas.get(id) || (!id && areas.visible)) {
      clearHover()
      areas.highlight(id ?? selected)
      viewport.style.cursor = id ? 'pointer' : ''
      if (id) $('hint').textContent = areas.get(id).name + ' · Click to edit'
      return
    }
    if (id === hoverId) return
    clearHover()
    if (!id) {
      $('hint').textContent = 'Click to select · Drag to orbit · F to focus'
      return
    }
    const r = native.entries.get(id)
    const together = r ? [] : groups.members(id)
    const o = r
      ? (draft.edits[id] ?? native.describe(r))
      : together.length
        ? { name: groups.titleOf(together) }
        : draft.objects.find((m) => m.id === id)
    if (!o || o.removed) return
    hoverId = id
    hover = new T.Group()
    const mat = new T.MeshBasicMaterial({
      color: 0x83ffed,
      opacity: 0.32,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
    function highlight(geometry, matrix) {
      const m = new T.Mesh(geometry, mat)
      m.applyMatrix4(matrix)
      hover.add(m)
    }
    if (r && !r.root) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(native.pieces.soup(r).position, 3))
      // The outline follows a piece that has been moved.
      highlight(g, r.stand ? native.moved(r) : new T.Matrix4())
    } else if (r) r.root.traverse(outlineMesh)
    else {
      const ids = together.length ? together.map((p) => p.id) : [id]
      hover.add(props.glow(ids, mat))
      for (const one of ids.slice(0, 150)) models.get(one)?.traverse(outlineMesh)
    }
    function outlineMesh(n) {
      if (n.isMesh) highlight(n.geometry.clone(), n.matrixWorld)
    }
    helpers.add(hover)
    $('hint').textContent = o.name + ' · Click to select'
    viewport.style.cursor = 'pointer'
  }
  const ball = () => brush === 'Dig' || brush === 'Grow'
  let held,
    nextStamp = 0
  // The shapes this brush reaches. One in the air only counts when it is the
  // one you point at, and then the ground below it is left alone.
  function under(p, shape, op) {
    if (target === 'ground') return []
    const { reach } = tipOf(op),
      own = shape && volume.terrain.find(shape)
    if (own?.floating) return [own]
    return volume.terrain.list.filter((part) => {
      if (part.floating || Math.hypot(part.o.x - p.x, part.o.z - p.z) > part.reach + reach)
        return false
      if (part.o.id === shape || part.depthAt(...part.local(p.x, p.z)) > 0) return true
      for (let i = 0; i < 32; i++) {
        const a = (i * Math.PI) / 8,
          r = reach * (i < 16 ? 0.5 : 0.92)
        if (part.depthAt(...part.local(p.x + r * Math.cos(a), p.z + r * Math.sin(a))) > 0)
          return true
      }
      return false
    })
  }
  function paint(p, shape) {
    const radius = number('worldRadius', ...(ball() ? brushLimits.dig : brushLimits.radius)),
      settings = tipSettings()
    const now = performance.now()
    if (
      !p ||
      (ball() ? draft.volumes.length >= 800 : draft.brushes.length >= 4000) ||
      (lastStamp &&
        now < nextStamp &&
        (ball() || Math.hypot(p.x - lastStamp.x, p.z - lastStamp.z) < radius * 0.32))
    )
      return
    const parts = ball() ? [] : under(p, shape, { ...settings, radius })
    if (target === 'shapes' && !parts.length && !ball()) return
    if (!lastStamp) change(true)
    lastStamp = p
    if (ball()) {
      const op = { ...vec(p), radius, mode: brush, ...settings }
      if (brush === 'Dig' && target !== 'both') op.target = target
      draft.volumes.push(op)
      volume.update(op)
      volume.land()
      grass.touch(p.x, p.z, radius)
      refitLand(lands().filter((o) => volume.terrain.holes(volume.terrain.find(o.id)).includes(op)))
      motion()
      // Big holes take longer to draw, so leave the page room to breathe.
      const spent = performance.now() - now
      nextStamp = now + Math.max(230, spent * 2.5)
      return
    }
    flat ??= p.y
    const stamp = {
      ...vec(p),
      y: flat,
      radius,
      strength: number('strength', ...brushLimits.strength),
      mode: brush,
      hardness: number('hardness', 0, 0.95),
      ...settings,
    }
    if (target !== 'shapes' && !parts[0]?.floating) {
      draft.brushes.push(stamp)
      shorelineDirty =
        sculpt(surface, landscapeSource.ground, original, [stamp], true) || shorelineDirty
    }
    paintShapes(p, parts, stamp)
    grass.touch(p.x, p.z, radius)
    nextStamp = now + Math.max(115, (performance.now() - now) * 2)
    motion()
  }
  // Brush edits on a shape belong to it, so they follow it around.
  function paintShapes(p, parts, stamp) {
    const touched = []
    for (const part of parts) {
      const o = draft.objects.find((item) => item.id === part.o.id),
        [x, z] = part.local(p.x, p.z)
      if ((o.strokes?.length ?? 0) >= 600) {
        notify(o.name + ' has as many strokes as it can hold')
        continue
      }
      const stroke = { ...stamp, x: x / o.w, z: z / o.d, y: flat - o.y }
      if (stroke.tip || stroke.stretch)
        stroke.turn = ((((stroke.turn ?? 0) - o.yaw) % 360) + 360) % 360 || undefined
      o.strokes = [...(o.strokes ?? []), stroke]
      touched.push(o)
    }
    if (!touched.length) return
    volume.land()
    for (const o of touched) fitTerrain(models.get(o.id), o)
    shorelineDirty = true
  }
  function cursor(e) {
    cast(e.clientX, e.clientY)
    if (areas.armed) {
      const p = basins.hit(ray, volume.hit(ray))
      if (painting) areas.move(p)
      return
    }
    if (brush || liquid) {
      const { point, shape } = liquid || brush === 'Paths' ? {} : landHit(),
        p = liquid ? basins.hit(ray, volume.hit(ray)) : (point ?? volume.hit(ray)),
        own = shape && volume.terrain.find(shape)
      if (!p) mask.hide()
      if (brush === 'Paths') {
        if (painting) paths.move(p)
        return
      }
      ring.visible = !!p && !ball()
      if (p) {
        ring.position.copy(p)
        const size = liquid
            ? $('hollow').classList.contains('on')
              ? 1
              : +$('poolRadius').value
            : +$('worldRadius').value,
          settings = liquid ? {} : tipSettings(),
          edge = tipOf({ radius: 1, ...settings }).at
        mask.show(
          p,
          size,
          ball(),
          liquid === 'Lava' || brush === 'Dig' ? 0xff7640 : liquid ? 0x45baff : 0x76ffe1,
          settings,
        )
        ring.scale.set(size, 1, size)
        const vertices = ring.geometry.attributes.position
        for (let i = 0; i < vertices.count; i++) {
          const a = ((i % 145) / 144) * Math.PI * 2,
            far = (i < 145 ? 0.96 : 1) / edge(Math.cos(a), Math.sin(a))
          vertices.setX(i, Math.cos(a) * far)
          vertices.setZ(i, Math.sin(a) * far)
          const x = p.x + vertices.getX(i) * size,
            z = p.z + vertices.getZ(i) * size,
            depth = own?.floating ? own.depthAt(...own.local(x, z)) : 0,
            y = depth > 0 ? own.top(depth, ...own.local(x, z)) : surface.height(x, z)
          vertices.setY(i, Number.isFinite(y) ? y - p.y + 0.08 : 0)
        }
        vertices.needsUpdate = true
        ring.frustumCulled = false
        ring.material.color.set(liquid === 'Lava' ? 0xff7536 : liquid ? 0x66dcff : 0x76ffe1)
        $('landReadout').textContent =
          'X ' + p.x.toFixed(1) + '   Y ' + p.y.toFixed(1) + '   Z ' + p.z.toFixed(1)
      }
      if (painting) {
        held = e
        paint(p, shape)
      }
    } else if (!asset || (asset === 'Collectible' && !relocate && !session.mode))
      preview(picked(pick()))
    else if (spreading()) {
      const p = volume.hit(ray)
      if (p) mask.show(p, spread().radius, false, 0x76ffe1)
      else mask.hide()
    }
  }
  viewport.addEventListener('pointermove', (e) => {
    if (!e.buttons || painting) pointer = e
  })
  viewport.addEventListener('pointerleave', () => {
    pointer = null
    clearHover()
  })
  viewport.addEventListener('pointerdown', (e) => {
    ui.activeElement?.blur()
    pointer = null
    clearHover()
    down =
      !e.altKey && e.button === 0 && !dragging && (!gizmo.object || !gizmo.axis)
        ? [e.clientX, e.clientY]
        : null
    if (areas.armed && down) {
      cast(e.clientX, e.clientY)
      painting = areas.down(basins.hit(ray, volume.hit(ray)))
      if (painting) viewport.setPointerCapture(e.pointerId)
      return
    }
    if (brush && down) {
      cast(e.clientX, e.clientY)
      painting = true
      flat = null
      lastStamp = null
      viewport.setPointerCapture(e.pointerId)
      if (brush === 'Paths') {
        paths.down(volume.hit(ray))
        return
      }
      cursor(e)
    }
  })
  function endStroke() {
    if (areas.armed && painting) areas.up()
    held = null
    pointer = null
    if (painting && brush === 'Paths') paths.up()
    if (painting && lastStamp) {
      renderer.shadowMap.needsUpdate = true
      // Skip regenerating the entire ocean for edits safely above water.
      if (!ball() && draft.volumes.length) volume.rebuild()
      soil++
      refitLand()
      fields()
      bare = true
      basins.rebuild(shorelineDirty)
      shorelineDirty = false
      minimap.refresh()
    }
    painting = false
    lastStamp = null
  }
  viewport.addEventListener('pointercancel', endStroke)
  window.addEventListener('blur', endStroke)
  viewport.addEventListener('pointerup', (e) => {
    if (painting && areas.armed) {
      cast(e.clientX, e.clientY)
      painting = false
      down = null
      areas.up(basins.hit(ray, volume.hit(ray)))
      return
    }
    if (painting) {
      if (brush === 'Paths' || (held && (e.clientX !== held.clientX || e.clientY !== held.clientY)))
        cursor(e)
      endStroke()
      down = null
      return
    }
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    down = null
    cast(e.clientX, e.clientY)
    if (routes.adding) {
      routes.add(pick(), hit())
    } else if (liquid) {
      basins.fill(liquid, basins.hit(ray, volume.hit(ray)))
    } else if (asset === 'Collectible' && !relocate && !session.mode && !session.studioBlank) {
      const r = native.entries.get(pick())
      if (!r?.ring) return notify('Choose an existing collectible, or use Scene to find one')
      relocate = draft.edits[r.id] ?? native.describe(r)
      $('hint').textContent = 'Click a new surface to move this collectible'
    } else if (asset) {
      const p = hit()
      if (p) place(p, e.shiftKey)
      else notify('Aim at terrain or a structure')
    } else {
      select(picked(pick()))
    }
  })
  // Play a world file exactly as the game would, then come back to the draft.
  function playFile(point, heading) {
    let index
    try {
      nameParts()
      index = files.preview(draft)
    } catch (e) {
      return notify('Cannot play yet · ' + e.message)
    }
    if ($('player').selectedIndex === 0) forget(draft.world.id)
    basins.clear()
    volume.clear()
    layer.visible = false
    region.editing = false
    region.studioBlank = session.studioBlank = false
    region.selectedWorld = index
    game.blocks.visible = stands.grove.visible = true
    build(0)
    stands.focus.value = runner.position
    test.start([], point, heading, true)
  }
  function play(start = false, at = null) {
    isolate(false)
    clearHover()
    game.collision.indexIsles()
    const o = current()
    if (
      !session.mode &&
      Object.values(draft.edits).some((x) => x.kind === 'Collectible' && x.removed)
    ) {
      notify('World incomplete · Place the missing collectibles before playtesting')
      return
    }
    cast(innerWidth / 2, innerHeight / 2)
    const p =
      at ??
      (start ? beginning() : o?.solid ? { x: o.x, y: o.y + o.h, z: o.z } : hit() || race.start)
    keys.clear()
    $('faces').hidden = true
    chrome.close()
    ui.activeElement?.blur()
    paths.stop()
    const facing = start
      ? (p.heading ?? T.MathUtils.degToRad(p.yaw || 0))
      : camera.rotation.clone().reorder('YXZ').y
    if (draft.world) return playFile(p, facing)
    volume.play(true)
    basins.play(true)
    minimap.paint()
    navigation.resolveArea = session.mode ? undefined : areas.resolve
    navigation.markers =
      session.studioBlank && !session.mode
        ? draft.objects
            .filter((item) => item.kind === 'Collectible')
            .map((item) => ({
              position: new T.Vector3(item.x, item.y, item.z),
              area: areas.placeFor(item),
              get visible() {
                return !!models.get(item.id)?.visible
              },
            }))
        : undefined
    for (const place of areas.places) place.found = 0
    for (const ring of game.rings) if (!ring.visible && ring.area) ring.area.found++
    stands.focus.value = runner.position
    test.start(draft.objects, p, facing)
  }
  $('play').onclick = () => play()
  $('spawn').onclick = () => play(true)
  window.addEventListener(
    'keydown',
    (e) => {
      if (test.active) {
        // Escape closes the developer tools or a game menu first.
        if (document.querySelector('dialog[open]')) return
        if (e.code === 'Escape' || e.code === 'F7') {
          e.preventDefault()
          e.stopImmediatePropagation()
          test.exit()
        }
        return
      }
      e.stopImmediatePropagation()
      if (loading) return
      if (ui.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault()
        $('browse').click()
        return
      }
      if (e.ctrlKey || e.metaKey) {
        const action = { KeyZ: e.shiftKey ? 'redo' : 'undo', KeyS: 'save', KeyD: 'clone' }[e.code]
        if (action) {
          e.preventDefault()
          $(action).click()
        }
        return
      }
      if (
        ui.activeElement?.matches(
          'input:not([type=range]):not([type=checkbox]),select,textarea,audio',
        )
      )
        return
      if (e.code.startsWith('Arrow') || e.code.startsWith('Page')) e.preventDefault()
      keys.add(e.code)
      if (e.repeat) return
      if (e.code === 'Escape') {
        measuring = null
        chrome.close()
        const active = brush || liquid,
          back = !active && !asset && !sourceObject && current()?.group
        select(back || null)
        if (back) return
        if (active && chrome.tool !== 'library') chrome.open('library')
      }
      if (e.code === 'Tab') {
        e.preventDefault()
        $('hidePanels').click()
      }
      if (spreading() && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        $('radius').value = spread().radius * (e.code === 'BracketLeft' ? 0.87 : 1.15)
        scatterText()
      }
      if (brush && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        const down = e.code === 'BracketLeft'
        if (e.shiftKey) $('brushTurn').value = (+$('brushTurn').value + (down ? 345 : 15)) % 360
        else $('worldRadius').value *= down ? 0.87 : 1.15
        $(e.shiftKey ? 'brushTurn' : 'worldRadius').oninput()
      }
      const id = { KeyG: 'translate', KeyR: 'rotate', KeyT: 'scale', KeyX: 'extrude' }[e.code]
      if (current() && id) tool(id)
      if (e.code === 'KeyF') $('focus').click()
      const view = {
        Digit1: 'flat',
        Digit2: 'free',
        Digit3: 'orbit',
        Digit8: 'top',
        Digit9: 'front',
        Digit0: 'side',
        Home: 'home',
      }[e.code]
      if (view) $(view).click()
      if (e.code === 'Delete' || e.code === 'Backspace') $('delete').click()
      if (e.code === 'F5') {
        e.preventDefault()
        play()
      }
    },
    true,
  )
  window.addEventListener(
    'keyup',
    (e) => {
      keys.delete(e.code)
      if (!test.active) e.stopImmediatePropagation()
    },
    true,
  )
  window.addEventListener('blur', () => keys.clear())
  for (const b of $('fly').children) {
    const key = 'Key' + b.dataset.key
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      keys.add(key)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => keys.delete(key)
  }
  const count = (a, b, c, d) =>
    Number(keys.has('Key' + a) || keys.has(c)) - Number(keys.has('Key' + b) || keys.has(d))
  let wasPlaying = false
  let last = 0,
    frames = 0
  let resolution = renderer.getPixelRatio()
  function adjustResolution(now) {
    const full = Math.min(devicePixelRatio, 1.6)
    const wanted = test.active
      ? full
      : {
          Full: full,
          Balanced: Math.min(1, full),
          Fast: Math.min(0.65, full),
          Auto: now - lastMotion < 300 ? Math.min(0.8, full) : full,
        }[$('quality').value]
    if (wanted !== resolution || renderer.getPixelRatio() !== wanted) {
      invalidate()
      renderer.setPixelRatio(wanted)
      resolution = wanted
    }
  }
  let isolated = false
  function isolate(value) {
    if (isolated === value) return
    isolated = value
    game.blocks.parent.visible = !value
    for (const [id, m] of models)
      if (m.parent === layer) m.visible = !value || !!volume.terrain.find(id)
    props.root.visible = !value
    stands.grove.visible = !value
    renderer.shadowMap.needsUpdate = true
  }
  // Grass is planted again once an edit is finished.
  let bare = true
  // One picture, drawn the way the game draws it.
  function draw() {
    const far = orbit.getDistance(),
      down = camera.getWorldDirection(new T.Vector3()).y < -0.6
    lighting.sky.position.copy(camera.position)
    // From far away the haze would hide the whole scene.
    scene.fog.density = hazeAt(region, session.mode, camera.position.y) * Math.min(1, 90 / far)
    waterMaterial.uniforms.mist.value = scene.fog.density
    followSun(lighting.sun, shadowCenter, orbit.target, renderer)
    game.geometry.trimAreas(blocks, camera, renderer.domElement.height, scene.fog.density)
    skyLayers.gather(camera)
    stands.focus.value = camera.position
    stands.sort(camera, renderer.shadowMap.needsUpdate)
    if (bare && !painting && !dragging) {
      grass.plant(draft.objects.filter((o) => o.kind === 'Platform' && o.solid !== false))
      bare = false
    }
    if (grass.follow(orbit.target, camera)) invalidate()
    // Clouds would hide the ground when working from above.
    const clouds = down ? skyLayers.drifting.filter((c) => c.visible) : []
    for (const c of clouds) c.visible = false
    renderer.render(scene, camera)
    for (const c of clouds) c.visible = true
  }
  function frame(now, dt) {
    if (loading || ui.querySelector('dialog[open]')) return true
    adjustResolution(now)
    if (test.step(dt, draft.objects, session.mode ? draft.oob : [])) {
      wasPlaying = true
      return false
    }
    isolate(chrome.tool === 'terrainTab' && $('isolate').checked)
    if (wasPlaying) {
      layer.visible = true
      dev?.stop()
      invalidate()
      volume.play(false)
      basins.play(false)
      navigation.resolveArea = navigation.markers = undefined
      actor.avatar.shadow.visible = false
      if (test.away) {
        wasPlaying = false
        load(level, true, { draft, music, dirty, history: true })
        return true
      }
      areas.sync()
      light()
      for (const r of game.rings) r.visible = true
      native.sync(draft.edits)
      kit.sync(draft.style, native.entries, areas.placeFor)
      minimap.refresh()
      wasPlaying = false
    }
    // Only render when something has changed. Keep input and the audio clock
    // responsive without continuously drawing a static million-triangle world.
    stepGlide(dt)
    if (!invalid && !keys.size && !pointer && !painting && !dragging) {
      if (now - last > 1500) {
        last = now
        frames = 0
        $('stats').textContent = draft.objects.length + ' objects · Idle'
      }
      return true
    }
    invalid = false
    if (keys.size) {
      gliding = null
      const dir = camera.getWorldDirection(new T.Vector3())
      if (cameraMode !== 'free') dir.y = 0
      dir.normalize()
      const right = new T.Vector3().crossVectors(dir, camera.up).normalize()
      const delta = dir
        .multiplyScalar(count('W', 'S', 'ArrowUp', 'ArrowDown'))
        .addScaledVector(right, count('D', 'A', 'ArrowRight', 'ArrowLeft'))
      delta.y += count('E', 'Q', 'PageUp', 'PageDown')
      delta
        .normalize()
        .multiplyScalar(
          dt * number('speed', 3, 150) * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3 : 1),
        )
      orbit.target.add(delta)
      camera.position.add(delta)
    }
    orbit.update()
    if (held && painting && !pointer && performance.now() >= nextStamp) pointer = held
    if (pointer && !dragging && !loading) {
      cursor(pointer)
      pointer = null
    }
    if (!brush && !liquid) ring.visible = false
    camera.updateMatrixWorld()
    drawFaces(mode === 'extrude')
    draw()
    if (!$('nav').hidden) minimap.draw()
    frames++
    if (now - last > 600) {
      const info = renderer.info.render
      $('stats').textContent =
        draft.objects.length +
        ' objects · ' +
        Math.round((frames * 1000) / (now - last)) +
        ' fps · ' +
        info.calls +
        ' draws · ' +
        Math.round(info.triangles / 1000) +
        'k tris'
      frames = 0
      last = now
    }
    return true
  }
  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  })
  $('devOpen').onclick = () => dev?.open()
  const kept = await storage?.('recover').catch(() => null)
  await load(0)
  ready = true
  // The developer tools note Highland's rings as they load, so open it first.
  const dev = await game.devTools({
    playing: () => test.active,
    leave() {
      if (!test.active || test.left) return
      test.leave()
      navigation.resolveArea = navigation.markers = undefined
      basins.clear()
      volume.clear()
    },
    // Changes to the test save need a fresh page. Keep the draft and the playtest.
    async reload() {
      const { pos, player } = actor
      const at = { x: pos.x, y: pos.y, z: pos.z, heading: player.yaw }
      await storage?.('recover', { level, draft, music, dirty, at: test.active ? at : null })
      dirty = false
      location.reload()
    },
  })
  if (kept) {
    await storage.remove('recover')
    await sceneTitle.ready()
    if (fileId(kept.level) || sceneTitle.info(kept.level) || kept.level !== 0 || kept.dirty)
      await load(kept.level, true, kept)
    if (kept.at) {
      play(true, kept.at)
      dev.arrive()
    }
    sceneTitle.opened(kept.level)
  } else await sceneTitle.menu()
  return { frame }
}
