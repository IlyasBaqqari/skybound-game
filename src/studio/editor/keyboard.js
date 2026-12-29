// Keyboard shortcuts, and the movement pad that stands in for some of them.
export function createKeyboard(studio) {
  const { $, chrome, current, keys, play, scatterText, select, spread, spreading, test, tool, ui } =
    studio
  window.addEventListener(
    'keydown',
    (e) => {
      if (test.active) {
        // Escape closes the developer tools or a game menu first.
        if (document.querySelector('dialog[open]')) return
        if (e.code === 'Escape' || e.code === 'F7') {
          e.preventDefault()
          e.stopImmediatePropagation()
          test.exit()
        }
        return
      }
      e.stopImmediatePropagation()
      if (studio.loading) return
      if (ui.querySelector('dialog[open]')) return
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault()
        $('browse').click()
        return
      }
      if (e.ctrlKey || e.metaKey) {
        const action = { KeyZ: e.shiftKey ? 'redo' : 'undo', KeyS: 'save', KeyD: 'clone' }[e.code]
        if (action) {
          e.preventDefault()
          $(action).click()
        }
        return
      }
      if (e.code === 'Escape' && ui.activeElement?.id === 'rowName') return studio.stopNaming()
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
        studio.measuring = null
        chrome.close()
        if (studio.shapingBottom()) return studio.shapeBottom(false)
        const active = studio.brush || studio.liquid,
          back = !active && !studio.asset && !studio.sourceObject && current()?.group
        select(back || null)
        if (back) return
        if (active && chrome.tool !== 'library') chrome.open('library')
      }
      if (e.code === 'Tab') {
        e.preventDefault()
        $('hidePanels').click()
      }
      if (spreading() && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        $('radius').value = spread().radius * (e.code === 'BracketLeft' ? 0.87 : 1.15)
        scatterText()
      }
      if (studio.brush && ['BracketLeft', 'BracketRight'].includes(e.code)) {
        const down = e.code === 'BracketLeft'
        if (e.shiftKey) $('brushTurn').value = (+$('brushTurn').value + (down ? 345 : 15)) % 360
        else $('worldRadius').value *= down ? 0.87 : 1.15
        $(e.shiftKey ? 'brushTurn' : 'worldRadius').oninput()
      }
      const id = { KeyG: 'translate', KeyR: 'rotate', KeyT: 'scale', KeyX: 'extrude' }[e.code]
      if (current() && id) tool(id)
      if (e.code === 'KeyF') $('focus').click()
      const view = {
        Digit1: 'flat',
        Digit2: 'free',
        Digit3: 'orbit',
        Digit8: 'top',
        Digit9: 'front',
        Digit0: 'side',
        Home: 'home',
      }[e.code]
      if (view) $(view).click()
      if (e.code === 'Delete' || e.code === 'Backspace')
        if (studio.pointChosen() >= 0) studio.removePoint()
        else $('delete').click()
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
}
