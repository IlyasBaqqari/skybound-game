import * as T from 'three'
import { makeRunner } from '../cosmetics/outfits.js'
import { flightGear } from '../cosmetics/flight-gear.js'
import { createShowcase } from '../cosmetics/showcase.js'
import { createStage } from '../cosmetics/stage.js'

// Use the same rig for the wardrobe, the portraits and the game. Render only
// on selection, resizing or dragging, with no second running animation loop.
export function studio(rows) {
  const canvas = document.getElementById('tryOn')
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  // Reading back a shader's log makes the page wait for it to compile.
  gl.debug.checkShaderErrors = false
  const stage = createStage(gl)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const { body, chest, limbs, wear, paint, articulate } = makeRunner()
  const model = new T.Group()
  model.add(body)
  const gear = flightGear(chest, model, paint, limbs)
  const showcase = createShowcase(gl, stage, paint)
  let view = 'outfit',
    roll = { pattern: null, turn: 0 },
    // What the large preview is showing, to put back after drawing small pictures.
    shown = null,
    waiting = []

  scene.add(model, new T.HemisphereLight(0xfffaff, 0xbacfff, 1.76))
  for (const [x, y, z, c, p] of [
    [3, 5, -4, 0xfff6da, 2.16],
    [-2, 3, 3, 0x91dcff, 3.6],
  ]) {
    const light = new T.DirectionalLight(c, p)
    light.position.set(x, y, z)
    scene.add(light)
  }
  // Yaw, lean, roll, arm swings, arm spread, and stride for each silhouette.
  const portraits = [
    [-0.44, 0, 0, -0.22, 0.25, 0.18, 0.21, 0.18],
    [0.51, -0.16, 0.055, 0.92, -0.83, 0.48, 0.34, 0.71],
    [-0.59, 0.04, -0.075, 0.4, 0.11, 1.04, 0.12, -0.32],
    [0.14, -0.036, 0, 0.15, 0.15, 0.46, 0.46, 0.04],
    [0.57, -0.11, 0.105, -0.55, 0.96, 0.28, 0.73, -0.54],
    [-0.38, 0.09, -0.08, 0.6, -0.25, 0.72, 0.48, 0.3],
    [-0.24, -0.14, -0.09, -0.26, 0.42, 1.19, 1.03, 0.35],
    [0.45, 0.06, 0.14, -0.31, 0.57, 0.21, 1.38, -0.4],
    [-0.27, -0.09, 0, 0.46, 0.46, 0.28, 0.28, -0.34],
    [0.32, 0.03, -0.085, 0.01, 0.4, 1.25, 0.85, 0.5],
    [-0.62, -0.24, 0.065, 0.88, -1.04, 0.23, 0.57, 0.89],
    [0.61, -0.12, -0.08, -0.51, 0.17, 0.89, 0.61, 0.42],
    [-0.3, -0.12, -0.068, -0.5, 0.84, 0.36, 0.98, 0.56],
  ]
  function pose(i) {
    const family =
      i < 3 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 10 ? 3 : i < 13 ? 4 : i < 16 ? 5 : i < 19 ? 6 : i - 12
    const [angle, lean, roll, left, right, l, r, stride] = portraits[family]
    model.rotation.y = angle
    body.rotation.set(lean, 0, roll)
    body.position.set(Math.sin(roll) * 1.23, 0, -Math.sin(lean) * 1.25)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(stride * k, 0, k * 0.12)
      arm.rotation.set(k < 0 ? left : right, 0, k * (k < 0 ? l : r))
    }
    settle(3)
  }
  function neutral() {
    body.rotation.set(0, 0, 0)
    body.position.set(0, 0, 0)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(0.13 * k, 0, 0.073 * k)
      arm.rotation.set(-0.16 * k, 0, 0.18 * k)
    }
    settle()
  }
  // Knees, elbows and loose cloth come to rest in the new pose.
  function settle(speed = 1.2) {
    for (let i = 0; i < 3; i++) articulate(1, { speed, wide: view === 'glider', still: true })
  }
  neutral()
  model.rotation.y = -0.44
  function render(w, h, focus, span, { target, lift } = {}) {
    if (!w || !h) return
    const half = span * 0.5
    Object.assign(camera, {
      left: (-half * w) / h,
      right: (half * w) / h,
      top: half,
      bottom: -half,
    })
    camera.position.set(0, focus + (view === 'glider' ? 5 : 1), -7)
    camera.lookAt(0, focus, 0)
    camera.updateProjectionMatrix()
    if (target) stage.picture(scene, camera, target)
    else stage.fill(scene, camera, w, h, lift)
  }
  // Small pictures are painted a few milliseconds at a time, so a long list never holds up
  // the click that opened it. The large preview shares the canvas, so it's drawn again after.
  function paintSoon(jobs) {
    waiting = jobs
    paintSome()
  }
  function paintSome(later) {
    const until = performance.now() + 5
    if (!waiting.length) return
    do waiting.shift()()
    while (waiting.length && performance.now() < until)
    if (later && shown) show(...shown)
    if (waiting.length) requestAnimationFrame(paintSome)
  }
  // Prepare only the visible collection on entry to the outfit tab.
  // A mid-run unlock never needs to draw the wardrobe's thumbnail list.
  function thumbnail(row, i) {
    const angle = model.rotation.y,
      was = view
    view = 'outfit'
    model.rotation.y = -0.44
    gear.display(null)
    wear(i)
    pose(i)
    const thumb = row.querySelector('canvas')
    render(
      thumb.width,
      thumb.height,
      i === 18 ? 1.53 : 1.32,
      i === 18 ? 2.36 : [4, 8, 9, 16, 17, 19, 22, 24].includes(i) ? 2.15 : 1.84,
      { target: thumb },
    )
    row.dataset.painted = 'true'
    neutral()
    model.rotation.y = angle
    view = was
  }
  function thumbnails() {
    const jobs = []
    rows.forEach((row, i) => {
      if (row.isConnected && !row.dataset.painted) jobs.push(() => thumbnail(row, i))
    })
    paintSoon(jobs)
  }
  function size() {
    const scale = Math.min(2, devicePixelRatio * 1.3),
      lift = +getComputedStyle(canvas).getPropertyValue('--lift')
    return [canvas.clientWidth, canvas.clientHeight, lift].map((side) => Math.round(side * scale))
  }
  function draw() {
    const [w, tall, lift] = size(),
      h = tall - lift,
      at = { lift }
    if (h <= 0) return
    if (view === 'roll') showcase.draw('roll', { ...roll, width: w, height: h, lift })
    else if (view === 'glider') render(w, h, 3.08, Math.max(6.9, (7.4 * h) / w), at)
    else render(w, h, 1.04, Math.max(2.74, (1.95 * h) / w), at)
  }
  new ResizeObserver(draw).observe(canvas)
  function turn(angle) {
    // The roll faces the camera from the other side, so it turns the other way.
    if (view === 'roll') roll.turn -= angle
    else model.rotation.y += angle
    draw()
  }
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    turn(-e.movementX * 0.018)
  }
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      turn(e.key === 'ArrowRight' ? 0.32 : -0.32)
    }
  }
  function show(index, next = 'outfit', pattern = null) {
    shown = [index, next, pattern]
    if (view !== next)
      model.rotation.y = next === 'outfit' ? -0.44 : Math.PI - (next === 'glider' ? 0.17 : 0.4)
    if (view !== next) roll.turn = 0
    view = next
    wear(index)
    if (view === 'roll') {
      roll.pattern = pattern
      draw()
      return
    }
    gear.apply(pattern, index)
    // Hands up on the lines of a glider. The wingsuit hangs down their back as they stand.
    const up = view === 'glider'
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(0.13 * k, 0, 0.073 * k)
      arm.rotation.set(up ? 2.28 : -0.16 * k, 0, k * (up ? 0.56 : 0.07))
    }
    settle()
    gear.display(view, false)
    draw()
  }
  // Snapshot the actual rig. The image continues to work when the wardrobe
  // is closed and its preview canvas has no layout dimensions.
  show.thumbnails = thumbnails
  show.paintSoon = paintSoon
  // Compile every shader and send the current outfit over before the first visit.
  show.warm = async (look, pattern) => {
    const [w, h] = size()
    if (w && h) gl.setSize(w, h, false)
    wear(look)
    await gl.compileAsync(scene, camera)
    await showcase.warm(pattern)
    const scrap = document.createElement('canvas')
    scrap.width = scrap.height = 16
    for (const id of ['roll', 'glider', 'wingsuit']) {
      await new Promise((next) => setTimeout(next, 20))
      show.picture(scrap, id, look, null)
    }
  }
  // Equipment, and wraps on their roll, in the player's own colours.
  show.picture = (target, id, look, pattern) => {
    wear(look)
    showcase.picture(target, id, { look, pattern })
  }
  show.unveil = (target, id, time, { look, pattern }) => {
    wear(look)
    showcase.unveil(target, id, time, { look, pattern })
  }
  // An outfit on the runner, or a wrap on its roll.
  show.portrait = (target, look, pattern) => {
    if (pattern) {
      show.picture(target, 'roll', look, pattern)
      return
    }
    model.rotation.y = -0.46
    show(look)
    pose(look)
    render(target.width, target.height, look === 18 ? 1.27 : 1.12, look === 18 ? 2.87 : 2.66, {
      target,
    })
    neutral()
    model.rotation.y = -0.44
  }
  return show
}
