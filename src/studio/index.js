import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { catalog, makeAsset, positionAsset, dispose, collider, details } from './catalog.js'
import { panel } from './panel.js'
import { blank, database, readAudio, sculpt, validate } from './project.js'
import { pathEditor } from './routes-editor.js'
import { brushMask, areas } from './areas.js'
import { library } from './library.js'
import { createBasins } from './basins.js'
import { scenes } from './scenes.js'
import { extrusion } from './extrude.js'
import { setupTemplate } from './templates.js'
import { volumes } from './volume.js'
import { playtest } from './play.js'
import { trainingRoute, jumpGuide } from './routes.js'
import { sources } from './sources.js'
import { createKit } from './kit.js'
import { soundtrack } from './music.js'

const clamp = T.MathUtils.clamp,
  round = (n) => Math.round(n * 100) / 100
const vec = (v) => ({ x: v.x, y: v.y, z: v.z })
const uid = () => crypto.randomUUID()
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
    waterMaterial,
  } = game
  const { scene, renderer } = display,
    { region, surface } = terrain
  const kit = createKit(game),
    native = sources(game)
  const { $, ui, updateIcon, setScope, thumbnail } = panel(kit)
  const style = document.createElement('style')
  style.textContent =
    'body.editing > :not(#game,#studio,script,style){display:none!important} body:not(.editing)>header{top:56px!important}'
  document.head.append(style)
  document.body.classList.add('editing')
  const storage = await database().catch(() => null)
  const viewport = $('viewport'),
    camera = display.camera.clone()
  const gizmo = new TransformControls(camera, viewport)
  const orbit = new OrbitControls(camera, viewport)
  orbit.maxDistance = 700
  orbit.minDistance = 0.5
  gizmo.setSize(0.78)
  const layer = new T.Group(),
    helpers = new T.Group(),
    boxes = new T.Group(),
    models = new Map()
  const outline = new T.BoxHelper(new T.Group(), 0x72ffda)
  helpers.add(gizmo.getHelper(), boxes, outline)
  scene.add(layer, helpers)
  const notify = (text) => {
    $('status').textContent = text
  }
  const audio = soundtrack($, notify)
  const test = playtest(game, $, layer, helpers, models, orbit, gizmo, notify, audio)
  const fill = scene.children.find((o) => o.isHemisphereLight)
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
    measuring = null,
    dragging = false
  let sourceObject = null,
    sourceProxy,
    sourcePage = 0,
    relocate = null
  const current = () => sourceObject ?? draft.objects.find((o) => o.id === selected)
  const basins = createBasins(game, $, notify, change, () => draft, focus, rebuildTerrain)
  const mask = brushMask()
  const paths = pathEditor(game, $, () => draft, change, focus, notify, landTool)
  const poi = areas($, () => draft, landTool, change, focus, redraw, mask)
  let variant = null
  function chooseVariant(o, kind) {
    select(null)
    variant = o
    asset = kind
    $('hint').textContent = 'Place ' + o.name + ' · Shift-click to repeat'
  }
  const variants = library($, native, thumbnail, game, storage, chooseVariant, notify)
  $('poolMode').onchange = () => {
    $('poolRadius').disabled = !!$('poolMode').selectedIndex
  }
  const sceneTitle = scenes($, storage, load, () => level)
  const volume = volumes(game, () => draft)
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
  function commitSource() {
    if (!sourceObject) return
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
  }
  function snapshot(soil = false) {
    if (soil)
      return {
        soil: true,
        brushes: draft.brushes.map((b) => (b.id ? { ...b } : b)),
        volumes: draft.volumes.slice(),
      }
    // Replica geometry is immutable; keep a single copy throughout undo history.
    const copy = structuredClone({ ...draft, objects: [] })
    copy.objects = draft.objects.map((o) => ({ ...o }))
    return { draft: copy, music, selected }
  }
  function change(soil = false) {
    past.push(snapshot(soil))
    if (past.length > 50) past.shift()
    future.length = 0
    setDirty(true)
  }
  function restore(from, to) {
    if (!from.length) return
    const entry = from.pop()
    to.push(snapshot(entry.soil))
    if (entry.soil) {
      draft.brushes = entry.brushes
      draft.volumes = entry.volumes
      rebuildTerrain()
      renderer.shadowMap.needsUpdate = true
    } else {
      const activeTool = brush || liquid
      ;({ draft, music, selected } = entry)
      refresh(true)
      if (activeTool && !$('land').hidden) landTool(activeTool)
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
  function light() {
    lighting.sun.intensity = draft.light.sun
    fill.intensity = draft.light.fill
    scene.fog.density =
      (!session.mode
        ? [0.0034, 0.00285, 0.0068][region.worldIndex]
        : session.mode < 4
          ? 0.0062
          : 0.0045) * draft.light.mist
    waterMaterial.uniforms.mist.value = scene.fog.density
  }
  scene.onBeforeRender = () => {
    if (test.active) {
      // The chase camera computes altitude-dependent fog before every draw.
      scene.fog.density *= draft.light.mist
      waterMaterial.uniforms.mist.value = scene.fog.density
    }
  }
  function focus(p, d = 16) {
    orbit.target.copy(p)
    camera.position.copy(p).add(new T.Vector3(0.72, 0.78, 1).multiplyScalar(d))
    orbit.update()
  }
  function home() {
    focus(race.start, 22)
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
        ? 'Level travel · WASD to move · Q / E for height'
        : next === 'free'
          ? 'Fly · W follows your view · Right-drag to look'
          : 'Orbit · Drag around the pivot · Scroll to zoom'
  }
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
      if (cameraMode === 'free' && e.button === 2) {
        e.stopImmediatePropagation()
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
  viewport.addEventListener('lostpointercapture', () => {
    look = null
    orbit.mouseButtons.LEFT = brush || liquid ? null : T.MOUSE.ROTATE
  })
  $('home').onclick = home
  $('focus').onclick = () => {
    const o = current()
    if (o) {
      const centre = pivot()
      const dir = camera.position.clone().sub(orbit.target).normalize()
      orbit.target.copy(centre)
      camera.position.copy(centre).addScaledVector(dir, Math.max(4, o.h, o.w, o.d) * 1.9)
      setCamera('orbit')
    }
  }
  $('top').onclick = () => {
    camera.position
      .copy(orbit.target)
      .add(new T.Vector3(0, Math.max(18, orbit.getDistance()), 0.01))
    orbit.update()
  }
  function button(parent, title, fn, on = false) {
    const b = document.createElement('button')
    b.textContent = title
    b.onclick = fn
    b.classList.toggle('on', on)
    $(parent).append(b)
  }
  function hierarchy() {
    $('objects').replaceChildren()
    for (const o of draft.objects)
      button(
        'objects',
        o.name,
        () => {
          select(o.id)
          $('focus').click()
        },
        selected === o.id,
      )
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
      (r.label + ' ' + r.id + ' ' + (draft.edits[r.id]?.name || '')).toLowerCase().includes(q),
    )
    const start = sourcePage * 24
    $('originals').replaceChildren()
    for (const r of list.slice(start, start + 24)) {
      const o = draft.edits[r.id]
      button(
        'originals',
        (o?.removed ? 'Hidden · ' : '') +
          (o?.name ?? r.label + ' · ' + r.id.split(':').slice(1).join(':')),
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
  function colliders() {
    while (boxes.children.length) dispose(boxes.children[0])
    if (!$('collision').checked) return
    for (const p of [...game.platforms, ...draft.objects.filter((o) => o.solid).map(collider)]) {
      if (!p.w || !p.d) continue
      const box = new T.Box3(
        new T.Vector3(p.x - p.w / 2, p.bottom ?? p.y - 0.35, p.z - p.d / 2),
        new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
      )
      boxes.add(new T.Box3Helper(box, p.studio ? 0x58ffab : 0xff8a45))
    }
  }
  $('collision').onchange = colliders
  function fields() {
    const o = current()
    $('empty').hidden = !!o
    $('work').classList.toggle('selected', !!o)
    $('inspector').hidden = !o
    $('objectName').textContent = o ? o.kind : 'No selection'
    outline.visible = !!o
    if (!o) return
    $('revert').hidden = !o.native
    const source = native.entries.get(o.id)
    $('clone').disabled = !!o.native || (!session.mode && o.kind === 'Collectible')
    $('saveVariant').hidden =
      !!source?.root || (!o.native && !['Platform', 'Replica'].includes(o.kind) && !details[o.kind])
    const config = details[o.kind]
    $('assetDetails').hidden = !config
    if (config)
      for (const input of $('assetDetails').querySelectorAll('input')) {
        const k = input.id
        input.parentElement.hidden = !Object.hasOwn(config, k)
        input[input.type === 'checkbox' ? 'checked' : 'value'] = o[k] ?? config[k] ?? ''
      }
    $('customise').hidden = !(source?.p && !source.mesh && !o.removed)
    $('markField').hidden = !source?.parts
    $('marksOn').checked = !o.hideMarks
    $('platformConfig').hidden = o.kind !== 'Platform'
    if (o.kind === 'Platform') for (const k of Object.keys(platformFields)) $(k).value = o[k]
    $('delete').disabled = !!o.removed
    const fixed = ['Collectible', 'Jump', 'Dash', 'Run', 'Flow bolt'].includes(o.kind) || o.native
    $('colourField').hidden = !!fixed
    $('solidField').hidden = !!fixed
    outline.setFromObject(models.get(o.id))
    $('rename').value = o.name
    for (const key of ['x', 'y', 'z', 'w', 'h', 'd', 'pitch', 'yaw', 'roll', 'parts'])
      $(key).value = round(o[key] ?? 0)
    $('solid').checked = o.solid
    $('color').value = o.color
    $('boxWarning').hidden = !(o.solid && (o.pitch || o.roll || o.yaw % 90))
    $('planks').hidden = !['Deck', 'Bridge', 'Beam'].includes(o.kind) && o.finish !== 'Timber'
    gizmo.setRotationSnap(T.MathUtils.degToRad(Number($('angle').value)) || null)
  }
  $('angle').onchange = fields
  function tool(next = 'select') {
    basins.cancel()
    paths.stop()
    mode = next
    liquid = ''
    $('pond').classList.remove('on')
    $('magma').classList.remove('on')
    clearHover()
    relocate = null
    variant = null
    orbit.mouseButtons.LEFT = T.MOUSE.ROTATE
    asset = brush = ''
    flat = null
    for (const b of ui.querySelectorAll('#tiles button,#brushes button')) b.classList.remove('on')
    for (const k of ['select', 'translate', 'rotate', 'scale', 'extrude'])
      $(k).classList.toggle('on', mode === k)
    gizmo.detach()
    if (mode !== 'select' && mode !== 'extrude' && current()) {
      gizmo.setMode(mode)
      gizmo.attach(models.get(selected))
      fields()
    }
    $('hint').textContent =
      mode === 'extrude'
        ? 'Drag a coloured face handle · Opposite face stays fixed'
        : mode === 'rotate'
          ? 'Drag a ring · X pitch · Y yaw · Z roll'
          : 'Click to select · F to orbit · Alt-drag to look around'
  }
  function select(id) {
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
    }
    const o = current()
    tool(o ? 'translate' : 'select')
    fields()
    hierarchy()
    if (o) {
      $('itemTab').click()
      if (measuring) {
        const analysis = jumpGuide(measuring, o)
        guide = analysis.group
        helpers.add(guide)
        $('report').textContent = analysis.description
        measuring = null
      }
    }
  }
  let guide = null
  $('measure').onclick = () => {
    measuring = { ...current() }
    $('report').textContent = 'Select another object…'
    tool()
  }
  for (const id of ['select', 'translate', 'rotate', 'scale', 'extrude'])
    $(id).onclick = () => tool(id)
  let iconKey = ''
  function redraw() {
    invalidate()
    if (sourceProxy) {
      dispose(sourceProxy)
      models.delete(sourceObject.id)
    }
    sourceProxy = sourceObject = null
    const keep = new Set(draft.objects.map((o) => o.id))
    for (const [id, m] of models)
      if (!keep.has(id)) {
        dispose(m)
        models.delete(id)
      }
    native.sync(draft.edits)
    kit.sync(draft.style, native.entries, draft.pois)
    kit.general($, draft)
    const key = region.worldIndex + ':' + session.mode + JSON.stringify(draft.style)
    if (key !== iconKey) {
      iconKey = key
      updateIcon()
    }
    for (const o of draft.objects) {
      const old = models.get(o.id)
      const signature = JSON.stringify({ ...o, model: undefined })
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
    poi.sync()
    renderer.shadowMap.needsUpdate = true
    select(selected)
    colliders()
  }
  function refresh(soil = false) {
    paths.paint()
    if (soil) rebuildTerrain()
    else basins.rebuild()
    redraw()
    syncSound()
    light()
    for (const k of ['sun', 'fill', 'mist']) $(k).value = draft.light[k]
  }
  function rebuildTerrain() {
    volume.reset()
    sculpt(surface, landscapeSource.mesh, original, draft.brushes)
    rebuildWater()
    volume.rebuild()
  }
  function rebuildWater() {
    basins.clear()
    terrain.water.fillWater(landscapeSource.mesh.geometry)
    basins.rebuild()
  }
  async function load(n, discard = false) {
    if (loading) return
    const template = sceneTitle.info(n),
      base = template?.source ?? n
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
    $('busy').textContent = 'Opening ' + title + '…'
    keys.clear()
    $('work').inert = true
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const data = storage ? await storage('scene:' + n) : null
      const next = data ? validate(data) : { draft: blank(), music: null }
      level = n
      basins.clear()
      volume.clear()
      isolate(false)
      sceneTitle(n)
      region.studioBlank = session.studioBlank = false
      region.selectedWorld = base < 3 ? base : 0
      build(base < 3 ? 0 : base - 2)
      setupTemplate(game, template)
      mask.install(landscapeSource.mesh.material)
      poi.reset()
      native.capture()
      sourcePage = 0
      $('findOriginal').value = ''
      $('category').selectedIndex = 0
      $('search').value = ''
      setScope(!!session.mode, region.isles, variants.filter)
      session.paused = true
      actor.avatar.runner.visible = false
      original = surface.heights.slice()
      surface.waterCeiling = Math.max(terrain.water.waterAt(0, 0), base === 18 ? 100 : 6)
      draft = next.draft
      music = next.music
      selected = measuring = null
      past.length = future.length = 0
      test.clear()
      $('library').click()
      home()
      refresh(!!(draft.brushes.length || draft.volumes.length))
      setDirty(false)
      $('report').textContent = ''
      document.title = 'Skybound Studio · ' + title
      notify(
        storage
          ? 'Local draft · ' + (data ? 'Restored' : 'Ready')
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
  $('save').onclick = async () => {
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
  $('export').onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ level, template: sceneTitle.info(level), draft, music })], {
        type: 'application/json',
      }),
    )
    download('skybound-' + level + '.json', url)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  $('import').onclick = () => $('file').click()
  $('file').onchange = async () => {
    const file = $('file').files[0]
    $('file').value = ''
    if (!file) return
    try {
      if (file.size > 50 * 1024 * 1024) throw Error('Project exceeds 50 MB.')
      const data = JSON.parse(await file.text())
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
      if (k === 'sun') lighting.sun.intensity = value
      if (k === 'fill') fill.intensity = value
      if (k === 'mist') scene.fog.density = 0.0034 * value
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
    if (o.kind === 'Collectible' && draft.pois.length) {
      commitSource()
      redraw()
      return
    }
    commitSource()
    positionAsset(models.get(o.id), o)
    fields()
    colliders()
    renderer.shadowMap.needsUpdate = true
  }
  const platformFields = {
    profile: null,
    finish: null,
    guides: null,
    ink: null,
    arrows: [0, 4],
    heading: [-360, 360],
    offset: [-0.36, 0.36],
    across: [-0.32, 0.32],
  }
  for (const [k, bounds] of Object.entries(platformFields))
    $(k).onchange = () => {
      const o = current()
      if (o?.kind !== 'Platform') return
      change()
      o[k] = bounds ? number(k, ...bounds) : $(k).value
      o.arrows = Math.round(o.arrows)
      redraw()
    }
  $('saveVariant').onclick = () => variants.save(current())
  for (const input of $('assetDetails').querySelectorAll('input'))
    input.onchange = () => {
      const o = current()
      if (!o || !details[o.kind]) return
      change()
      o[input.id] =
        input.type === 'checkbox'
          ? input.checked
          : input.type === 'color'
            ? input.value
            : number(input.id, +input.min, +input.max)
      if (input.type === 'number') o[input.id] = Math.round(o[input.id])
      redraw()
    }
  $('marksOn').onchange = () => {
    change()
    sourceObject.hideMarks = !$('marksOn').checked
    commitSource()
  }
  $('customise').onclick = () => {
    const p = native.entries.get(selected)?.p
    if (!p || draft.objects.length >= 1500) return
    change()
    const o = {
      ...catalog.Platform,
      kind: 'Platform',
      name: sourceObject.name,
      x: p.x,
      z: p.z,
      y: p.y - 0.65,
      w: clamp(p.w, 0.1, 150),
      d: clamp(p.d, 0.1, 150),
      yaw: 0,
      id: uid(),
      parts: 12,
    }
    sourceObject.removed = true
    commitSource()
    draft.objects.push(o)
    selected = o.id
    redraw()
  }
  for (const k of [
    'x',
    'y',
    'z',
    'w',
    'h',
    'd',
    'pitch',
    'yaw',
    'roll',
    'parts',
    'solid',
    'color',
    'rename',
  ])
    $(k).onchange = () => {
      const o = current()
      if (!o) return
      change()
      if (k === 'rename') o.name = $(k).value.trim() || o.kind
      else if (k === 'solid') o.solid = $(k).checked
      else if (k === 'color') o.color = $(k).value
      else if (k === 'parts') o.parts = Math.round(number(k, 1, 48))
      else o[k] = 'whd'.includes(k) ? number(k, 0.1, 150) : number(k, -1500, 1500)
      if (k === 'color' || k === 'parts') redraw()
      else {
        updateModel(o)
        hierarchy()
      }
    }
  $('ground').onclick = () => {
    const o = current(),
      y = surface.height(o.x, o.z)
    if (Number.isFinite(y)) {
      change()
      o.y = y
      updateModel(o)
    }
  }
  $('delete').onclick = () => {
    if (!current()) return
    change()
    if (sourceObject) {
      sourceObject.removed = true
      commitSource()
    } else draft.objects = draft.objects.filter((o) => o.id !== selected)
    selected = null
    redraw()
  }
  $('revert').onclick = () => {
    if (!sourceObject) return
    change()
    delete draft.edits[selected]
    redraw()
  }
  $('clone').onclick = () => {
    if (
      sourceObject ||
      !current() ||
      draft.objects.length >= 1500 ||
      (!session.mode && current().kind === 'Collectible')
    )
      return
    change()
    const o = { ...current(), id: uid() }
    o.x += o.w + 1
    draft.objects.push(o)
    selected = o.id
    redraw()
  }
  const snap = () => Number($('snap').value) || 0
  const drawFaces = extrusion(
    $,
    camera,
    current,
    change,
    (s) => {
      commitSource()
      positionAsset(models.get(s.id), s)
      fields()
      motion()
    },
    snap,
  )
  $('snap').onchange = () => gizmo.setTranslationSnap(snap() || null)
  gizmo.addEventListener('dragging-changed', (e) => {
    dragging = e.value
    orbit.enabled = !dragging
    if (dragging) change()
    else if (current()) updateModel(current())
  })
  gizmo.addEventListener('objectChange', () => {
    const m = gizmo.object,
      o = current()
    if (!m || !o) return
    Object.assign(o, vec(m.position), {
      w: clamp(m.scale.x, 0.1, 150),
      h: clamp(m.scale.y, 0.1, 150),
      d: clamp(m.scale.z, 0.1, 150),
    })
    const rot = m.rotation.clone().reorder('YXZ')
    o.pitch = T.MathUtils.radToDeg(rot.x)
    o.yaw = T.MathUtils.radToDeg(rot.y)
    o.roll = T.MathUtils.radToDeg(rot.z)
    if (o.native) native.apply(o)
    fields()
  })
  $('tiles').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const prior = sourceObject
    select(null)
    asset = b.dataset.asset
    b.classList.add('on')
    $('itemTab').click()
    $('hint').textContent = 'Place ' + asset + ' · Shift-click to repeat · Esc to cancel'
    if (!session.mode && !session.studioBlank && asset === 'Collectible') {
      relocate =
        prior?.kind === 'Collectible'
          ? prior
          : Object.values(draft.edits).find((o) => o.removed && o.kind === 'Collectible')
      $('hint').textContent = relocate
        ? 'Click to place this collectible'
        : 'World full · Pick a collectible to relocate'
    }
  }
  const brushHelp = {
    Dig: 'Hollow out the surface along your view. Aim into a bank to tunnel.',
    Grow: 'Build outwards from any face. Aim underneath a ledge to extend it downwards.',
    Raise: 'Lift the ground to form hills and ridges.',
    Lower: 'Carve a depression, then use Fill to add water or lava.',
    Smooth: 'Soften sharp changes without flattening the landscape.',
    Flatten: 'Paint at the elevation of your first click.',
    Plateau: 'Create a raised shelf above your first click.',
    Restore: 'Blend the ground back towards its original elevation.',
  }
  function landTool(id) {
    select(null)
    orbit.mouseButtons.LEFT = null
    const isFill = ['Water', 'Lava'].includes(id)
    $('pathsTab').classList.toggle('on', id === 'Paths')
    $('pathTools').hidden = id !== 'Paths'
    $('sculptTab').classList.toggle('on', !isFill && id !== 'Paths')
    $('fillTab').classList.toggle('on', isFill)
    $('sculptTools').hidden = isFill || id === 'Paths'
    $('fillTools').hidden = !isFill
    if (id === 'Paths' || id === 'Area') {
      brush = id
      $('hint').textContent = id === 'Area' ? 'Click the centre of the area' : 'Drag to draw a path'
      return
    }
    const ball = ['Dig', 'Grow'].includes(id)
    $('worldRadius').max = ball ? 16 : 60
    $('worldRadius').oninput()
    $('strength').disabled = $('hardness').disabled = ball
    if (isFill) {
      liquid = id
      $(id === 'Water' ? 'pond' : 'magma').classList.add('on')
      $('hint').textContent = 'Click to add ' + id.toLowerCase() + ' · Esc cancels'
    } else {
      brush = id
      $('brushInfo').textContent = brushHelp[id]
      for (const b of $('brushes').children) b.classList.toggle('on', b.textContent === id)
      $('hint').textContent = id + ' · Drag to paint · [ ] radius · Alt-drag to orbit'
    }
  }
  $('sculptTab').onclick = () => landTool('Lower')
  $('fillTab').onclick = $('pond').onclick = () => landTool('Water')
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
  function hit() {
    const ground = volume.hit(ray),
      solid = ray.intersectObjects(session.studioBlank ? [layer] : [blocks, layer], true)[0]
    return !solid || (ground && ray.ray.origin.distanceToSquared(ground) < solid.distance ** 2)
      ? ground
      : solid.point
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
      draft.objects.length + pieces.length > 1500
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
  function place(point, repeat) {
    if (asset === 'Collectible' && !session.mode && !session.studioBlank) {
      if (!relocate) return
      change()
      selected = relocate.id
      draft.edits[selected] = { ...relocate, ...vec(point), y: point.y + 0.58, removed: false }
      redraw()
      return
    }
    const room =
      asset === 'Collectible' && !session.mode
        ? (region.isles ? 500 : 300) - draft.objects.filter((o) => o.kind === 'Collectible').length
        : 1500
    const count = Math.min(room, 1500 - draft.objects.length, Math.floor(number('scatter', 1, 30)))
    if (!count) return notify('Object limit reached')
    const kind = asset,
      def = variant ?? catalog[kind],
      spacing = snap()
    change()
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2,
        r = i ? Math.sqrt(Math.random()) * number('radius', 2, 60) : 0
      let x = point.x + Math.cos(angle) * r,
        z = point.z + Math.sin(angle) * r
      if (spacing) {
        x = Math.round(x / spacing) * spacing
        z = Math.round(z / spacing) * spacing
      }
      if (Math.max(Math.abs(x), Math.abs(z)) > region.limit) continue
      const y = i ? surface.height(x, z) : point.y
      const o = {
        ...def,
        x,
        y,
        z,
        kind,
        name: def.name ?? kind + ' ' + (draft.objects.length + 1),
        id: uid(),
        yaw: i && !def.solid ? Math.round(Math.random() * 24) * 15 : 0,
        parts: def.parts ?? 12,
      }
      draft.objects.push(o)
      selected = o.id
    }
    redraw()
    if (repeat) {
      if (def !== catalog[kind]) chooseVariant(def, kind)
      else ui.querySelector('[data-asset="' + kind + '"]').click()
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
    new T.RingGeometry(0.96, 1, 72).rotateX(-Math.PI / 2),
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
    const placed = ray.intersectObject(layer, true)[0],
      stock = native.pick(ray)
    if (placed && (!stock || placed.distance < stock.distance)) {
      let obj = placed.object
      while (obj.parent && obj.parent !== layer) obj = obj.parent
      return obj.userData.id
    }
    return stock ? native.identify(stock)?.id : null
  }
  function preview(id) {
    if (id === hoverId) return
    clearHover()
    if (!id) {
      $('hint').textContent = 'Select an object · Drag to orbit · F to focus'
      return
    }
    const r = native.entries.get(id)
    const o = r ? (draft.edits[id] ?? native.describe(r)) : draft.objects.find((m) => m.id === id)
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
    if (r?.start !== undefined) {
      const g = new T.BufferGeometry()
      const a = blocks.children[0].geometry.attributes.position
      g.setAttribute('position', new T.BufferAttribute(a.array.slice(r.start * 3, r.end * 3), 3))
      highlight(g, new T.Matrix4())
    } else if (r?.mesh) {
      const matrix = new T.Matrix4()
      r.mesh.getMatrixAt(r.index, matrix)
      highlight(r.mesh.geometry.clone(), matrix)
    } else
      (r?.root ?? models.get(id)).traverse((n) => {
        if (n.isMesh) highlight(n.geometry.clone(), n.matrixWorld)
      })
    helpers.add(hover)
    $('hint').textContent = o.name + ' · Click to select'
    viewport.style.cursor = 'pointer'
  }
  const ball = () => brush === 'Dig' || brush === 'Grow'
  let held,
    nextStamp = 0
  function paint(p) {
    const radius = number('worldRadius', 2, 60)
    const now = performance.now()
    if (
      !p ||
      (ball() ? draft.volumes.length >= 800 : draft.brushes.length >= 4000) ||
      (lastStamp &&
        now < nextStamp &&
        (ball() || Math.hypot(p.x - lastStamp.x, p.z - lastStamp.z) < radius * 0.32))
    )
      return
    if (!lastStamp) change(true)
    nextStamp = now + (ball() ? 230 : 115)
    lastStamp = p
    if (ball()) {
      const op = { ...vec(p), radius, mode: brush }
      draft.volumes.push(op)
      volume.update(op)
      motion()
      return
    }
    flat ??= p.y
    const stamp = {
      ...vec(p),
      y: flat,
      radius,
      strength: number('strength', 0.1, 12),
      mode: brush,
      hardness: number('hardness', 0, 0.95),
    }
    draft.brushes.push(stamp)
    const touched = sculpt(surface, landscapeSource.mesh, original, [stamp], true)
    shorelineDirty ||= touched
    motion()
  }
  function cursor(e) {
    cast(e.clientX, e.clientY)
    if (brush || liquid) {
      const p = volume.hit(ray)
      if (!p) mask.hide()
      if (brush === 'Paths') {
        if (painting) paths.move(p)
        return
      }
      ring.visible = !!p && !ball()
      if (p) {
        ring.position.copy(p)
        const size = liquid
          ? $('poolMode').selectedIndex
            ? 1
            : +$('poolRadius').value
          : brush === 'Area'
            ? number('poiRadius', 2, 150)
            : number('worldRadius', 2, 60)
        mask.show(
          p,
          size,
          ball(),
          brush === 'Area'
            ? $('poiColor').value
            : liquid === 'Lava' || brush === 'Dig'
              ? 0xff7640
              : liquid
                ? 0x45baff
                : 0x76ffe1,
        )
        ring.scale.set(size, 1, size)
        const vertices = ring.geometry.attributes.position
        for (let i = 0; i < vertices.count; i++) {
          const y = surface.height(p.x + vertices.getX(i) * size, p.z + vertices.getZ(i) * size)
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
        paint(p)
      }
    } else if (!asset || (asset === 'Collectible' && !relocate && !session.mode)) preview(pick())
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
    if (brush && down) {
      cast(e.clientX, e.clientY)
      if (brush === 'Area') {
        poi.place(volume.hit(ray))
        down = null
        return
      }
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
    held = null
    pointer = null
    if (painting && brush === 'Paths') paths.up()
    if (painting && lastStamp) {
      renderer.shadowMap.needsUpdate = true
      // Skip regenerating the entire ocean for edits safely above water.
      if (!ball()) {
        if (draft.volumes.length) volume.reset()
        if (shorelineDirty) rebuildWater()
        else basins.rebuild()
        if (draft.volumes.length) volume.rebuild()
      }
      shorelineDirty = false
    }
    painting = false
    lastStamp = null
  }
  viewport.addEventListener('pointercancel', endStroke)
  window.addEventListener('blur', endStroke)
  viewport.addEventListener('pointerup', (e) => {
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
    if (liquid) {
      basins.fill(liquid, volume.hit(ray))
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
      select(pick())
    }
  })
  function play(start = false) {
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
    const p = start ? race.start : o?.solid ? { x: o.x, y: o.y + o.h, z: o.z } : hit() || race.start
    keys.clear()
    $('faces').hidden = true
    ui.activeElement?.blur()
    paths.stop()
    volume.play(true)
    test.start(
      draft.objects,
      p,
      start ? race.start.heading || 0 : camera.rotation.clone().reorder('YXZ').y,
    )
  }
  $('play').onclick = () => play()
  $('spawn').onclick = () => play(true)
  window.addEventListener(
    'keydown',
    (e) => {
      if (test.active) {
        if (e.code === 'Escape' || e.code === 'F7') {
          e.preventDefault()
          e.stopImmediatePropagation()
          test.exit()
        }
        return
      }
      e.stopImmediatePropagation()
      if (loading) return
      if ($('browser').open || $('unsaved').open) return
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
        select(null)
      }
      if (e.code === 'Tab') {
        e.preventDefault()
        $('hidePanels').click()
      }
      if (brush && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        $('worldRadius').value =
          Number($('worldRadius').value) + (e.code === 'BracketLeft' ? -1 : 1)
        $('worldRadius').oninput()
      }
      const id = { KeyG: 'translate', KeyR: 'rotate', KeyT: 'scale', KeyX: 'extrude' }[e.code]
      if (current() && id) tool(id)
      if (e.code === 'KeyF') $('focus').click()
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
    for (const root of [game.blocks.parent, layer]) root.visible = !value
    game.grove.visible = !value && !session.studioBlank
    renderer.shadowMap.needsUpdate = true
  }
  function frame(now, dt) {
    if (loading || $('browser').open || $('unsaved').open) return true
    adjustResolution(now)
    if (test.step(dt, draft.objects)) {
      wasPlaying = true
      return false
    }
    isolate(!$('land').hidden && $('isolate').checked)
    if (wasPlaying) {
      invalidate()
      volume.play(false)
      light()
      actor.avatar.shadow.visible = false
      for (const r of game.rings) r.visible = true
      native.sync(draft.edits)
      kit.sync(draft.style, native.entries, draft.pois)
      wasPlaying = false
    }
    // Only render when something has changed. Keep input and the audio clock
    // responsive without continuously drawing a static million-triangle world.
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
    lighting.sky.position.copy(camera.position)
    renderer.render(scene, camera)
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
  await load(0)
  return { frame }
}
