import { sets, courseInfo, names } from '../levels/campaign.js'
import { climates } from '../worlds/format/format.js'
import { legacyCount, order, worlds } from '../worlds/registry.js'
import { fileId, fileKey, testWorld } from './files.js'
import { node } from './hub.js'
import { blank } from './project.js'

function landscape(i) {
  const [sky, back, front] = [
    ['#69c4f6', '#4675a3', '#3e925c'],
    ['#ffc58a', '#dd8146', '#944338'],
    ['#55d6f4', '#438886', '#16769d'],
  ][i]
  const details = [
    '<path fill="#f2fdff" d="M124 64L171 8l42 47-27-10-12 7-13-14z"/><path fill="#63a15e" d="M0 70l42-22 96 24 92-15 70 18v95H0z"/><path fill="#225345" d="M60 29L40 76h40zM22 43L4 82h36zM237 38l-23 48h46z"/>',
    '<path fill="#b15131" d="M0 95L18 31h60l10 53 65 4 10-43h28l10 43 24-66h46l29 63v88H0z"/><path fill="#ffb252" d="M18 31h60l2 8H15zM225 22h46l4 7h-53z"/><path fill="#70314b" d="M108 93l13-58h10l9 57z"/>',
    '<path fill="#166077" d="M180 86l42-71 45 71z"/><path fill="#ffa258" d="M204 45l18-30 15 27-10-6-6 10-5-11z"/><path fill="#00c3cd" d="M0 72h300v90H0z"/><ellipse cx="94" cy="79" rx="60" ry="10" fill="#ffe49f"/><path stroke="#7d513d" stroke-width="5" d="M91 80l-6-36"/><path fill="#166b48" d="M85 45Q55 23 40 56l37-9-19 20 27-16 31 11-19-16 29 3Q103 24 85 45"/>',
  ][i]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 170"><path fill="' +
    sky +
    '" d="M0 0h300v170H0z"/><circle cx="114" cy="27" r="16" fill="#fff5c1"/><path fill="' +
    back +
    '" d="M0 90l79-53 34 39 58-68 71 65 58-30v130H0z"/><path fill="' +
    front +
    '" d="M0 60l144 32 156-30v110H0z"/>' +
    details +
    '</svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

const RECENT = 'studio-recent'

// Course order is editorial. Persist using the same IDs as the existing drafts.
export function scenes($, storage, load, getLevel, files, unsaved) {
  const dialog = $('browser'),
    grid = $('catalogue'),
    search = $('sceneSearch')
  const titles = [...worlds.slice(0, legacyCount).map((w) => w.name), ...names]
  const custom = new Map()
  async function readCustom() {
    if (!storage) return
    for (const key of await storage.keys())
      if (String(key).startsWith('template:')) {
        const item = await storage(key)
        if (item) custom.set(item.id, item)
      }
  }
  // Until something is opened there is no editor to go back to.
  let started = false
  let recent = []
  try {
    recent = JSON.parse(localStorage.getItem(RECENT) || '[]')
  } catch {}
  function note(id) {
    recent = [id, ...recent.filter((other) => other !== id)].slice(0, 6)
    try {
      localStorage.setItem(RECENT, JSON.stringify(recent))
    } catch {}
  }
  function choose(id) {
    // Studio starts with Highland ready behind the menu, so it opens at once.
    const same = id === getLevel()
    started = true
    dialog.close()
    if (same) note(id)
    else load(id)
  }
  function create(mode) {
    $('newMode').value = mode
    $('newMode').onchange()
    $('newForm').hidden = false
    $('newName').focus()
  }
  $('newWorld').onclick = () => create('World')
  $('newLevel').onclick = () => create('Level')
  $('cancelNew').onclick = () => ($('newForm').hidden = true)
  $('createScene').onclick = async () => {
    const name = $('newName').value.trim()
    if (!name) {
      $('newName').focus()
      return
    }
    const world = $('newMode').value === 'World',
      env = $('newEnv').selectedIndex
    if (world) {
      try {
        const id = await files.create({
          name,
          climate: climates[env],
          rules: ['regular', 'checkpoint'][$('newType').selectedIndex],
        })
        $('newForm').hidden = true
        $('newName').value = $('createStatus').textContent = ''
        choose(id)
      } catch (e) {
        $('createStatus').textContent = e.message
      }
      return
    }
    const id = 'custom-' + crypto.randomUUID()
    const empty = $('newLayout').value === 'Blank'
    // Blank courses must not inherit the elevated tarn of the ascent course.
    const source = empty ? 3 : [3, 4, 18][env]
    const item = { id, name, source, world, env, empty, checkpoint: false }
    if (!storage) {
      $('createStatus').textContent = 'Browser storage is unavailable'
      return
    }
    try {
      await storage('scene:' + id, { draft: blank(), music: null })
      await storage('template:' + id, item)
      custom.set(id, item)
      $('newForm').hidden = true
      $('newName').value = ''
      choose(id)
    } catch {
      $('createStatus').textContent = 'Could not save. Check available storage.'
    }
  }
  $('newMode').onchange = () => {
    const world = $('newMode').value === 'World'
    $('newType').parentElement.hidden = !world
    // A world file always starts as open ground.
    $('newStart').hidden = world
  }
  $('newMode').onchange()
  let scope = 'All',
    saved = new Set(),
    pins = []
  try {
    pins = JSON.parse(sessionStorage.getItem('studio-pins') || '[]')
  } catch {}
  const climateNames = ['Highland', 'Desert', 'Tropical'],
    tones = ['#90efad', '#ffc088', '#80d8ff']
  function pinned(id) {
    const on = pins.includes(id),
      b = node('button', { className: 'pin', textContent: on ? '★' : '☆' })
    b.title = on ? 'Unpin' : 'Pin'
    b.onclick = () => {
      pins = on ? pins.filter((n) => n !== id) : [...pins, id]
      try {
        sessionStorage.setItem('studio-pins', JSON.stringify(pins))
      } catch {}
      render()
    }
    return b
  }
  // What a card says about a scene. Nothing for one that no longer exists.
  function describe(id) {
    const own = show.info(id)
    if (own?.file) {
      const at = order.indexOf(own.source)
      return {
        world: true,
        env: own.env,
        title: own.name,
        tag:
          id === testWorld ? 'TEST WORLD' : at < 0 ? 'NOT IN THE GAME YET' : 'WORLD 0' + (at + 1),
        text:
          worlds[own.source].total +
          (worlds[own.source].total === 1 ? ' collectible · ' : ' collectibles · ') +
          climateNames[own.env],
      }
    }
    if (own)
      return {
        world: own.world,
        env: own.env,
        title: own.name,
        tag: own.world ? 'OLDER WORLD DRAFT' : 'YOUR LEVEL',
        text: (own.empty ? 'Blank' : 'Starter') + ' · ' + climateNames[own.env],
      }
    if (!titles[id]) return null
    if (id < 3)
      return {
        world: true,
        env: id,
        title: titles[id],
        tag: 'WORLD 0' + (order.indexOf(id) + 1),
        text: worlds[id].total + ' collectibles · ' + (id === 2 ? 'Checkpoint' : 'Standard'),
      }
    const course = courseInfo(id - 2)
    return {
      title: titles[id],
      tone: course.color,
      tag: 'LEVEL ' + String(id - 2).padStart(2, '0'),
      text: course.skill,
      set: sets[course.set].title,
    }
  }
  function card(id, info = describe(id)) {
    const open = node(
        'button',
        { className: 'openScene', onclick: () => choose(id) },
        node('small', { textContent: info.tag + (saved.has(id) ? ' · SAVED' : '') }),
        node('b', { textContent: info.title }),
        node('span', { textContent: info.text }),
      ),
      tile = node('div', { className: info.world ? 'worldCard' : 'courseCard' }, open, pinned(id))
    tile.dataset.scene = id
    if (info.world) tile.style.setProperty('--landscape', landscape(info.env))
    tile.style.setProperty('--tone', info.tone ?? tones[info.env])
    if (started && id === getLevel()) {
      open.classList.add('current')
      open.firstChild.append(unsaved() ? ' · OPEN, UNSAVED' : ' · OPEN')
    }
    return tile
  }
  function render() {
    grid.replaceChildren()
    const query = search.value.trim().toLowerCase()
    const wanted = (id) => {
      const info = describe(id)
      if (!info) return false
      if (scope === 'Pinned' && !pins.includes(id)) return false
      if (scope === 'Drafts' && !saved.has(id) && !custom.has(id)) return false
      if ((scope === 'Worlds' && !info.world) || (scope === 'Levels' && info.world)) return false
      return [info.title, info.tag, info.text, info.set].join(' ').toLowerCase().includes(query)
    }
    function group(title, ids, className = '') {
      const cards = ids.filter(wanted).map((id) => card(id))
      if (!cards.length) return
      grid.append(node('section', { className }, node('h3', { textContent: title }), ...cards))
      return true
    }
    // The first screen offers the way back in, with the test world beside it.
    if (scope === 'All' && !query) {
      const back = recent.filter((id) => id !== testWorld && describe(id)).slice(0, 3),
        top = node('div', { className: 'menuTop' })
      if (back.length)
        top.append(
          node(
            'section',
            { className: 'recent' },
            node('h3', { textContent: 'Pick up where you left off' }),
            ...back.map((id) => card(id)),
          ),
        )
      if (describe(testWorld))
        top.append(
          node(
            'section',
            { className: 'test' },
            node('h3', { textContent: 'Test world' }),
            card(testWorld, {
              ...describe(testWorld),
              text: 'Try any tool here. Players never see it.',
            }),
          ),
        )
      grid.append(top)
    }
    const key = (i) => (i < legacyCount ? i : fileKey(worlds[i].id)),
      all = worlds.map((_, i) => i)
    group('Worlds in the game', order.map(key))
    group(
      'Your worlds, not in the game yet',
      all
        .filter((i) => !order.includes(i))
        .map(key)
        .filter((id) => id !== testWorld),
    )
    if (scope !== 'All' || query) group('Test world', [testWorld])
    group('Your levels and older drafts', [...custom.keys()])
    for (const set of sets)
      group(
        'Levels · ' + set.title,
        set.ids.map((id) => id + 2),
      )
    if (!grid.childElementCount)
      grid.textContent = 'No matching scenes. Try All or clear the search.'
  }
  // The same menu fills the page at the start, or pops up over the editor.
  async function menu(full) {
    dialog.classList.toggle('full', full)
    $('fullMenu').hidden = full
    $('closeBrowser').hidden = !started
    $('closeBrowser').textContent = full ? 'Back to the editor' : '×'
    $('menuTitle').hidden = full
    $('menuLogo').hidden = !full
    if (dialog.open) dialog.close()
    search.value = ''
    $('newForm').hidden = true
    dialog.showModal()
    if (!full) search.focus()
    dialog.scrollTop = grid.scrollTop = 0
    try {
      await readCustom()
      saved = new Set(
        ((await storage?.keys()) ?? [])
          .filter((k) => String(k).startsWith('scene:'))
          .map((k) => k.slice(6))
          .map((k) => (/^\d+$/.test(k) ? Number(k) : k))
          // World files keep their music here, which isn't a draft.
          .filter((k) => !fileId(k)),
      )
    } catch {}
    render()
  }
  dialog.addEventListener('cancel', (e) => {
    if (!started) e.preventDefault()
  })
  $('browse').onclick = () => menu(false)
  $('mainMenu').onclick = $('fullMenu').onclick = () => menu(true)
  $('menuOrder').onclick = () => $('worldOrder').click()
  $('closeBrowser').onclick = () => dialog.close()
  search.oninput = render
  $('filters').onclick = (e) => {
    if (e.target.tagName !== 'BUTTON') return
    scope = e.target.textContent
    for (const b of $('filters').children) b.classList.toggle('on', b === e.target)
    render()
  }
  function step(d) {
    const sequence = [
      0,
      1,
      2,
      ...worlds.slice(legacyCount).map((w) => fileKey(w.id)),
      ...sets.flatMap((s) => s.ids.map((id) => id + 2)),
    ].filter((id) => id !== testWorld)
    load(sequence[(sequence.indexOf(getLevel()) + d + sequence.length) % sequence.length])
  }
  $('prevScene').onclick = () => step(-1)
  $('nextScene').onclick = () => step(1)
  function show(id) {
    const file = show.info(id)
    if (file?.file) {
      $('sceneTitle').textContent = file.name
      $('sceneType').textContent = order.includes(file.source)
        ? 'World 0' + (order.indexOf(file.source) + 1)
        : id === testWorld
          ? 'Test world'
          : 'Unlisted world'
      return
    }
    if (custom.has(id)) {
      const item = custom.get(id)
      $('sceneTitle').textContent = item.name
      $('sceneType').textContent = item.world ? 'My worlds' : 'My levels'
      $('level').selectedIndex = item.source
      return
    }
    $('sceneTitle').textContent = titles[id]
    $('sceneType').textContent =
      id < 3
        ? 'World 0' + (id + 1)
        : sets[courseInfo(id - 2).set].title + ' / ' + String(id - 2).padStart(2, '0')
    $('level').selectedIndex = id
  }
  // World files look like any other scene to the rest of Studio.
  show.info = (id) => {
    const source = worlds.findIndex((w) => w.id === fileId(id))
    if (source < 0) return custom.get(id)
    const { name, climate, file } = worlds[source]
    return {
      id,
      name,
      source,
      world: true,
      file: true,
      empty: true,
      env: climates.indexOf(climate),
      checkpoint: file.rules === 'checkpoint',
    }
  }
  show.ready = readCustom
  show.menu = () => menu(true)
  show.opened = (id) => {
    started = true
    if (dialog.open) dialog.close()
    note(id)
  }
  show.restore = async ({ template, draft, music }) => {
    if (!storage) throw Error('Browser storage is unavailable')
    const { world, source, env, empty, checkpoint, name } = template
    if (
      typeof world !== 'boolean' ||
      typeof empty !== 'boolean' ||
      typeof checkpoint !== 'boolean' ||
      typeof name !== 'string' ||
      ![0, 1, 2].includes(env) ||
      !Number.isInteger(source) ||
      source < 0 ||
      source >= titles.length ||
      world !== source < 3
    )
      throw Error('Invalid scene template')
    const id = 'custom-' + crypto.randomUUID(),
      item = { world, source, env, empty, checkpoint, name: name.slice(0, 48) + ' (import)', id }
    await storage('scene:' + id, { draft, music })
    await storage('template:' + id, item)
    custom.set(id, item)
    await load(id)
  }
  return show
}
