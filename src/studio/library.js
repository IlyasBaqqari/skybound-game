import { catalog, gameplay, variant } from '../worlds/format/assets.js'
import { platformStyles, propStyles } from '../worlds/format/styles.js'
import { surfaces } from '../worlds/format/surfaces.js'
import { shapes } from '../worlds/format/terrain.js'

const nature = ['Trees', 'Shrubs and flowers', 'Cacti', 'Boulders and crystals']
const kindNames = {
  deck: 'Timber decks',
  crate: 'Crates',
  pad: 'Launch pads',
  bridge: 'Bridges and piers',
  log: 'Log crossings',
  rock: 'Rocks and islands',
  salt: 'Salt chimneys',
  masonry: 'Stonework',
  ruin: 'Ruined columns',
  alpine: 'Alpine summits',
  house: 'Rooftops',
  check: 'Checkpoint gates',
  finish: 'Finish gates',
}

// Category, then type, then variants. Every list uses the same three levels.
export function createLibrary($, native, thumbnail, game, storage, tools) {
  const { session, terrain } = game
  const { choose, chooseGameplay, notify } = tools
  const level = () => !!session.mode
  const scope = () => (level() ? 'level' : 'world')
  let tab = 'kitTab',
    category = 'Platforms',
    ticket = 0
  const pending = []
  let working = false
  // Draw a few previews per frame, and only for cards in view.
  function work() {
    const job = pending.shift()
    if (!job) {
      working = false
      return
    }
    if (job.card.isConnected) job.run()
    requestAnimationFrame(work)
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        observer.unobserve(target)
        pending.push({ card: target, run: target.preview })
      }
      if (!working && pending.length) {
        working = true
        requestAnimationFrame(work)
      }
    },
    { root: $('left'), rootMargin: '160px' },
  )
  const landItems = () =>
    Object.entries(shapes).map(([id, { name, size }]) => ({
      category: 'Terrain',
      type: 'Land shapes',
      name,
      note: size[0] + ' × ' + size[2] + ' m',
      asset: 'land-' + id,
      load: () => variant('Terrain', id),
    }))
  function card(item) {
    const b = document.createElement('button')
    b.className = 'card'
    b.innerHTML = '<span class="shot"></span><b></b><small></small>'
    b.children[1].textContent = item.name
    b.children[2].textContent = item.note ?? ''
    b.title = item.name + (item.note ? ' · ' + item.note : '')
    if (item.asset) b.dataset.asset = item.asset
    b.preview = async () => {
      const o = await item.load()
      if (o && b.isConnected) thumbnail(o, b.firstChild)
    }
    b.onclick = async () => {
      const o = await item.load()
      if (!o) return notify('This piece is too large to copy')
      if (
        o.kind === 'Out of bounds' ||
        gameplay.includes(o.kind) ||
        catalog[o.kind]?.group === 'World'
      )
        chooseGameplay(o.kind)
      else choose(o, o.kind)
      mark(b)
    }
    observer.observe(b)
    return b
  }
  function mark(b) {
    for (const other of $('left').querySelectorAll('.card'))
      other.classList.toggle('on', other === b)
  }
  function allowed(only) {
    if (only === 'level') return level()
    if (only === 'checkpoint')
      return level() || terrain.region.isles || terrain.region.file?.rules === 'checkpoint'
    return true
  }
  function kitItems() {
    const items = []
    for (const [id, s] of Object.entries(platformStyles))
      if (allowed(s.only))
        items.push({
          category: 'Platforms',
          type: s.group,
          name: s.name,
          note: s.world,
          asset: id,
          load: () => variant('Platform', id),
        })
    for (const [id, s] of Object.entries(propStyles))
      items.push({
        category: nature.includes(s.group) ? 'Nature' : 'Structures',
        type: s.group,
        name: s.name,
        note: s.world,
        asset: id,
        load: () => variant('Prop', id),
      })
    for (const kind of gameplay) {
      if (kind === 'Flow bolt' && level()) continue
      items.push({
        category: 'Gameplay',
        type: kind === 'Collectible' ? 'Collectibles' : 'Powers',
        name: kind,
        note: kind === 'Collectible' ? (level() ? 'Course ring' : 'World reward') : 'Pickup',
        asset: kind,
        load: () => variant(kind),
      })
    }
    if (terrain.region.file) {
      items.push(...landItems())
      for (const [id, { name }] of Object.entries(surfaces))
        items.push({
          category: 'Materials',
          type: 'Blocks',
          name,
          note: 'Any platform can use it',
          asset: 'material-' + id,
          load: () => variant('Platform', 'block', id),
        })
    }
    if (level())
      for (const [kind, note] of [
        ['Start', 'One per level'],
        ['Out of bounds', 'Sends players back'],
      ])
        items.push({
          category: 'Gameplay',
          type: 'Level essentials',
          name: kind,
          note,
          asset: kind,
          load: () => ({ w: 20, h: 12, d: 20, color: '#ff4d4d', ...variant(kind) }),
        })
    if (terrain.region.file)
      for (const [kind, note] of [
        ['Puzzle piece', 'Up to 12'],
        ['Start', 'One per world'],
        ['Portal', 'One per world'],
      ])
        items.push({
          category: 'Gameplay',
          type: 'World essentials',
          name: kind,
          note,
          asset: kind,
          load: () => variant(kind),
        })
    return items
  }
  function sceneItems() {
    const seen = new Map()
    for (const r of native.library) {
      if (r.p?.kind === 'start' || r.p?.kind === 'portal') continue
      const key = native.familyKey(r)
      if (seen.has(key)) {
        seen.get(key).copies++
        continue
      }
      seen.set(key, { r, copies: 1 })
    }
    return [...seen.values()].map(({ r, copies }) => {
      const o = r.mesh ? null : native.describe(r)
      return {
        category: r.mesh
          ? 'Nature'
          : r.p
            ? 'Platforms'
            : r.family === 'Structures'
              ? 'Structures'
              : 'Details',
        type: r.mesh
          ? (propStyles[r.style]?.group ?? 'Plants')
          : r.p
            ? (kindNames[r.p.kind] ?? 'Other platforms')
            : bulk(o),
        name: r.mesh ? r.label : size(o),
        note: copies + ' in this scene',
        load: () => {
          const copy = native.replica(r)
          return copy && { ...copy, kind: 'Replica' }
        },
      }
    })
  }
  // Loose scenery has no type in the game, so group it by how big it is.
  function bulk(o) {
    const most = Math.max(o.w, o.h, o.d)
    return most < 3 ? 'Small parts' : most < 12 ? 'Medium pieces' : 'Large pieces'
  }
  const size = (o) => [o.w, o.d].map((n) => Math.round(n * 10) / 10).join(' × ') + ' m'
  async function savedItems() {
    const keys = (await storage?.keys()) ?? [],
      prefix = 'kit:' + scope() + ':'
    // World files are built from kit pieces only, not copied meshes.
    const fits = async (k) => {
      if (!k.startsWith(prefix)) return false
      return (
        !terrain.region.file || ['Platform', 'Prop', 'Terrain'].includes((await storage(k))?.kind)
      )
    }
    const usable = await Promise.all(keys.map(async (k) => (await fits(k)) && k))
    return usable.filter(Boolean).map((k) => ({
      category: 'Saved',
      type: level() ? 'Saved for levels' : 'Saved for worlds',
      name: k.slice(prefix.length),
      load: async () => {
        const o = await storage(k)
        return { ...o, kind: o.kind ?? 'Replica' }
      },
    }))
  }
  function chips(names) {
    if (!names.includes(category)) category = names[0]
    $('category').replaceChildren(
      ...names.map((name) => {
        const b = document.createElement('button')
        b.textContent = name
        b.classList.toggle('on', name === category)
        b.onclick = () => {
          category = name
          filter()
        }
        return b
      }),
    )
    $('category').hidden = names.length < 2
  }
  async function filter() {
    const mine = ++ticket
    const query = $('search').value.trim().toLowerCase()
    const items = await { kitTab: kitItems, nativeTab: sceneItems, savedTab: savedItems }[tab]()
    if (mine !== ticket) return
    observer.disconnect()
    pending.length = 0
    chips([...new Set(items.map((i) => i.category))])
    const visible = items.filter((i) =>
      query
        ? (i.name + ' ' + i.type + ' ' + i.category + ' ' + (i.note ?? ''))
            .toLowerCase()
            .includes(query)
        : i.category === category,
    )
    if (query) for (const b of $('category').children) b.classList.remove('on')
    const types = new Map()
    for (const i of visible) {
      if (!types.has(i.type)) types.set(i.type, [])
      types.get(i.type).push(i)
    }
    $('tiles').replaceChildren()
    const sizes = ['Small parts', 'Medium pieces', 'Large pieces'],
      order = [...types].sort((a, b) => sizes.indexOf(a[0]) - sizes.indexOf(b[0]))
    for (const [type, list] of order) {
      const section = document.createElement('details'),
        head = document.createElement('summary'),
        grid = document.createElement('div')
      // Long scene lists start closed so types can be scanned first.
      section.open = !!query || tab !== 'nativeTab' || types.size < 3
      head.innerHTML = '<span></span><small></small>'
      head.children[0].textContent = type
      head.children[1].textContent = list.length
      grid.className = 'cards'
      const fill = () => {
        if (!grid.childElementCount) grid.append(...list.slice(0, 120).map(card))
      }
      if (section.open) fill()
      section.ontoggle = () => section.open && fill()
      section.append(head, grid)
      $('tiles').append(section)
    }
    $('assetHelp').textContent = visible.length
      ? {
          kitTab: '',
          nativeTab: 'Copies of the pieces already in this scene.',
          savedTab: '',
        }[tab]
      : tab === 'savedTab'
        ? 'Select a piece and choose Save to library to reuse it in other scenes.'
        : 'Nothing matches that search.'
  }
  $('search').oninput = filter
  function openTab(id) {
    tab = id
    for (const b of $('assetTabs').children) b.classList.toggle('on', b.id === id)
    $('search').value = ''
    return filter()
  }
  for (const b of $('assetTabs').children) b.onclick = () => openTab(b.id)
  async function save(o) {
    const value = o.native ? native.replica(native.entries.get(o.id)) : o
    if (!storage || !value) return notify('Cannot save this piece')
    try {
      await storage('kit:' + scope() + ':' + o.name, { ...value, name: o.name })
      notify('Saved to Assets › Saved · ' + o.name)
      if (tab === 'savedTab') filter()
    } catch {
      notify('Could not save this piece. Check browser storage.')
    }
  }
  return {
    filter,
    save,
    fillShapes() {
      if (!$('shapeCards').childElementCount) $('shapeCards').append(...landItems().map(card))
    },
    clear: () => mark(null),
    reset: () => openTab('kitTab'),
  }
}
