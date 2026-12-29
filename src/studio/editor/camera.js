import * as T from 'three'

const clamp = T.MathUtils.clamp

// Moves the camera: by hand, by button, and gliding to whatever is asked for.
export function createCamera(studio) {
  const {
    $,
    beginning,
    camera,
    current,
    invalidate,
    models,
    notify,
    number,
    orbit,
    region,
    surface,
    viewport,
  } = studio
  const motion = () => {
    invalidate()
    studio.lastMotion = performance.now()
  }
  orbit.addEventListener('change', motion)
  function focus(p, d = 16) {
    orbit.target.copy(p)
    camera.position.copy(p).add(new T.Vector3(0.72, 0.78, 1).multiplyScalar(d))
    orbit.update()
  }
  function home() {
    focus(beginning(), 22)
  }
  function glide(eye, target) {
    studio.gliding = {
      from: [camera.position.clone(), orbit.target.clone()],
      to: [eye, target],
      t: 0,
    }
    invalidate()
  }
  function stepGlide(dt) {
    if (!studio.gliding) return
    studio.gliding.t = Math.min(1, studio.gliding.t + dt / 0.3)
    const { from, to, t } = studio.gliding,
      s = T.MathUtils.smoothstep(t, 0, 1)
    camera.position.lerpVectors(from[0], to[0], s)
    orbit.target.lerpVectors(from[1], to[1], s)
    if (t === 1) studio.gliding = null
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
    studio.cast(innerWidth / 2, innerHeight / 2)
    return studio.hit() ?? orbit.target.clone()
  }
  function setCamera(next) {
    studio.cameraMode = next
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
  }
  $(studio.cameraMode).classList.add('on')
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
      if (studio.cameraMode !== 'orbit' && e.button === 2) {
        e.stopImmediatePropagation()
        studio.gliding = null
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
      studio.gliding = null
      if (!look) return
      e.preventDefault()
      e.stopImmediatePropagation()
      setSpeed(number('speed', 3, 150) * Math.exp(-e.deltaY / 500))
      $('hint').textContent = 'Camera speed ' + $('speed').value + ' m/s'
    },
    { capture: true, passive: false },
  )
  viewport.addEventListener('pointerdown', () => (studio.gliding = null), true)
  viewport.addEventListener('lostpointercapture', () => {
    look = null
    orbit.mouseButtons.LEFT = studio.brush || studio.liquid ? null : T.MOUSE.ROTATE
  })
  $('home').onclick = () => {
    const p = new T.Vector3().copy(beginning())
    glide(p.clone().add(new T.Vector3(15.8, 17.2, 22)), p)
  }
  $('focus').onclick = () => {
    const o = current()
    if (!o) return notify('Select something to focus on it')
    const centre = pivot()
    const dir = camera.position.clone().sub(orbit.target).normalize(),
      far = Math.max(4, o.h, o.w, o.d) * 1.9,
      eye = centre.clone().addScaledVector(dir, far),
      buried = ({ x, y, z }) => y < studio.surface.baseHeight(x, z) + 1
    // Looking up at something high would end under the ground for something low.
    if (buried(eye) && !buried(camera.position)) {
      dir.setY(Math.max(0.6, -dir.y)).normalize()
      eye.copy(centre).addScaledVector(dir, far)
    }
    glide(eye, centre)
  }
  $('overview').onclick = () => {
    const far = region.limit * (camera.aspect < 1.3 ? 1.9 : 1.45)
    glide(new T.Vector3(0, far * 0.78, far * 0.7), new T.Vector3(0, 10, 0))
  }
  $('top').onclick = () => lookFrom(0, 1, 0.001)
  $('front').onclick = () => lookFrom(0, 0.12, 1)
  $('side').onclick = () => lookFrom(1, 0.12, 0)
  Object.assign(studio, { motion, focus, home, glide, stepGlide, overhead, travel })
}
