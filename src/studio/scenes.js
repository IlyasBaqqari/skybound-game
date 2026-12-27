import { sets, courseInfo, names } from '../levels/campaign.js'
import { cards } from '../ui/levels-board.js'
import { legacyCount, order, worlds } from '../worlds/registry.js'
import { iconNode, node } from './dom.js'
import { fileId, fileKey, testWorld } from './files.js'
import highland from './pictures/highland.webp'
import desert from './pictures/desert.webp'
import tropical from './pictures/tropical.webp'

export const environments = { highland: 'Highland', rift: 'Desert', isles: 'Tropical' }
const views = { highland, rift: desert, isles: tropical }
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const two = (n) => String(n).padStart(2, '0')

// A scene is an original world (0 to 2), an original level (3 and up) or a file.
// This says what one is, for the menu, the header and the page title.
export function sceneInfo(id) {
  const own = fileId(id)
  if (own === null && id >= legacyCount) {
    const { title, skill, set, color } = courseInfo(id - legacyCount + 1)
    return {
      title,
      kind: 'level',
      tag: sets[set].title + ' · ' + two(sets[set].ids.indexOf(id - legacyCount + 1) + 1),
      text: skill,
      tone: color,
      view: cards[set].view,
      legacy: true,
    }
  }
  const at = own === null ? id : worlds.findIndex((w) => w.id === own),
    world = worlds[at]
  if (!world) return null
  const place = order.indexOf(at),
    climate = environments[world.climate],
    steps = world.file?.routes?.[0]?.steps.length ?? 0
  return {
    title: world.name,
    kind: world.level ? 'level' : 'world',
    tag:
      id === testWorld
        ? 'Test world'
        : world.level
          ? 'Your level'
          : place < 0
            ? 'Not in the game yet'
            : 'World ' + (place + 1),
    text:
      (world.level ? plural(steps, 'step') : plural(world.total, 'collectible')) + ' · ' + climate,
    view: views[world.climate],
    legacy: at < legacyCount,
  }
}

// Every scene in the order the menu lists them.
const sequence = () => [
  ...worlds.map((w, i) => (i < legacyCount ? i : fileKey(w.id))).filter((id) => id !== testWorld),
  ...names.map((_, i) => i + legacyCount),
]

