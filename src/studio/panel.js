import css from './css/studio.css?inline'
import { layout, tools, worldPages } from './layout.js'
import { createScrub } from './scrub.js'

// Studio's page: one tool open at a time, menus, windows and the short messages.
export function panel() {
  const host = document.createElement('div')
  host.id = 'studio'
  host.className = 'starting'
  document.body.append(host)
  const ui = host.attachShadow({ mode: 'open' }),
    $ = (id) => ui.getElementById(id)
  // The loading screen already holds the logo, with Studio's name beside it. The screen
  // between scenes looks the same.
  const logo = document.querySelector('#loading .logo'),
    grid = document.querySelector('#loading .grid'),
    mark = `<svg class="mark" viewBox="0 0 39 35" aria-hidden="true">${logo.querySelector('g').outerHTML}</svg>`
  ui.innerHTML = `<style>${css}</style>` + layout(logo.outerHTML, mark, grid.outerHTML)
  const work = $('work')

  let onTool = () => {},
    fileWorld = false,
    fileLevel = false,
    tool
  // A world file keeps routes, puzzle and places together under World.
  function setKind(isFile, isLevel = false) {
    fileWorld = isFile
    fileLevel = isFile && isLevel
    work.classList.toggle('fileLevel', fileLevel)
    work.classList.toggle('fileWorld', isFile)
    for (const b of $('worldPages').children)
      b.hidden = isFile
        ? fileLevel && ['puzzleTab', 'areasTab'].includes(b.dataset.page)
        : worldPages.find(([key]) => key === b.dataset.page)[2]
    $('worldPages').querySelector('[data-page=routesTab]').textContent = fileLevel
      ? 'Course'
      : 'Routes'
    $('goalField').hidden = $('rulesField').hidden = fileLevel
    $('fallRules').hidden = !fileLevel
    $('seaBox').hidden = $('hub').hidden = !isFile
    $('worldStat').hidden = $('tierFold').hidden = $('originalBox').hidden = isFile
  }
  function open(key) {
    for (const [other, id] of tools) {
      $(id).hidden = key !== other
      $(other).classList.toggle('on', key === other)
    }
    const world =
      worldPages.some(([page, , fileOnly]) => page === key && (fileWorld || !fileOnly)) &&
      !(fileLevel && key === 'areasTab')
    $('worldPages').hidden = !world
    for (const b of $('worldPages').children) b.classList.toggle('on', b.dataset.page === key)
    $('worldTab').classList.toggle('on', world)
    showPanels(true)
    $('left').scrollTop = 0
    tool = key
    onTool(key)
  }
  // On a narrow window a selected piece takes the room, so make way for the tool.
  const narrow = matchMedia('(max-width: 1040px)')
  for (const [key] of tools)
    $(key).onclick = () => {
      if (narrow.matches) $('deselect').click()
      open(key)
    }
  for (const key of ['skyTab', 'routesTab', 'puzzleTab', 'audioTab']) $(key).hidden = true
  for (const b of $('worldPages').children) b.onclick = () => open(b.dataset.page)
  function showPanels(on) {
    work.classList.toggle('minimal', !on)
    $('hidePanels').textContent = on ? 'Hide panels' : 'Show panels'
  }
  $('hidePanels').onclick = () => showPanels(work.classList.contains('minimal'))

  // One menu at a time. Close on an outside click or Escape.
  const menus = [...ui.querySelectorAll('.menu')]
  function close(except) {
    for (const menu of menus) {
      if (menu === except) continue
      menu.lastElementChild.hidden = true
      menu.firstElementChild.ariaExpanded = 'false'
    }
  }
  for (const menu of menus) {
    const [button, body] = menu.children
    button.onclick = () => {
      close(menu)
      body.hidden = !body.hidden
      button.ariaExpanded = String(!body.hidden)
    }
  }
  $('fileMenu').nextElementSibling.addEventListener('click', () => close())
  ui.addEventListener('pointerdown', (e) => close(e.target.closest('.menu')), true)
  // A click beside a window closes it, unless it's waiting for an answer.
  for (const id of ['browser', 'orderDialog', 'presetDialog', 'mapDialog', 'helpDialog'])
    $(id).addEventListener('pointerdown', (e) => {
      if (e.target !== $(id) || $('closeBrowser').hidden) return
      const box = $(id).getBoundingClientRect(),
        inside =
          e.clientX >= box.left &&
          e.clientX <= box.right &&
          e.clientY >= box.top &&
          e.clientY <= box.bottom
      if (!inside) $(id).close()
    })
  $('helpOpen').onclick = () => $('helpDialog').showModal()
  $('helpClose').onclick = () => $('helpDialog').close()

  $('fly').hidden = true
  $('pad').onchange = () => ($('fly').hidden = !$('pad').checked)
  $('showMap').onchange = () => ($('nav').hidden = !$('showMap').checked)
  const scrub = createScrub(ui)
  $('seaLevel').dataset.slow = 1
  for (const id of ['yaw', 'arrowAngle', 'brushTurn']) $(id).dataset.round = 1
  for (const id of ['x', 'y', 'z', 'w', 'h', 'd']) $(id).dataset.step = 0.5
  for (const id of ['pitch', 'yaw', 'roll']) $(id).dataset.step = $(id).step = 5
  // Sliders that only need their value written beside them.
  const metres = (v) => v + ' m',
    percent = (v) => Math.round(v * 100) + '%',
    turn = (v) => v + '°'
  for (const [id, text] of Object.entries({
    worldRadius: metres,
    strength: metres,
    hardness: percent,
    depth: metres,
    poolRadius: metres,
    brushTurn: turn,
    stretch: percent,
    brushTall: percent,
  })) {
    $(id).oninput = () => ($(id + 'Out').textContent = text($(id).value))
    $(id).oninput()
  }

  let fading
  return {
    $,
    ui,
    host,
    scrub,
    open,
    setKind,
    close,
    // A short message near the top that fades by itself.
    notify(text) {
      const { classList } = $('status')
      $('status').textContent = text
      classList.add('show')
      clearTimeout(fading)
      fading = setTimeout(() => classList.remove('show'), 2600 + text.length * 45)
    },
    // Cover the page while a scene is built.
    busy(text) {
      $('busy').hidden = !text
      if (text) $('busyText').textContent = text
      work.inert = !!text
    },
    onTool(fn) {
      onTool = fn
    },
    get tool() {
      return tool
    },
  }
}
