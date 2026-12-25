import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { catalog, makeAsset, positionAsset, dispose, collider } from './catalog.js'
import { panel } from './panel.js'
import { blank, database, readAudio, sculpt, validate } from './project.js'
import { playtest } from './play.js'
import { trainingRoute, jumpGuide } from './routes.js'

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
  const { $, ui } = panel()
  const style = document.createElement('style')
  style.textContent = 'body.editing > :not(#game,#studio,script,style){display:none!important}'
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
  const test = playtest(game, $, layer, helpers, models, orbit, gizmo, notify)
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
  const current = () => draft.objects.find((o) => o.id === selected)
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
  const audio = $('audio')
  function syncSound() {
    if (audio.getAttribute('src') !== (music?.url ?? null)) {
      audio.pause()
      if (music) audio.src = music.url
      else {
        audio.removeAttribute('src')
        audio.load()
      }
    }
    $('trackName').textContent = music?.name || 'No track'
    $('remove').disabled = !music
    $('volume').value = audio.volume = draft.volume
    $('loop').checked = audio.loop = draft.loop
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
    $('marks').replaceChildren()
    draft.bookmarks.forEach((b, i) =>
      button('marks', 'View ' + (i + 1), () => {
        orbit.target.copy(b.target)
        camera.position.copy(b.eye)
        orbit.update()
      }),
    )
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
    if (guide) dispose(guide)
    guide = null
    $('report').textContent = ''
    selected = id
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
    for (const m of models.values()) dispose(m)
    models.clear()
    for (const o of draft.objects) {
      const m = makeAsset(o)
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
    terrain.water.fillWater(landscapeSource.mesh.geometry)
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
      region.selectedWorld = n < 3 ? n : 0
      build(n < 3 ? 0 : n - 2)
      session.paused = true
      actor.avatar.runner.visible = false
      original = surface.heights.slice()
      draft = next.draft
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
    audio.volume = Number($('volume').value)
  }
  $('volume').onchange = () => {
    change()
    draft.volume = audio.volume
  }
  $('loop').onchange = () => {
    change()
    draft.loop = audio.loop = $('loop').checked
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
    draft.objects = draft.objects.filter((o) => o.id !== selected)
    selected = null
    redraw()
  }
  $('clone').onclick = () => {
    if (!current() || draft.objects.length >= 1500) return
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
    fields()
  })
  $('tiles').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    select(null)
    asset = b.dataset.asset
    b.classList.add('on')
    $('itemTab').click()
    $('hint').textContent = 'Place ' + asset + ' · Shift-click to repeat · Esc to cancel'
  }
  $('brushes').onclick = (e) => {
    if (e.target.tagName !== 'BUTTON') return
    select(null)
    brush = e.target.textContent
    e.target.classList.add('on')
    $('hint').textContent = brush + ' · Click terrain · Esc to cancel'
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
  let down
  viewport.addEventListener('pointerdown', (e) => {
    down = e.button === 0 && !dragging && !gizmo.axis ? [e.clientX, e.clientY] : null
  })
  viewport.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    down = null
    cast(e.clientX, e.clientY)
    if (brush) {
      const p = ray.intersectObject(landscapeSource.mesh)[0]?.point
      if (!p || draft.brushes.length >= 500) return
      change()
      flat ??= p.y
      draft.brushes.push({
        ...vec(p),
        y: flat,
        radius: number('worldRadius', 2, 60),
        strength: number('strength', 0.1, 12),
        mode: brush,
      })
      rebuildTerrain()
      renderer.shadowMap.needsUpdate = true
    } else if (asset) {
      const p = hit()
      if (p) place(p, e.shiftKey)
      else notify('Aim at terrain or a structure')
    } else {
      const m = ray.intersectObject(layer, true)[0]?.object
      select(m?.parent.userData.id ?? null)
    }
  })
  function play(start = false) {
    const o = current()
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
      if (ui.activeElement?.matches('input,select,textarea,audio')) return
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
  const count = (a, b) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b))
  let wasPlaying = false
  let last = 0,
    frames = 0
  function frame(now, dt) {
    if (test.step(dt, draft.objects)) {
      wasPlaying = true
      return false
    }
    if (wasPlaying) {
      light()
      actor.avatar.shadow.visible = false
      wasPlaying = false
    }
    if (keys.size) {
      const dir = camera.getWorldDirection(new T.Vector3())
      const right = new T.Vector3().crossVectors(dir, camera.up).normalize()
      const delta = dir.multiplyScalar(count('W', 'S')).addScaledVector(right, count('D', 'A'))
      delta.y += count('E', 'Q')
      delta.multiplyScalar(dt * (keys.has('ShiftLeft') ? 90 : 22))
      orbit.target.add(delta)
      camera.position.add(delta)
    }
    orbit.update()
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
