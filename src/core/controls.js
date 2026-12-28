import { autoRunKey, firstPersonKey, showKeysKey, swapSidesKey } from './save.js'

export function createControls({ powerState, player, pos, abilities, $, session }) {
  const keys = new Set()
  const controls = {
    stickX: 0,
    stickZ: 0,
    drag: undefined,
    stickId: undefined,
    touchSprint: false,
    sprintKey: '',
    lastForward: null,
    autoRun: false,
    showKeys: true,
    // On touch, the stick on the right and the buttons on the left.
    swapSides: false,
    firstPerson: false,
  }

  function cancelHold() {
    powerState.powerHold = null
    powerState.airCharge = false
    if (powerState.hover) {
      // Drop from wherever the charge had lifted the player. Hovering again has
      // to wait for a landing, or short holds would climb for free.
      const { from, base, vx, vz, rise } = powerState.hover
      const lifted = pos.y > base + 0.05
      player.ground = lifted ? null : from
      powerState.hoverSpent = !player.ground
      player.vx = vx
      player.vz = vz
      player.vy = rise
      powerState.hover = null
    }
    abilities.charge = null
    abilities.auto = null
    abilities.lent = false
  }

  function resetInput() {
    setTouchSprint(false)
    cancelHold()
    player.pivot = null
    controls.lastForward = null
    controls.sprintKey = ''
    keys.clear()
    controls.stickX = controls.stickZ = player.buffer = 0
    controls.drag = controls.stickId = null
    $('stick').firstChild.style.transform = ''
  }

  function resume() {
    session.paused = false
    $('overlay').hidden = true
    resetInput()
  }
  try {
    controls.autoRun = localStorage.getItem(autoRunKey) === 'on'
    controls.showKeys = localStorage.getItem(showKeysKey) !== 'off'
    controls.swapSides = localStorage.getItem(swapSidesKey) === 'on'
    controls.firstPerson = localStorage.getItem(firstPersonKey) === 'on'
  } catch {}

  function autoAdvancing() {
    return controls.autoRun && !player.flight && !powerState.surfTime
  }

  function showChoices() {
    $('sprintKeyHint').textContent = controls.autoRun ? 'W' : 'W W'
    $('autorun').setAttribute('aria-pressed', String(controls.autoRun))
    $('keys').setAttribute('aria-pressed', String(controls.showKeys))
    $('firstPerson').setAttribute('aria-pressed', String(controls.firstPerson))
    $('swapSides').setAttribute('aria-pressed', String(controls.swapSides))
    document.body.classList.toggle('bare', !controls.showKeys)
    document.body.classList.toggle('swapped', controls.swapSides)
  }
  showChoices()

  function flip(choice, key) {
    controls[choice] = !controls[choice]
    try {
      localStorage.setItem(key, controls[choice] ? 'on' : 'off')
    } catch {}
    showChoices()
  }
  $('autorun').onclick = () => flip('autoRun', autoRunKey)
  $('keys').onclick = () => flip('showKeys', showKeysKey)
  $('firstPerson').onclick = () => flip('firstPerson', firstPersonKey)
  $('swapSides').onclick = () => flip('swapSides', swapSidesKey)

  function setTouchSprint(active) {
    controls.touchSprint = active
    $('sprint').setAttribute('aria-pressed', String(active))
  }

  function toggleSprint() {
    setTouchSprint(!controls.touchSprint)
  }
  $('sprint').onclick = toggleSprint

  function forwardPress(code, time) {
    if (code !== 'KeyW' && code !== 'ArrowUp') return
    if (keys.has(code)) return
    if (controls.autoRun && code === 'KeyW') {
      // Keep W available for manual steering during flight and Super Run.
      if (autoAdvancing()) toggleSprint()
      return
    }
    if (controls.lastForward?.code === code && time - controls.lastForward.time <= 270) {
      controls.sprintKey = code
      controls.lastForward = null
    } else controls.lastForward = { code, time }
  }
  return {
    keys,
    controls,
    cancelHold,
    resetInput,
    resume,
    autoAdvancing,
    setTouchSprint,
    forwardPress,
  }
}