// The main menu, and the same list as a quick switcher over the editor.
export function createScenes($, { store, files, load, current, unsaved, picture }) {
  const dialog = $('browser'),
    list = $('catalogue'),
    search = $('sceneSearch')
  // Until something is opened there is no editor to go back to.
  let started = false,
    scope = 'All',
    recent = [],
    pins = [],
    changed = new Set(),
    pictures = new Map()
  const keep = (key, value) => store.set(key, value).catch(() => {})

  function choose(id) {
    const same = started && id === current()
    dialog.close()
    if (!same) load(id)
  }
  function pin(id) {
    const on = pins.includes(id),
      button = node('button', {
        className: on ? 'pin on' : 'pin',
        title: on ? 'Unpin' : 'Pin',
        ariaLabel: on ? 'Unpin' : 'Pin',
        onclick() {
          pins = on ? pins.filter((other) => other !== id) : [...pins, id]
          keep('pins', pins)
          render()
        },
      })
    button.append(iconNode('pin'))
    return button
  }
  function badge(id) {
    const open = started && id === current()
    if (open) return node('em', { textContent: unsaved() ? 'Open, not saved' : 'Open' })
    return changed.has(id) && node('em', { textContent: 'Edited' })
  }
  // The original worlds and levels are built in code. Everything newer is a file.
  const legacy = () =>
    node('span', {
      className: 'legacy',
      textContent: 'Legacy',
      title: 'Made in the older format. New worlds and levels are files.',
    })
  function card(id, info, className = '') {
    const view = node('span', { className: 'view' }, info.legacy && legacy(), badge(id)),
      open = node(
        'button',
        { className: 'openScene', onclick: () => choose(id) },
        view,
        node('small', { textContent: info.tag }),
        node('b', { textContent: info.title }),
        node('span', { textContent: info.text }),
      ),
      root = node(
        'div',
        { className: 'sceneCard ' + info.kind + 'Card ' + className },
        open,
        pin(id),
      )
    view.style.backgroundImage = `url("${pictures.get(id) ?? info.view}")`
    root.dataset.scene = id
    return root
  }
  // The original levels come in sets, so each set is one card that lists its own.
  function setCard(i, ids) {
    const { title } = sets[i],
      root = node(
        'section',
        { className: 'levelSet' },
        node('div', { className: 'view' }, legacy()),
        node('h3', { textContent: title }),
        ...ids.map((id) => {
          const info = sceneInfo(id),
            row = node(
              'div',
              { className: 'levelRow' },
              node(
                'button',
                { className: 'openScene', onclick: () => choose(id) },
                node('i', { textContent: sets[i].ids.indexOf(id - legacyCount + 1) + 1 }),
                node(
                  'span',
                  {},
                  node('b', { textContent: info.title }),
                  node('small', { textContent: info.text }),
                ),
                badge(id),
              ),
              pin(id),
            )
          row.dataset.scene = id
          row.style.setProperty('--tone', info.tone)
          return row
        }),
      )
    root.firstChild.style.backgroundImage = `url("${cards[i].view}")`
    return root
  }
  function render() {
    const query = search.value.trim().toLowerCase(),
      top = list.scrollTop
    const wanted = (id) => {
      const info = sceneInfo(id)
      if (!info) return false
      if (scope === 'Pinned' && !pins.includes(id)) return false
      if (scope === 'Edited' && !changed.has(id)) return false
      if (scope === 'Worlds' && info.kind !== 'world') return false
      if (scope === 'Levels' && info.kind !== 'level') return false
      return [info.title, info.tag, info.text, info.legacy ? 'legacy' : '']
        .join(' ')
        .toLowerCase()
        .includes(query)
    }
    const group = (title, ids, className = '') => {
      const found = ids.filter(wanted)
      if (found.length)
        list.append(
          node(
            'section',
            { className: 'sceneRow ' + className },
            node('h2', { textContent: title }),
            ...found.map((id) => card(id, sceneInfo(id))),
          ),
        )
    }
    list.replaceChildren()
    const all = sequence(),
      isFile = (id) => fileId(id) !== null,
      inGame = (id) => order.includes(worlds.findIndex((w) => w.id === fileId(id)))
    // The first screen offers the way back in, with the test world beside it.
    if (scope === 'All' && !query && recent.length)
      group('Continue', [...recent.filter((id) => id !== testWorld).slice(0, 3), testWorld])
    else group('Test world', [testWorld])
    group(
      'Worlds in the game',
      order.map((i) => (i < legacyCount ? i : fileKey(worlds[i].id))),
    )
    const yours = all.filter((id) => isFile(id) && !inGame(id))
    group(
      'Your worlds',
      yours.filter((id) => sceneInfo(id).kind === 'world'),
    )
    group(
      'Your levels',
      yours.filter((id) => sceneInfo(id).kind === 'level'),
    )
    const found = sets
      .map((set, i) => [i, set.ids.map((id) => id + legacyCount - 1).filter(wanted)])
      .filter(([, ids]) => ids.length)
    if (found.length)
      list.append(
        node(
          'section',
          { className: 'levelSets' },
          node('h2', { textContent: 'Levels in the game' }),
          ...found.map(([i, ids]) => setCard(i, ids)),
        ),
      )
    if (!list.childElementCount)
      list.append(
        node('p', {
          className: 'empty',
          textContent: query ? 'Nothing matches that search.' : 'Nothing here yet.',
        }),
      )
    list.scrollTop = top
  }
  // The same list fills the page at the start, or opens over the editor.
  async function menu(full) {
    dialog.classList.toggle('full', full)
    $('fullMenu').hidden = full
    $('closeBrowser').hidden = !started
    if (started) await picture()
    if (dialog.open) dialog.close()
    if (!started) document.title = 'Skybound Studio'
    search.value = ''
    list.scrollTop = 0
    try {
      const keys = await store.keys(),
        idOf = (key) => {
          const text = key.slice(key.indexOf(':') + 1)
          return /^\d+$/.test(text) ? +text : text
        }
      recent = (await store.get('recent')) ?? []
      pins = (await store.get('pins')) ?? []
      changed = new Set(keys.filter((key) => key.startsWith('scene:')).map(idOf))
      pictures = new Map(
        await Promise.all(
          keys
            .filter((key) => key.startsWith('picture:'))
            .map(async (key) => [idOf(key), await store.get(key)]),
        ),
      )
    } catch {}
    render()
    dialog.showModal()
    if (!full) search.focus()
  }
  dialog.addEventListener('cancel', (e) => {
    if (!started) e.preventDefault()
  })
  $('browse').onclick = () => menu(false)
  $('mainMenu').onclick = $('fullMenu').onclick = () => menu(true)
  $('menuOrder').onclick = () => $('worldOrder').click()
  $('closeBrowser').onclick = () => dialog.close()
  search.oninput = render
  $('filters').onclick = ({ target }) => {
    if (target.tagName !== 'BUTTON') return
    scope = target.textContent
    for (const b of $('filters').children) b.classList.toggle('on', b === target)
    render()
  }
  const step = (by) => {
    const all = sequence()
    load(all[(all.indexOf(current()) + by + all.length) % all.length])
  }
  $('prevScene').onclick = () => step(-1)
  $('nextScene').onclick = () => step(1)

  createNew($, files, (id) => {
    dialog.close()
    load(id)
  })
  return {
    menu,
    // Show an opened scene in the header, and remember it for next time.
    opened(id) {
      const { title, tag } = sceneInfo(id)
      $('sceneTitle').textContent = title
      $('sceneType').textContent = tag
      document.title = 'Skybound Studio · ' + title
      started = true
      if (dialog.open) dialog.close()
      store
        .get('recent')
        .then((before = []) => keep('recent', [id, ...before.filter((b) => b !== id)].slice(0, 6)))
        .catch(() => {})
    },
  }
}

