import * as T from 'three'
import { showDetail } from '../../worlds/shared/tokens.js'
import { edgesOf } from '../../core/angled-shapes.js'
import { dispose } from '../assets.js'
import { download } from '../dom.js'
import { colliders } from '../../worlds/format/colliders.js'
import { groundPads } from '../../worlds/format/gates.js'
import { followSun, setFog, thinnestFog } from '../../core/view.js'

// Draws the scene, and only when something has changed.
export function createView(studio) {
  const {
    $,
    actor,
    blocks,
    boxes,
    camera,
    chrome,
    game,
    gizmo,
    grass,
    helpers,
    kit,
    layer,
    lighting,
    models,
    native,
    navigation,
    number,
    orbit,
    props,
    region,
    renderer,
    scene,
    session,
    shadowCenter,
    skyLayers,
    stands,
    store,
    test,
    ui,
    waterMaterial,
  } = studio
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
  function showCollision() {
    while (boxes.children.length) dispose(boxes.children[0])
    if (!$('collision').checked) return
    for (const p of [
      ...game.platforms,
      ...studio.draft.objects.filter((o) => o.solid).flatMap(colliders),
    ]) {
      if (!p.w || !p.d) continue
      const color = p.placed ? 0x58ffab : 0xff8a45
      if (p.faces) {
        const lines = new T.BufferGeometry().setAttribute(
          'position',
          new T.Float32BufferAttribute(edgesOf(p).flat(2), 3),
        )
        boxes.add(new T.LineSegments(lines, new T.LineBasicMaterial({ color })))
        continue
      }
      const box = new T.Box3(
        new T.Vector3(p.x - p.w / 2, p.bottom ?? p.y - 0.35, p.z - p.d / 2),
        new T.Vector3(p.x + p.w / 2, p.y, p.z + p.d / 2),
      )
      boxes.add(new T.Box3Helper(box, color))
    }
  }
  $('collision').onchange = showCollision
  // Draw the view without any handles or outlines, for as long as `use` needs it.
  function clean(use) {
    helpers.visible = false
    draw()
    use(renderer.domElement)
    helpers.visible = true
    invalidate()
  }
  $('photo').onclick = () => clean((canvas) => download('skybound-view.png', canvas.toDataURL()))
  // The menu shows each scene as you last saw it.
  async function picture() {
    if (studio.loading || test.active) return
    const small = document.createElement('canvas'),
      { width, height } = Object.assign(small, { width: 480, height: 270 })
    clean((canvas) => {
      const by = Math.max(width / canvas.width, height / canvas.height),
        w = canvas.width * by,
        h = canvas.height * by
      small.getContext('2d').drawImage(canvas, (width - w) / 2, (height - h) / 2, w, h)
    })
    await store.set('picture:' + studio.level, small.toDataURL('image/webp', 0.8)).catch(() => {})
  }
  const count = (a, b, c, d) =>
    Number(studio.keys.has('Key' + a) || studio.keys.has(c)) -
    Number(studio.keys.has('Key' + b) || studio.keys.has(d))
  let wasPlaying = false,
    planted = null
  let last = 0
  let frames = 0
  let resolution = renderer.getPixelRatio()
  function adjustResolution(now) {
    const full = Math.min(devicePixelRatio, 1.6)
    const wanted = test.active
      ? full
      : {
          Full: full,
          Balanced: Math.min(1, full),
          Fast: Math.min(0.65, full),
          Auto: now - studio.lastMotion < 300 ? Math.min(0.8, full) : full,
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
      if (m.parent === layer)
        m.visible = !studio.isHidden(id) && (!value || !!studio.volume.terrain.find(id))
    props.root.visible = !value
    stands.grove.visible = !value
    renderer.shadowMap.needsUpdate = true
  }
  // One picture, drawn the way the game draws it.
  function draw() {
    const far = orbit.getDistance(),
      down = camera.getWorldDirection(new T.Vector3()).y < -0.6
    lighting.sky.position.copy(camera.position)
    // The haze goes by how high you are playing, so take the height of what is being looked at.
    // Going by the camera would thin it out whenever you look down on the land.
    // From far away it would hide the whole scene.
    waterMaterial.uniforms.mist.value = setFog(
      scene,
      region,
      session.mode,
      orbit.target.y,
      Math.min(1, 90 / far),
    )
    followSun(lighting.sun, shadowCenter, orbit.target, renderer)
    game.geometry.trimAreas(blocks, camera, renderer.domElement.height, thinnestFog(scene))
    skyLayers.gather(camera)
    stands.focus.value = camera.position
    for (const r of game.rings) showDetail(r, camera.position)
    stands.sort(camera)
    if (studio.bare && !studio.painting && !studio.dragging) {
      grass.plant(
        [
          ...studio.draft.objects.filter((o) => o.kind === 'Platform' && o.solid !== false),
          ...groundPads(studio.draft),
        ],
        // The first time, there is nothing to leave standing.
        planted === studio.draft.id,
      )
      planted = studio.draft.id
      studio.bare = false
    }
    if (grass.follow(orbit.target, camera)) invalidate()
    // Clouds would hide the ground when working from above, or on the land itself.
    const clouds =
      down || chrome.tool === 'terrainTab' ? skyLayers.drifting.filter((c) => c.visible) : []
    for (const c of clouds) c.visible = false
    game.terrain.water.drawFrom(camera.position, () => renderer.render(scene, camera))
    for (const c of clouds) c.visible = true
  }
  const size = () => {
    const { length } = studio.draft.objects
    return length + (length === 1 ? ' object' : ' objects')
  }
  function frame(now, dt) {
    if (studio.loading || ui.querySelector('dialog[open]')) return true
    adjustResolution(now)
    if (test.step(dt, studio.draft.objects, session.mode ? studio.draft.oob : [])) {
      wasPlaying = true
      return false
    }
    isolate(chrome.tool === 'terrainTab' && $('isolate').checked)
    if (wasPlaying) {
      layer.visible = true
      studio.applySight()
      studio.syncLand()
      studio.dev?.stop()
      invalidate()
      studio.volume.play(false)
      studio.basins.play(false)
      navigation.resolveArea = undefined
      actor.avatar.shadow.visible = false
      if (test.away) {
        wasPlaying = false
        studio.load(studio.level, true, {
          draft: studio.draft,
          music: studio.music,
          dirty: studio.dirty,
          history: true,
        })
        return true
      }
      studio.areas.sync()
      studio.light()
      for (const r of game.rings) r.visible = true
      native.sync(studio.draft.edits)
      kit.sync(studio.draft.style, native.entries, studio.areas.placeFor)
      studio.minimap.refresh()
      wasPlaying = false
    }
    // Only render when something has changed. Keep input and the audio clock
    // responsive without continuously drawing a static million-triangle world.
    studio.stepGlide(dt)
    if (!invalid && !studio.keys.size && !studio.pointer && !studio.painting && !studio.dragging) {
      if (now - last > 1500) {
        last = now
        frames = 0
        $('stats').textContent = size() + ' · Idle'
      }
      return true
    }
    invalid = false
    if (studio.keys.size) {
      studio.gliding = null
      const dir = camera.getWorldDirection(new T.Vector3())
      if (studio.cameraMode !== 'free') dir.y = 0
      dir.normalize()
      const right = new T.Vector3().crossVectors(dir, camera.up).normalize()
      const delta = dir
        .multiplyScalar(count('W', 'S', 'ArrowUp', 'ArrowDown'))
        .addScaledVector(right, count('D', 'A', 'ArrowRight', 'ArrowLeft'))
      delta.y += count('E', 'Q', 'PageUp', 'PageDown')
      delta
        .normalize()
        .multiplyScalar(
          dt *
            number('speed', 3, 150) *
            (studio.keys.has('ShiftLeft') || studio.keys.has('ShiftRight') ? 3 : 1),
        )
      orbit.target.add(delta)
      camera.position.add(delta)
    }
    orbit.update()
    // Land that changed is drawn over a few frames when there is a lot of it.
    if (studio.volume.catchUp(6)) invalidate()
    else if (studio.liquidDue) {
      studio.liquidDue = false
      studio.basins.rebuild(true)
      invalidate()
    } else if (studio.finishing && !studio.painting) {
      const finish = studio.finishing
      studio.finishing = null
      finish()
      invalidate()
    }
    if (studio.held && studio.painting && !studio.pointer && performance.now() >= studio.nextStamp)
      studio.pointer = studio.held
    if (studio.pointer && !studio.dragging && !studio.loading) {
      studio.cursor(studio.pointer)
      studio.pointer = null
    }
    if (!studio.brush && !studio.liquid) studio.ring.visible = false
    camera.updateMatrixWorld()
    if (studio.sketchDue) {
      studio.sketchDue = false
      studio.sketchPieces()
      renderer.shadowMap.needsUpdate = true
    }
    studio.drawFaces(studio.mode === 'extrude')
    studio.drawPieceHandles()
    draw()
    if (!$('nav').hidden) studio.minimap.draw()
    frames++
    if (now - last > 600) {
      const { calls, triangles } = renderer.info.render,
        fps = Math.round((frames * 1000) / (now - last))
      $('stats').textContent = size() + ' · ' + fps + ' fps'
      $('stats').title = calls + ' draws, ' + Math.round(triangles / 1000) + ' thousand triangles'
      frames = 0
      last = now
    }
    return true
  }
  window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  })
  Object.assign(studio, { invalidate, showCollision, picture, isolate, frame })
}
