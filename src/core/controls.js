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
  }

  function cancelHold() {
    powerState.powerHold = null
    if (powerState.hover) {
      // Cancelling a charge must not keep the extra height of a dash.
      player.ground = powerState.hover.from
      pos.y = powerState.hover.base
      player.vx = powerState.hover.vx
      player.vz = powerState.hover.vz
      player.vy = powerState.hover.rise
      powerState.hover = null
    }
    abilities.charge = null
    abilities.auto = null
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
    controls.autoRun = localStorage.getItem('skybound-auto-run') === 'on'
  } catch {}

  function autoAdvancing() {
    return controls.autoRun && !player.flight && !powerState.surfTime
  }

  function showAutoRun() {
    $('sprintKeyHint').textContent = controls.autoRun ? 'W' : 'W W'
    $('autorun').setAttribute('aria-pressed', String(controls.autoRun))
    $('autorun').textContent =
      'Auto-run · ' + (controls.autoRun ? 'On  (hold back to stop)' : 'Off')
  }
  showAutoRun()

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
    showAutoRun,
    setTouchSprint,
    forwardPress,
  }
}