// The window that makes a new world or level. Both are the same kind of file, so
// both get every tool.
function createNew($, files, open) {
  const dialog = $('newDialog')
  const chosen = {}
  // "New world", or "New world (1)" and so on when that name is taken.
  function freeName(mode) {
    const base = 'New ' + mode,
      taken = new Set(worlds.map((w) => w.name.toLowerCase()))
    let name = base
    for (let n = 1; taken.has(name.toLowerCase()); n++) name = base + ' (' + n + ')'
    return name
  }
  let suggested = ''
  // Leave a name alone once it has been typed.
  function suggest() {
    const input = $('newName')
    if (input.value.trim() && input.value !== suggested) return
    input.value = suggested = freeName(chosen.newMode)
  }
  // Buttons in a row that share one choice.
  function pickOne(id, set = () => {}) {
    const buttons = [...$(id).children]
    function choose(b) {
      chosen[id] = b.dataset.value
      for (const other of buttons) {
        other.classList.toggle('on', other === b)
        other.ariaPressed = String(other === b)
      }
      set(b.dataset.value)
    }
    for (const b of buttons) b.onclick = () => choose(b)
    choose(buttons[0])
  }
  pickOne('newMode', (mode) => {
    $('newTitle').textContent = 'New ' + mode
    $('newRules').hidden = mode === 'level'
    // A world always starts as open ground.
    $('newStart').hidden = mode === 'world'
    suggest()
  })
  for (const id of ['newType', 'newLayout', 'newEdge', 'newSize']) pickOne(id)
  for (const [id, view] of Object.entries(views))
    $('newEnv').querySelector(`[data-value=${id}] .view`).style.backgroundImage = `url("${view}")`
  pickOne('newEnv')
  const create = (mode) => () => {
    $('newMode').querySelector(`[data-value=${mode}]`).click()
    $('createStatus').textContent = ''
    dialog.showModal()
    $('newName').select()
  }
  $('newWorld').onclick = create('world')
  $('newLevel').onclick = create('level')
  $('cancelNew').onclick = () => dialog.close()
  $('newForm').onsubmit = async (e) => {
    e.preventDefault()
    const name = $('newName').value.trim() || freeName(chosen.newMode),
      world = chosen.newMode === 'world'
    try {
      const id = await files.create({
        name,
        climate: chosen.newEnv,
        type: chosen.newMode,
        rules: world ? chosen.newType : 'regular',
        size: chosen.newSize || undefined,
        sea: chosen.newEdge === 'sea' ? 5 : null,
        starter: !world && chosen.newLayout === 'starter',
      })
      dialog.close()
      $('newName').value = ''
      open(id)
    } catch (error) {
      $('createStatus').textContent = error.message
    }
  }
}
