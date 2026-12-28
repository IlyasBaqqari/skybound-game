import * as T from 'three'
import { makeAsset, positionAsset, dispose } from '../../worlds/format/assets.js'
import { jumpGuide } from '../routes.js'

// What is selected, which tool has hold of it, and drawing the scene again after an edit.
export function createSelection(studio) {
  const {
    $,
    brief,
    chrome,
    current,
    fixedSize,
    gizmo,
    helpers,
    invalidate,
    isArea,
    isGroup,
    isLevel,
    kit,
    layer,
    models,
    native,
    orbit,
    props,
    rebuildTerrain,
    renderer,
    session,
    showCollision,
    syncLand,
    upright,
  } = studio
  let sourceProxy
  // Select something and bring it into view.
  function show(id) {
    select(id)
    $('focus').click()
  }
  function tool(next = 'select') {
    studio.basins.cancel()
    studio.paths.stop()
    studio.routes.stop()
    studio.areas.cancel()
    studio.mode = next
    studio.liquid = ''
    studio.clearHover()
    studio.relocate = null
    studio.variant = null
    orbit.mouseButtons.LEFT = T.MOUSE.ROTATE
    studio.asset = studio.brush = ''
    studio.flat = null
    if (fixedSize(current()) && ['scale', 'extrude'].includes(studio.mode))
      studio.mode = 'translate'
    if (isGroup() && studio.mode === 'extrude') studio.mode = 'scale'
    studio.variants.clear()
    for (const b of $('brushes').children) b.classList.remove('on')
    for (const k of ['select', 'translate', 'rotate', 'scale', 'extrude'])
      $(k).classList.toggle('on', studio.mode === k)
    gizmo.detach()
    if (studio.mode !== 'select' && studio.mode !== 'extrude' && current()) {
      gizmo.setMode(studio.mode)
      gizmo.attach(models.get(studio.selected))
      // Areas stay upright, so they only turn.
      gizmo.showX = gizmo.showZ = !(upright(current()) && studio.mode === 'rotate')
      gizmo.showY = !(isGroup() && studio.mode === 'scale')
      studio.fields()
    }
    $('hint').textContent =
      studio.mode === 'extrude'
        ? 'Drag a coloured face handle · Opposite face stays fixed'
        : studio.mode === 'rotate'
          ? 'Drag a ring · X pitch · Y yaw · Z roll'
          : isGroup()
            ? studio.mode === 'scale'
              ? 'Drag to spread the group out or bring it closer together'
              : 'Whole group · Click one of its pieces to edit just that one'
            : chrome.tool === 'areasTab' && !current()
              ? 'Click a box to edit it, or draw a new one'
              : studio.mode === 'translate'
                ? 'Drag an arrow to move it · Click anything else to select that'
                : studio.mode === 'scale'
                  ? 'Drag a handle to resize it'
                  : 'Click to select · Drag to orbit · Right-drag to look around'
  }
  // A prop edited on its own steps out of its batch and gets a model.
  let lifted = null
  function lift(id) {
    const o = studio.draft.objects.find((item) => item.id === id)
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
    const o = studio.draft.objects.find((item) => item.id === lifted)
    if (o) props.move(o)
    lifted = null
  }
  // Pieces in a group come as one. Once the group is held, a click picks one out.
  function picked(id) {
    const group = studio.draft.objects.find((o) => o.id === id)?.group
    if (!group || studio.selected === group) return id
    return studio.draft.objects.find((o) => o.id === studio.selected)?.group === group ? id : group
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
  let glow = null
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
    studio.groups.carry(studio.bunch, studio.sourceObject, $('groupFollow').checked)
    for (const { o } of studio.bunch.list)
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
    studio.bunch = null
    if (sourceProxy) {
      models.delete(studio.sourceObject.id)
      dispose(sourceProxy)
      sourceProxy = studio.sourceObject = null
    }
    if (guide) dispose(guide)
    guide = null
    $('report').textContent = ''
    studio.selected = id
    if (native.entries.has(id)) {
      studio.sourceObject = {
        ...(studio.draft.edits[id] ?? native.describe(native.entries.get(id))),
      }
      sourceProxy = native.proxy(studio.sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
    } else if (studio.areas.get(id)) {
      studio.sourceObject = {
        ...structuredClone(studio.areas.get(id)),
        kind: 'Area',
        solid: false,
        pitch: 0,
        roll: 0,
      }
      sourceProxy = native.proxy(studio.sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
    } else if ((studio.sourceObject = studio.groups.get(id))) {
      studio.bunch = studio.groups.grab(studio.sourceObject)
      sourceProxy = native.proxy(studio.sourceObject)
      helpers.add(sourceProxy)
      models.set(id, sourceProxy)
      glow = props.glow(
        studio.bunch.list.map(({ o }) => o.id),
        glowMaterial,
      )
      helpers.add(glow)
    } else if (studio.draft.objects.some((o) => o.id === id)) lift(id)
    else studio.selected = null
    studio.areas.show(
      chrome.tool === 'areasTab' || isArea() || (isLevel() && $('boundsShow').checked),
    )
    studio.areas.highlight(studio.selected)
    if (studio.areas.visible) studio.areas.renderList()
    studio.hub.render()
    studio.variants.sync()
    studio.levelHub.render()
    studio.routes.render()
    if (id !== planned) studio.plan.reset()
    planned = id
    const o = current()
    tool(o ? 'translate' : 'select')
    studio.fields()
    studio.hierarchy()
    if (o) {
      if (studio.measuring) {
        const analysis = jumpGuide(studio.measuring, o)
        guide = analysis.group
        helpers.add(guide)
        $('report').textContent = analysis.description
        studio.measuring = null
      }
    }
  }
  let guide = null
  let planned
  $('measure').onclick = () => {
    studio.measuring = { ...current() }
    $('report').textContent = 'Select another object…'
    tool()
  }
  for (const id of ['select', 'translate', 'rotate', 'scale', 'extrude'])
    $(id).onclick = () => tool(id)
  function redraw() {
    invalidate()
    studio.bare = true
    if (sourceProxy) {
      dispose(sourceProxy)
      models.delete(studio.sourceObject.id)
    }
    sourceProxy = studio.sourceObject = null
    lower()
    syncLand()
    props.sync(studio.draft.objects.filter((o) => o.kind === 'Prop'))
    const keep = new Set(studio.draft.objects.map((o) => o.id))
    for (const [id, m] of models)
      if (!keep.has(id)) {
        dispose(m)
        models.delete(id)
      }
    native.sync(studio.draft.edits)
    studio.areas.sync()
    kit.sync(studio.draft.style, native.entries, studio.areas.placeFor)
    kit.general($, studio.draft)
    for (const o of studio.draft.objects) {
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
    const last = studio.mode
    select(studio.selected)
    if (current() && last !== 'select') tool(last)
    showCollision()
  }
  function refresh(soil = false) {
    studio.paths.paint()
    if (soil) rebuildTerrain()
    else studio.basins.rebuild()
    redraw()
    studio.syncSound()
    studio.light()
    studio.skyTool.render()
  }
  Object.assign(studio, { show, tool, picked, dim, moveGroup, select, redraw, refresh })
}
