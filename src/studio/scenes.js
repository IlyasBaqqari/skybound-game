import { sets, courseInfo, names } from '../levels/campaign.js'
import { climates } from '../worlds/format/format.js'
import { legacyCount, order, worlds } from '../worlds/registry.js'
import { fileId, fileKey } from './files.js'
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

// Course order is editorial. Persist using the same IDs as the existing drafts.
export function scenes($, storage, load, getLevel, files) {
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
  $('newScene').onclick = () => {
    $('newForm').hidden = false
    $('newName').focus()
  }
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
        dialog.close()
        load(id)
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
      dialog.close()
      load(id)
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
  function render() {
    grid.replaceChildren()
    const query = search.value.trim().toLowerCase()
    const mine = document.createElement('section')
    mine.innerHTML = '<h3>Older drafts and levels</h3>'
    for (const item of custom.values()) {
      if (
        (scope === 'Pinned' && !pins.includes(item.id)) ||
        (scope === 'Levels' && item.world) ||
        (scope === 'Worlds' && !item.world) ||
        !item.name.toLowerCase().includes(query)
      )
        continue
      const tile = document.createElement('div'),
        open = document.createElement('button')
      open.className = 'openScene'
      open.innerHTML = '<small></small><b></b><span></span>'
      open.children[0].textContent = item.world
        ? item.checkpoint
          ? 'Checkpoint world'
          : 'Regular world'
        : 'Level'
      open.children[1].textContent = item.name
      open.children[2].textContent =
        (item.empty ? 'Blank' : 'Starter') + ' · ' + ['Highland', 'Desert', 'Tropical'][item.env]
      open.classList.toggle('current', item.id === getLevel())
      open.onclick = () => {
        dialog.close()
        if (item.id !== getLevel()) load(item.id)
      }
      const pin = document.createElement('button')
      pin.className = 'pin'
      pin.textContent = pins.includes(item.id) ? '★' : '☆'
      pin.onclick = () => {
        pins = pins.includes(item.id) ? pins.filter((i) => i !== item.id) : [...pins, item.id]
        sessionStorage.setItem('studio-pins', JSON.stringify(pins))
        render()
      }
      tile.append(open, pin)
      mine.append(tile)
    }
    function group(groupName, ids) {
      const section = document.createElement('section')
      const heading = document.createElement('h3')
      heading.textContent = groupName
      section.append(heading)
      for (const id of ids) {
        const course = id >= 3 ? courseInfo(id - 2) : null,
          file = show.info(id),
          title = file?.name ?? titles[id]
        if ((scope === 'Pinned' && !pins.includes(id)) || (scope === 'Drafts' && !saved.has(id)))
          continue
        if ((scope === 'Worlds' && course) || (scope === 'Levels' && !course)) continue
        const subtitle = course
          ? course.skill
          : file
            ? worlds[file.source].total +
              ' collectibles · ' +
              (order.includes(file.source) ? 'In the game' : 'Not in the game yet')
            : worlds[id].total + ' collectibles · ' + (id === 2 ? 'Checkpoint' : 'Standard')
        if (!(title + ' ' + groupName + ' ' + subtitle).toLowerCase().includes(query)) continue
        const tile = document.createElement('div')
        tile.className = course ? 'courseCard' : 'worldCard'
        tile.dataset.scene = id
        if (!course) tile.style.setProperty('--landscape', landscape(file?.env ?? id))
        tile.style.setProperty(
          '--tone',
          course?.color ?? ['#90efad', '#ffc088', '#80d8ff'][file?.env ?? id],
        )
        const open = document.createElement('button')
        open.className = 'openScene'
        open.innerHTML =
          '<small>' +
          (course
            ? 'LEVEL ' + String(id - 2).padStart(2, '0')
            : file
              ? 'WORLD FILE'
              : 'WORLD 0' + (id + 1)) +
          (saved.has(id) ? ' · SAVED' : '') +
          '</small><b></b><span>' +
          subtitle +
          '</span>'
        open.querySelector('b').textContent = title
        if (id === getLevel()) {
          open.classList.add('current')
          open.querySelector('small').append(' · OPEN')
        }
        open.onclick = () => {
          dialog.close()
          if (id !== getLevel()) load(id)
        }
        const pin = document.createElement('button')
        pin.textContent = pins.includes(id) ? '★' : '☆'
        pin.title = (pins.includes(id) ? 'Unpin ' : 'Pin ') + title
        pin.className = 'pin'
        pin.onclick = () => {
          pins = pins.includes(id) ? pins.filter((n) => n !== id) : [...pins, id]
          try {
            sessionStorage.setItem('studio-pins', JSON.stringify(pins))
          } catch {}
          render()
        }
        tile.append(open, pin)
        section.append(tile)
      }
      if (section.children.length > 1) grid.append(section)
    }
    group(
      'World files',
      worlds.slice(legacyCount).map((w) => fileKey(w.id)),
    )
    group('Legacy worlds', [0, 1, 2])
    if (mine.childElementCount > 1) grid.append(mine)
    for (const set of sets)
      group(
        set.title,
        set.ids.map((id) => id + 2),
      )
    if (!grid.childElementCount)
      grid.textContent = 'No matching scenes. Try All or clear the search.'
  }
  $('browse').onclick = async () => {
    search.value = ''
    dialog.showModal()
    search.focus()
    try {
      await readCustom()
      saved = new Set(
        ((await storage?.keys()) ?? [])
          .filter((k) => String(k).startsWith('scene:'))
          .map((k) => Number(k.split(':')[1])),
      )
    } catch {}
    render()
  }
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
    ]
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
