import { levelTraits } from '../levels/campaign.js'
import { levelView } from '../ui/levels-board.js'
import { legacyCount, order, worlds } from '../worlds/registry.js'
import { iconNode, node } from './dom.js'
import { fileId, fileKey, freeName, liveWorlds } from './files.js'
import {
  canRemove,
  createLevelSets,
  isTrials,
  levelOf,
  levelSets,
  sceneOf,
  setWith,
  staysPut,
  whyNot,
} from './level-sets.js'
import { createSceneMenu } from './scene-menu.js'
import highland from './pictures/highland.webp'
import desert from './pictures/desert.webp'
import tropical from './pictures/tropical.webp'
import { templates } from './templates/index.js'

export const environments = { highland: 'Highland', rift: 'Desert', isles: 'Tropical' }
const templateViews = Object.fromEntries(
  Object.entries(
    import.meta.glob('./templates/*.webp', { eager: true, query: '?url', import: 'default' }),
  ).map(([path, url]) => [path.match(/([^/]+)\.webp$/)[1], url]),
)
const views = { highland, rift: desert, isles: tropical }
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const two = (n) => String(n).padStart(2, '0')

// A scene is an original world (0 to 2), an original level (3 and up) or a file.
// This says what one is, for the menu, the header and the page title.
export function sceneInfo(id) {
  const own = fileId(id),
    placed = setWith(levelOf(id)),
    where = placed && placed.set.title + ' · ' + two(placed.at + 1)
  if (own === null && id >= legacyCount) {
    const { title, skill, color } = levelTraits(levelOf(id))
    return {
      title,
      kind: 'level',
      tag: where ?? 'Level',
      text: skill,
      tone: color,
      view: levelView(levelOf(id)),
      legacy: true,
    }
  }
  const at = own === null ? id : worlds.findIndex((w) => w.id === own && !w.gone),
    world = worlds[at]
  if (!world) return null
  const place = order.indexOf(at),
    climate = environments[world.climate],
    steps = world.file?.routes?.[0]?.steps.length ?? 0
  return {
    title: world.name,
    kind: world.level ? 'level' : 'world',
    tag: world.level
      ? (where ?? 'Your level')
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
  ...liveWorlds().map((w, i) => (i < legacyCount ? i : fileKey(w.id))),
  ...levelSets().flatMap(({ levels }) => levels.filter((n) => typeof n === 'number').map(sceneOf)),
]

// The main menu, and the same list as a quick switcher over the editor.
export function createScenes($, tools) {
  const { store, files, load, current, unsaved, picture, notify } = tools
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
        more(id),
      )
    view.style.backgroundImage = `url("${pictures.get(id) ?? info.view}")`
    root.dataset.scene = id
    return root
  }
  // ---- Level sets
  const manage = createLevelSets(files, { notify, changed: () => dialog.open && render() })
  // What this browser keeps with a world made in Studio: its music and its picture.
  const keptWith = (id) => ['scene:' + id, 'picture:' + id, 'sight:' + id]
  const isOpen = (id) => started && id === current()
  const more = createSceneMenu($, {
    files,
    manage,
    notify,
    open: choose,
    draft: (id) => (isOpen(id) ? tools.draft() : null),
    unsaved: (id) => isOpen(id) && unsaved(),
    renamed: (id, name) => isOpen(id) && tools.renamed(name),
    async copyKept(from, to) {
      const [music, look] = keptWith(to)
      for (const [i, key] of keptWith(from).entries()) {
        const value = await store.get(key)
        if (value) await keep([music, look][i], value)
      }
      if (pictures.has(from)) pictures.set(to, pictures.get(from))
    },
    // Clear up after a deleted world, so another with its name starts afresh.
    async forget(id) {
      const kept = [],
        was = { pins, recent }
      for (const key of keptWith(id)) {
        const value = await store.get(key)
        if (value) kept.push([key, value])
        await store.remove(key)
      }
      pins = pins.filter((other) => other !== id)
      recent = recent.filter((other) => other !== id)
      await Promise.all([keep('pins', pins), keep('recent', recent)])
      if (isOpen(id)) {
        // Nothing is open any more, so the menu fills the page until something is.
        started = false
        tools.closed()
        await menu(true)
      }
      return async () => {
        ;({ pins, recent } = was)
        await Promise.all([
          keep('pins', pins),
          keep('recent', recent),
          ...kept.map(([key, value]) => keep(key, value)),
        ])
      }
    },
  })
  // What is being dragged: a level, a set or a world.
  let held = null
  const lift = (kind, id) => (e) => {
    held = { kind, id }
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(id))
    e.stopPropagation()
  }
  function letGo() {
    held = null
    for (const el of list.querySelectorAll('.dropBefore,.dropAfter,.dropInto'))
      el.classList.remove('dropBefore', 'dropAfter', 'dropInto')
  }
  list.addEventListener('dragend', letGo)
  // Lets `kind` be dropped among the items in `root`, showing where it would land.
  function drops(root, kind, items, drop, across = false) {
    const place = (e) => {
      const all = items()
      const at = all.findIndex((el) => {
        const r = el.getBoundingClientRect()
        return across ? e.clientX < r.x + r.width / 2 : e.clientY < r.y + r.height / 2
      })
      return [all, at < 0 ? all.length : at]
    }
    root.addEventListener('dragover', (e) => {
      if (held?.kind !== kind) return
      e.preventDefault()
      const [all, at] = place(e),
        { kind: k, id } = held
      letGo()
      held = { kind: k, id }
      if (!all.length) root.classList.add('dropInto')
      else if (at < all.length) all[at].classList.add('dropBefore')
      else all.at(-1).classList.add('dropAfter')
    })
    root.addEventListener('drop', (e) => {
      if (held?.kind !== kind) return
      e.preventDefault()
      const [, at] = place(e),
        { id } = held
      letGo()
      drop(id, at)
    })
  }
  const small = (icon, title, onclick, disabled = false) =>
    node(
      'button',
      { className: 'small', title, ariaLabel: title, onclick, disabled },
      iconNode(icon),
    )

  function levelRow(level, number, editable) {
    const id = sceneOf(level),
      info = sceneInfo(id),
      from = setWith(level)?.set.id ?? '',
      move = node(
        'select',
        {
          title: 'Move to another set',
          ariaLabel: 'Move ' + info.title + ' to another set',
          onchange: () => manage.place(level, move.value || null),
        },
        ...(typeof level === 'number'
          ? []
          : [node('option', { value: '', textContent: 'No set' })]),
        ...levelSets().map((set) =>
          node('option', {
            value: set.id,
            textContent: set.title,
            disabled: !!whyNot(level, set.id),
          }),
        ),
      ),
      row = node(
        'div',
        { className: 'levelRow', draggable: editable },
        node(
          'button',
          { className: 'openScene', onclick: () => choose(id) },
          node('i', { textContent: number }),
          node('b', { textContent: info.title }),
          node('small', { textContent: info.text }),
        ),
        badge(id),
        info.legacy
          ? legacy()
          : node('span', {
              className: 'legacy',
              textContent: 'Not in the game yet',
              title: 'The game can’t open levels made in Studio from its own menu yet.',
            }),
        editable && move,
        pin(id),
        more(id),
      )
    move.value = from
    move.disabled = from === 'master-trials'
    row.dataset.scene = id
    row.style.setProperty('--tone', info.tone ?? 'var(--soft)')
    row.addEventListener('dragstart', lift('level', level))
    return row
  }
  // One set, or with none, the levels that aren't in any.
  function setPanel(set, levels, editable) {
    const at = levelSets().indexOf(set),
      fixed = !set || staysPut(set),
      rows = node(
        'div',
        { className: 'levelRows' },
        ...levels.map((level) =>
          levelRow(level, set ? set.levels.indexOf(level) + 1 : '–', editable),
        ),
        !levels.length && node('p', { className: 'empty', textContent: 'Drag levels here' }),
      )
    const title = set
        ? node('input', {
            className: 'setTitle',
            value: set.title,
            maxLength: 32,
            ariaLabel: 'Set name',
            title: 'Click to rename',
            disabled: !editable,
            onchange: () => manage.rename(set.id, title.value),
          })
        : node('h3', { textContent: 'Not in a set' }),
      grip =
        editable &&
        !fixed &&
        node('span', { className: 'grip', draggable: true, title: 'Drag to reorder' })
    if (grip) grip.addEventListener('dragstart', lift('set', set.id))
    const about =
      set &&
      editable &&
      node('input', {
        className: 'setAbout',
        value: set.about,
        maxLength: 120,
        placeholder: 'Describe this set',
        ariaLabel: 'Description',
        onchange: () => manage.describe(set.id, about.value),
      })
    for (const input of [title, about].filter(Boolean))
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') input.blur()
      })
    const root = node(
      'section',
      { className: 'levelSet' },
      node(
        'header',
        {},
        grip,
        title,
        set &&
          editable &&
          !isTrials(set) &&
          small('add', 'New level in ' + set.title, () => create.level(set.id)),
        !fixed &&
          editable &&
          small('up', 'Move earlier', () => manage.order(set.id, at - 1), at < 2),
        !fixed &&
          editable &&
          small(
            'down',
            'Move later',
            () => manage.order(set.id, at + 2),
            at > levelSets().length - 3,
          ),
        set &&
          editable &&
          canRemove(set) &&
          small('delete', 'Remove this set. Its levels are kept.', () => manage.remove(set.id)),
      ),
      about,
      rows,
    )
    root.dataset.set = set?.id ?? ''
    if (editable)
      drops(
        root,
        'level',
        () => [...rows.querySelectorAll('.levelRow')],
        (level, to) => manage.place(level, set?.id ?? null, to),
      )
    return root
  }
  function levels(wanted, editable) {
    const shown = (list) =>
        list.filter((level) => sceneInfo(sceneOf(level)) && wanted(sceneOf(level))),
      loose = shown(
        liveWorlds()
          .filter((w) => w.level && !setWith(w.id))
          .map((w) => w.id),
      ),
      panels = levelSets()
        .map((set) => [set, shown(set.levels)])
        .filter(([, found]) => editable || found.length)
    if (!panels.length && !loose.length) return
    const board = node(
      'div',
      { className: 'setBoard' },
      loose.length > 0 && setPanel(null, loose, editable),
      ...panels.map(([set, found]) => setPanel(set, found, editable)),
    )
    drops(
      board,
      'set',
      () => [...board.querySelectorAll('.levelSet')].filter((el) => el.dataset.set),
      (id, at) => manage.order(id, at),
    )
    list.append(
      node(
        'section',
        { className: 'levelSets' },
        heading(
          'Levels',
          editable &&
            node('button', {
              id: 'newSet',
              textContent: 'New set',
              async onclick() {
                const id = await manage.add()
                const input = list.querySelector(`[data-set="${id}"] .setTitle`)
                input?.scrollIntoView({ block: 'center' })
                input?.select()
              },
            }),
        ),
        board,
      ),
    )
  }
  const heading = (title, ...tools) =>
    node('div', { className: 'rowHead' }, node('h2', { textContent: title }), ...tools)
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
    // Everything can be moved while the whole list is on show.
    const editable = !query && ['All', 'Worlds', 'Levels'].includes(scope)
    const group = (title, ids, ...tools) => {
      const found = ids.filter(wanted)
      if (!found.length) return
      const root = node(
        'section',
        { className: 'sceneRow' },
        heading(title, ...tools),
        ...found.map((id) => card(id, sceneInfo(id))),
      )
      list.append(root)
      return root
    }
    list.replaceChildren()
    const all = sequence(),
      isFile = (id) => fileId(id) !== null,
      inGame = (id) => order.includes(worlds.findIndex((w) => w.id === fileId(id)))
    // The first screen offers the way back in.
    if (scope === 'All' && !query) group('Continue', recent.slice(0, 4))
    const game = group(
      'Worlds in the game',
      order.map((i) => (i < legacyCount ? i : fileKey(worlds[i].id))),
      node('button', {
        id: 'menuOrder',
        textContent: 'Goals and rewards',
        title: 'What opens each world, what it gives, and which worlds are in the game',
        onclick: () => $('worldOrder').click(),
      }),
    )
    if (game && editable) {
      const items = () => [...game.querySelectorAll('.sceneCard')],
        idOf = (i) => worlds[order[i]].id
      // The first levels lead into the first world, so it stays first.
      items().forEach((el, i) => {
        el.draggable = i > 0
        if (i) el.addEventListener('dragstart', lift('world', idOf(i)))
      })
      drops(game, 'world', items, (id, at) => manage.orderWorlds(id, at), true)
    }
    const yours = all.filter((id) => isFile(id) && !inGame(id))
    group(
      'Your worlds',
      yours.filter((id) => sceneInfo(id).kind === 'world'),
    )
    if (scope !== 'Worlds') levels(wanted, editable)
    const undo = $('menuUndo')
    undo.hidden = !manage.said()
    undo.querySelector('span').textContent = manage.said()
    undo.querySelector('button').hidden = !manage.canUndo()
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
    $('closeBrowser').hidden = full && !started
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
    if ($('closeBrowser').hidden) e.preventDefault()
  })
  $('browse').onclick = () => menu(false)
  $('mainMenu').onclick = $('fullMenu').onclick = () => menu(true)
  $('menuUndo').querySelector('button').onclick = () => manage.undo()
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

  const create = createNew($, files, async (id, set) => {
    if (set) await manage.place(levelOf(id), set)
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
  let suggested = ''
  // Leave a name alone once it has been typed.
  function suggest() {
    const input = $('newName')
    if (input.value.trim() && input.value !== suggested) return
    input.value = suggested = freeName('New ' + chosen.newMode)
  }
  // Buttons that share one choice.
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
  // Ask only what the template leaves open.
  function ask() {
    const { about, plain, fixed } = templates[chosen.newStart]
    $('newAbout').textContent = about
    $('newLook').hidden = !plain
    $('newSizes').hidden = !!fixed
    $('newRules').hidden = !!fixed || chosen.newMode === 'level'
  }
  for (const b of $('newStart').children)
    b.querySelector('.view').style.backgroundImage = `url("${templateViews[b.dataset.value]}")`
  pickOne('newSize')
  // More collectibles want more room, unless you say otherwise.
  pickOne('newType', (rules) =>
    $('newSize')
      .querySelector(`[data-value=${rules === 'checkpoint' ? 'large' : 'standard'}]`)
      .click(),
  )
  pickOne('newEnv')
  pickOne('newMode', (mode) => {
    $('newTitle').textContent = 'New ' + mode
    for (const b of $('newStart').children)
      b.hidden = (templates[b.dataset.value].only ?? mode) !== mode
    // Keep the template unless this kind doesn't have it.
    const on = $('newStart').querySelector('.on:not([hidden])') ?? $('newStart').children[0]
    on.click()
    suggest()
  })
  pickOne('newStart', ask)
  // The set a new level goes in, when it was started from one.
  let into = null
  const create = (mode, set = null) => {
    into = set
    $('newStart').firstElementChild.click()
    $('newMode').querySelector(`[data-value=${mode}]`).click()
    $('createStatus').textContent = ''
    dialog.showModal()
    $('newName').select()
  }
  $('newWorld').onclick = () => create('world')
  $('newLevel').onclick = () => create('level')
  $('cancelNew').onclick = () => dialog.close()
  $('newForm').onsubmit = async (e) => {
    e.preventDefault()
    const name = $('newName').value.trim() || freeName('New ' + chosen.newMode),
      world = chosen.newMode === 'world'
    try {
      const id = await files.create({
        name,
        type: chosen.newMode,
        template: chosen.newStart,
        climate: chosen.newEnv,
        rules: world ? chosen.newType : 'regular',
        size: chosen.newSize,
      })
      dialog.close()
      $('newName').value = ''
      open(id, world ? null : into)
    } catch (error) {
      $('createStatus').textContent = error.message
    }
  }
  return { level: (set) => create('level', set) }
}
