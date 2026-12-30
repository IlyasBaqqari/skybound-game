import { play } from '../effects/sound.js'
import * as T from 'three'
import { mechanics } from './mechanics.js'

export function bindInput({
  loading,
  $,
  charging,
  flightGearControls,
  session,
  race,
  transition,
  portal,
  menu,
  resetInput,
  tour,
  closet,
  openOutfits,
  swapGear,
  resume,
  forwardPress,
  keys,
  openChart,
  recovery,
  controls,
  renderer,
  player,
  powerState,
  cancelHold,
}) {
  const { pressFlow, pressJump, pressPower, releasePower } = charging
  const { useEquipment } = flightGearControls
  const { requestRespawn } = recovery

  $('flowCharge').onpointerdown = pressFlow
  $('useGear').onpointerdown = useEquipment
  window.onblur = () => {
    const playing = !session.paused && race.started && !loading.holding()
    if (playing && !transition.wipe && !portal.busy) menu()
    resetInput()
  }
  window.onkeydown = (e) => {
    if (tour.active || $('lesson').open || $('milestones').open) return
    if (portal.busy) return
    if ($('puzzle').open) {
      if (e.code === 'KeyJ' && !e.repeat) $('puzzle').close()
      return
    }
    if ($('resetPrompt').open || $('guideCard').open) return
    if (closet.active) {
      if (e.code === 'KeyO' && !e.repeat) $('wardrobe').close()
      if (e.code === 'KeyG' && !e.repeat) closet.toggleKit()
      return
    }
    if ((e.code === 'KeyO' || e.code === 'KeyG') && !e.repeat) {
      openOutfits(e)
      return
    }
    if (transition.wipe && !session.paused) return
    if (e.code === 'Escape' && !e.repeat) {
      if (session.paused && $('overlay').matches('.sheet')) {
        play('back')
        menu()
      } else if (session.paused && !race.won) {
        play('resume')
        resume()
      } else menu()
      return
    }
    if (session.paused) return
    if (e.code === 'Space') e.preventDefault()
    if (e.repeat) return
    forwardPress(e.code, e.timeStamp)
    keys.add(e.code)
    if (e.code === 'KeyE') pressFlow()
    if (e.code === 'KeyQ') useEquipment()
    if (e.code === 'KeyM') $('map').click()
    if (e.code === 'Space') pressJump()
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') pressPower(e.code)
    if (e.code === 'KeyJ') openChart()
    if (e.code === 'KeyR') requestRespawn()
    // Browsers use these with other keys held, such as to change tab.
    const number = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]
    if (number && !e.ctrlKey && !e.metaKey && !e.altKey) swapGear(number)
  }
  window.onkeyup = (e) => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') releasePower(e.code)
    if (e.code === controls.sprintKey) controls.sprintKey = ''
    keys.delete(e.code)
  }
  const canvas = renderer.domElement
  canvas.onpointerdown = (e) => {
    if (transition.wipe || portal.busy) return
    controls.drag = e.pointerId
    canvas.setPointerCapture(controls.drag)
  }
  canvas.onpointermove = (e) => {
    if (e.pointerId !== controls.drag) return
    player.yaw -= e.movementX * mechanics.camera.turnSpeed
    const tilt = e.movementY * mechanics.camera.tiltSpeed
    player.pitch = T.MathUtils.clamp(player.pitch + tilt, -1.18, 1.15)
  }
  canvas.onlostpointercapture = () => (controls.drag = null)
  const stick = $('stick')
  stick.onpointerdown = (e) => {
    controls.stickId = e.pointerId
    stick.setPointerCapture(controls.stickId)
    stick.onpointermove(e)
  }
  stick.onpointermove = (e) => {
    if (controls.stickId !== e.pointerId) return
    const r = stick.getBoundingClientRect(),
      x = e.clientX - r.left - 55,
      z = e.clientY - r.top - 55,
      d = Math.max(38, Math.hypot(x, z))
    controls.stickX = x / d
    controls.stickZ = z / d
    stick.firstChild.style.transform =
      'translate(' + controls.stickX * 35 + 'px,' + controls.stickZ * 35 + 'px)'
  }
  stick.onlostpointercapture = () => {
    controls.stickX = controls.stickZ = 0
    controls.stickId = null
    stick.firstChild.style.transform = ''
  }
  $('jump').onpointerdown = pressJump
  $('activate').onpointerdown = (e) => {
    $('activate').setPointerCapture(e.pointerId)
    pressPower(e.pointerId)
  }
  $('activate').onpointerup = (e) => releasePower(e.pointerId)
  $('activate').onpointercancel = $('activate').onlostpointercapture = (e) => {
    if (powerState.powerHold === e.pointerId && !powerState.deferredRelease) cancelHold()
  }
  $('map').onclick = () => {
    const expanded = $('map').classList.toggle('large')
    $('map').setAttribute('aria-expanded', String(expanded))
  }
}
