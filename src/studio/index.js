import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { catalog, makeAsset, positionAsset, dispose, collider } from './catalog.js'
import { panel } from './panel.js'
import { blank, database, readAudio, sculpt, validate } from './project.js'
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
  const { $, ui, updateIcon, setScope } = panel(kit)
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
  function commitSource() {
    if (!sourceObject) return
    draft.edits[sourceObject.id] = sourceObject
    native.apply(sourceObject)
    kit.general($, draft)
  }
  const number = (id, min, max) => clamp(Number($(id).value) || 0, min, max)
  function setDirty(value) {
    dirty = value
    $('dirty').textContent = value ? 'Unsaved' : 'Saved'
    $('undo').disabled = !past.length
    $('redo').disabled = !future.length
  }
  function snapshot() {
    return { draft: structuredClone(draft), music, selected }
  }
  function change() {
    past.push(snapshot())
    if (past.length > 50) past.shift()
    future.length = 0
    setDirty(true)
  }
  function restore(from, to) {
    if (!from.length) return
    to.push(snapshot())
    ;({ draft, music, selected } = from.pop())
    refresh(true)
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
    audio.refresh()
  }
  function light() {
    lighting.sun.intensity = draft.light.sun
    fill.intensity = draft.light.fill
    scene.fog.density =
      (level < 3 ? [0.0034, 0.00285, 0.0068][level] : level < 6 ? 0.0062 : 0.0045) *
      draft.light.mist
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
  $('home').onclick = home
  $('focus').onclick = () => {
    const o = current()
    if (o) focus({ ...o, y: o.y + o.h / 2 }, Math.max(4, o.h, o.w, o.d) * 1.6)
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
    $('inspector').hidden = !o
    $('objectName').textContent = o ? o.kind : 'No selection'
    outline.visible = !!o
    if (!o) return
    $('revert').hidden = !o.native
    $('clone').disabled = !!o.native
    $('delete').disabled = !!o.removed
    const fixed = ['Collectible', 'Jump', 'Dash', 'Run'].includes(o.kind) || o.native
    $('colourField').hidden = !!fixed
    $('solidField').hidden = !!fixed || ['Water', 'Lava'].includes(o.kind)
    outline.setFromObject(models.get(o.id))
    $('rename').value = o.name
    for (const key of ['x', 'y', 'z', 'w', 'h', 'd', 'yaw', 'parts']) $(key).value = round(o[key])
    $('solid').checked = o.solid
    $('color').value = o.color
    $('yaw').step = o.solid ? 90 : 15
    $('planks').hidden = !['Deck', 'Bridge', 'Beam'].includes(o.kind)
    gizmo.showX = gizmo.showZ = gizmo.mode !== 'rotate'
    gizmo.setRotationSnap(T.MathUtils.degToRad(o.solid ? 90 : 15))
  }
  function tool(mode = 'select') {
    clearHover()
    relocate = null
    orbit.mouseButtons.LEFT = T.MOUSE.ROTATE
    asset = brush = ''
    flat = null
    for (const b of ui.querySelectorAll('#tiles button,#brushes button')) b.classList.remove('on')
    for (const k of ['select', 'translate', 'rotate', 'scale'])
      $(k).classList.toggle('on', mode === k)
    gizmo.detach()
    if (mode !== 'select' && current()) {
      gizmo.setMode(mode)
      gizmo.attach(models.get(selected))
      fields()
    }
    $('hint').textContent = 'Choose an asset, then click to place · F to focus'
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
  for (const id of ['select', 'translate', 'rotate', 'scale']) $(id).onclick = () => tool(id)
  function redraw() {
    sourceProxy = sourceObject = null
    for (const m of models.values()) dispose(m)
    models.clear()
    native.sync(draft.edits)
    kit.sync(draft.style, native.entries)
    kit.general($, draft)
    updateIcon()
    for (const o of draft.objects) {
      const m = makeAsset(o, kit)
      m.userData.courseRing = o.kind === 'Collectible' && !!session.mode
      models.set(o.id, m)
      layer.add(m)
    }
    renderer.shadowMap.needsUpdate = true
    select(selected)
    colliders()
  }
  function refresh(soil = false) {
    if (soil) rebuildTerrain()
    redraw()
    syncSound()
    light()
    for (const k of ['sun', 'fill', 'mist']) $(k).value = draft.light[k]
  }
  function rebuildTerrain() {
    sculpt(surface, landscapeSource.mesh, original, draft.brushes)
    rebuildWater()
  }
  function rebuildWater() {
    // Local pools have their own surface mesh. Don't fold them into the ocean flood fill.
    surface.pondAt = undefined
    terrain.water.fillWater(landscapeSource.mesh.geometry)
    surface.pondAt = (x, z) => poolAt('Water', x, z)
  }
  async function load(n) {
    if (loading) return
    if (dirty && !confirm('Discard unsaved edits and switch level?')) {
      $('level').selectedIndex = level
      return
    }
    loading = true
    $('work').inert = true
    try {
      const data = storage ? await storage('scene:' + n) : null
      const next = data ? validate(data) : { draft: blank(), music: null }
      level = n
      surface.pondAt = undefined
      region.selectedWorld = n < 3 ? n : 0
      build(n < 3 ? 0 : n - 2)
      native.capture()
      sourcePage = 0
      $('findOriginal').value = ''
      $('category').selectedIndex = 0
      $('search').value = ''
      setScope(!!session.mode)
      session.paused = true
      actor.avatar.runner.visible = false
      original = surface.heights.slice()
      draft = next.draft
      surface.pondAt = (x, z) => poolAt('Water', x, z)
      music = next.music
      selected = measuring = null
      past.length = future.length = 0
      test.clear()
      home()
      refresh(!!draft.brushes.length)
      setDirty(false)
      $('report').textContent = ''
      document.title = 'Skybound Studio · ' + $('level').selectedOptions[0].textContent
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
      new Blob([JSON.stringify({ level, draft, music })], { type: 'application/json' }),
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
      kit.sync(draft.style, native.entries)
      kit.general($, draft)
      updateIcon()
    }
  $('resetStyle').onclick = () => {
    change()
    draft.style = blank().style
    kit.sync(draft.style, native.entries)
    kit.general($, draft)
    updateIcon()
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
    commitSource()
    positionAsset(models.get(o.id), o)
    fields()
    colliders()
    renderer.shadowMap.needsUpdate = true
  }
  for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 'yaw', 'parts', 'solid', 'color', 'rename'])
    $(k).onchange = () => {
      const o = current()
      if (!o) return
      change()
      if (k === 'rename') o.name = $(k).value.trim() || o.kind
      else if (k === 'solid') o.solid = $(k).checked
      else if (k === 'color') o.color = $(k).value
      else if (k === 'parts') o.parts = Math.round(number(k, 1, 48))
      else o[k] = 'whd'.includes(k) ? number(k, 0.1, 150) : number(k, -1500, 1500)
      if (o.solid) o.yaw = Math.round(o.yaw / 90) * 90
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
    if (sourceObject || !current() || draft.objects.length >= 1500) return
    change()
    const o = { ...current(), id: uid() }
    o.x += o.w + 1
    draft.objects.push(o)
    selected = o.id
    redraw()
  }
  const snap = () => Number($('snap').value) || 0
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
    const step = o.solid ? 90 : 15
    o.yaw = Math.round(T.MathUtils.radToDeg(m.rotation.y) / step) * step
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
    if (!session.mode && asset === 'Collectible') {
      relocate =
        prior?.kind === 'Collectible'
          ? prior
          : Object.values(draft.edits).find((o) => o.removed && o.kind === 'Collectible')
      $('hint').textContent = relocate
        ? 'Click to place this collectible'
        : 'World full · Pick a collectible to relocate'
    }
  }
  $('pond').onclick = () => ui.querySelector('[data-asset="Water"]').click()
  $('magma').onclick = () => ui.querySelector('[data-asset="Lava"]').click()
  function poolAt(kind, x, z) {
    let top
    for (const o of draft.objects) {
      if (o.kind !== kind) continue
      const a = T.MathUtils.degToRad(o.yaw),
        dx = x - o.x,
        dz = z - o.z
      const u = (dx * Math.cos(a) - dz * Math.sin(a)) / o.w,
        v = (dx * Math.sin(a) + dz * Math.cos(a)) / o.d
      if (u * u + v * v <= 0.25) top = Math.max(top ?? -Infinity, o.y + o.h)
    }
    return top
  }
  $('brushes').onclick = (e) => {
    if (e.target.tagName !== 'BUTTON') return
    select(null)
    brush = e.target.textContent
    orbit.mouseButtons.LEFT = null
    e.target.classList.add('on')
    $('hint').textContent = brush + ' · Drag to paint · Esc to cancel'
  }
  const ray = new T.Raycaster()
  function cast(x, y) {
    ray.setFromCamera(new T.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera)
  }
  function hit() {
    return ray.intersectObjects([landscapeSource.mesh, blocks, layer], true)[0]?.point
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
    if (asset === 'Collectible' && !session.mode) {
      if (!relocate) return
      change()
      selected = relocate.id
      draft.edits[selected] = { ...relocate, ...vec(point), y: point.y + 0.58, removed: false }
      redraw()
      return
    }
    const count = Math.min(1500 - draft.objects.length, Math.floor(number('scatter', 1, 30)))
    if (!count) return notify('Object limit reached')
    const kind = asset,
      def = catalog[kind],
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
        name: kind + ' ' + (draft.objects.length + 1),
        id: uid(),
        yaw: i && !def.solid ? Math.round(Math.random() * 24) * 15 : 0,
        parts: 12,
      }
      draft.objects.push(o)
      selected = o.id
    }
    redraw()
    if (repeat) ui.querySelector('[data-asset="' + kind + '"]').click()
  }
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
  function paint(p) {
    const radius = number('worldRadius', 2, 60)
    if (
      !p ||
      draft.brushes.length >= 500 ||
      (lastStamp && Math.hypot(p.x - lastStamp.x, p.z - lastStamp.z) < radius * 0.32)
    )
      return
    if (!lastStamp) change()
    lastStamp = p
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
    sculpt(surface, landscapeSource.mesh, original, [stamp], true)
    renderer.shadowMap.needsUpdate = true
  }
  function cursor(e) {
    cast(e.clientX, e.clientY)
    if (brush) {
      const p = ray.intersectObject(landscapeSource.mesh)[0]?.point
      ring.visible = !!p
      if (p) {
        ring.position.copy(p)
        ring.scale.setScalar(number('worldRadius', 2, 60))
      }
      if (painting) paint(p)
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
    down = e.button === 0 && !dragging && !gizmo.axis ? [e.clientX, e.clientY] : null
    if (brush && down) {
      painting = true
      lastStamp = null
      viewport.setPointerCapture(e.pointerId)
      cursor(e)
    }
  })
  function endStroke() {
    if (painting && lastStamp) rebuildWater()
    painting = false
    lastStamp = null
  }
  viewport.addEventListener('pointercancel', endStroke)
  viewport.addEventListener('pointerup', (e) => {
    if (painting) {
      cursor(e)
      endStroke()
      down = null
      return
    }
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    down = null
    cast(e.clientX, e.clientY)
    if (asset === 'Collectible' && !relocate && !session.mode) {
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
    ui.activeElement?.blur()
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
  function frame(now, dt) {
    if (test.active && !actor.player.crash && !session.paused && !game.transition.wipe) {
      const p = actor.pos,
        lava = poolAt('Lava', p.x, p.z)
      if (lava !== undefined && p.y <= lava && surface.height(p.x, p.z) <= lava)
        game.recovery.wreck(true)
    }
    if (test.step(dt, draft.objects)) {
      wasPlaying = true
      return false
    }
    if (wasPlaying) {
      light()
      actor.avatar.shadow.visible = false
      for (const r of game.rings) r.visible = true
      native.sync(draft.edits)
      kit.sync(draft.style, native.entries)
      wasPlaying = false
    }
    if (keys.size) {
      const dir = camera.getWorldDirection(new T.Vector3())
      dir.y = 0
      dir.normalize()
      const right = new T.Vector3().crossVectors(dir, camera.up).normalize()
      const delta = dir
        .multiplyScalar(count('W', 'S', 'ArrowUp', 'ArrowDown'))
        .addScaledVector(right, count('D', 'A', 'ArrowRight', 'ArrowLeft'))
      delta.y = count('E', 'Q', 'PageUp', 'PageDown')
      delta
        .normalize()
        .multiplyScalar(
          dt * number('speed', 3, 150) * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3 : 1),
        )
      orbit.target.add(delta)
      camera.position.add(delta)
    }
    orbit.update()
    if (pointer && !dragging && !loading) {
      cursor(pointer)
      pointer = null
    }
    if (!brush) ring.visible = false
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
