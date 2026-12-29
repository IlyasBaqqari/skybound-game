import * as T from 'three'
import { baseFov } from '../core/camera.js'
import { mechanics } from '../core/mechanics.js'

// Other ways to look at the game. These wrap the follow camera's last step, so
// the sky and HUD follow whichever view is on screen. Shadows stay near the runner.
export const VIEWS = [
  ['normal', 'Normal'],
  ['first', 'First Person'],
  ['front', 'Front'],
  ['left', 'Left Side'],
  ['right', 'Right Side'],
  ['above', 'Above'],
]
const TURN = { front: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }
const EYES = 1.72
const START_SPEED = 14

export function createCameraTools(game) {
  const { $, chase, camera, renderer, scene, player, pos, session, controls } = game
  const { tour, portal, transition, firstPerson } = game
  const overlay = $('overlay')
  const free = { on: false, spot: new T.Vector3(), yaw: 0, pitch: 0, speed: START_SPEED, last: 0 }
  const held = new Set()
  const step = new T.Vector3()
  let view = 'normal'

  function fly() {
    const now = performance.now(),
      dt = Math.min(0.1, (now - free.last) / 1000)
    free.last = now
    // Keep the world still, including after the pause menu closes.
    if (overlay.hidden) session.paused = true
    const axis = (plus, minus) => Number(plus.some((k) => held.has(k))) - Number(held.has(minus))
    step.set(
      axis(['KeyD', 'ArrowRight'], 'KeyA') - Number(held.has('ArrowLeft')) + controls.stickX,
      0,
      axis(['KeyS', 'ArrowDown'], 'KeyW') - Number(held.has('ArrowUp')) + controls.stickZ,
    )
    camera.rotation.set(free.pitch, free.yaw, 0, 'YXZ')
    step.applyQuaternion(camera.quaternion)
    step.y += axis(['KeyE', 'Space'], 'KeyQ')
    const fast = held.has('ShiftLeft') || held.has('ShiftRight') ? 4 : 1
    if (step.lengthSq() > 1) step.normalize()
    free.spot.addScaledVector(step, free.speed * fast * dt)
    camera.position.copy(free.spot)
    camera.fov = baseFov(camera.aspect)
    camera.updateProjectionMatrix()
  }

  // These views take the place of the player's own first person view.
  Object.defineProperty(chase, 'held', { get: () => free.on || view !== 'normal' })
  const follow = chase.follow
  chase.follow = function (...args) {
    const aim = follow.apply(this, args)
    if (tour.active || portal.cinematic) return aim
    if (free.on) fly()
    else if (view === 'first') {
      // Smooth over steps like the game does, but never trail a launch or drop.
      const feet = T.MathUtils.clamp(player.camY, pos.y - 0.4, pos.y + 0.4)
      camera.position.set(pos.x, feet + EYES, pos.z)
    } else if (view !== 'normal') {
      const size = mechanics.camera
      const far = player.flight
        ? size.flightDistance
        : camera.aspect < 1
          ? size.portraitDistance
          : size.distance
      if (view === 'above') {
        camera.position.set(aim.x, aim.y + far * 2.5, aim.z)
        camera.rotation.set(-Math.PI / 2, player.yaw, 0, 'YXZ')
      } else {
        const angle = player.yaw + TURN[view]
        camera.position.set(
          aim.x + far * Math.sin(angle),
          aim.y + size.height - 1.4,
          aim.z + far * Math.cos(angle),
        )
        camera.lookAt(aim)
      }
    }
    return aim
  }

  function setFree(on) {
    if (on === free.on) return true
    if (on && (tour.active || portal.busy || transition.wipe || player.crash)) return false
    held.clear()
    free.on = on
    if (on) {
      free.spot.copy(camera.position)
      free.yaw = camera.rotation.y
      free.pitch = camera.rotation.x
      free.last = performance.now()
      session.paused = true
    } else if (overlay.hidden) session.paused = false
    document.body.classList.toggle('devFree', on)
    return true
  }

  // While flying the camera, the runner must not hear any of this.
  const inPlay = () => free.on && overlay.hidden && !document.querySelector('dialog[open]')
  window.addEventListener(
    'pointermove',
    (e) => {
      if (!inPlay() || e.pointerId !== controls.drag) return
      e.stopPropagation()
      const { turnSpeed, tiltSpeed } = mechanics.camera
      free.yaw -= e.movementX * turnSpeed
      free.pitch = T.MathUtils.clamp(free.pitch - e.movementY * tiltSpeed, -1.55, 1.55)
    },
    true,
  )
  window.addEventListener(
    'wheel',
    (e) => {
      if (inPlay()) free.speed = T.MathUtils.clamp(free.speed * Math.exp(-e.deltaY / 400), 2, 120)
    },
    { passive: true },
  )
  window.addEventListener('keyup', (e) => held.delete(e.code), true)
  window.addEventListener('blur', () => held.clear())

  return {
    free,
    // Returns true when the key belongs to the free camera.
    press(e) {
      if (!inPlay() || e.metaKey || e.ctrlKey || e.altKey) return false
      if (e.code === 'Escape') setFree(false)
      else held.add(e.code)
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      return true
    },
    setFree,
    get view() {
      return view
    },
    setView(next) {
      view = next
    },
    nextView() {
      const at = VIEWS.findIndex(([id]) => id === view)
      const [id, label] = VIEWS[(at + 1) % VIEWS.length]
      view = id
      return label
    },
    get clean() {
      return document.body.classList.contains('devClean')
    },
    setClean: (on) => document.body.classList.toggle('devClean', on),
    // The picture has no menus or HUD. Draw and read in one go, before the
    // browser clears the canvas.
    picture() {
      firstPerson.hideHead()
      renderer.render(scene, camera)
      firstPerson.restore()
      return new Promise((done) => renderer.domElement.toBlob(done, 'image/png'))
    },
  }
}
