import { catalog, gameplay, solidKinds, variant } from './assets.js'
import { liquids, pickupName, singles } from '../worlds/format/format.js'
import { platformStyles, propStyles } from '../worlds/format/styles.js'
import { oldShapes, pieceShapes, startOf } from '../worlds/format/land-pieces.js'
import { items as gear } from '../player/equipment.js'
import { landGroups } from './land-groups.js'
import { surfaces } from '../worlds/format/surfaces.js'

// Every category says what a piece is, never how it was made, so each has one place to be.
// Inside are the types it holds, in order.
const shelves = {
  Platforms: [
    'Adjustable',
    'Decks',
    'Bridges',
    'Piers and floats',
    'Rocks and islands',
    'Stonework',
    'Rooftops',
  ],
  Rocks: ['Boulders and crystals'],
  Plants: ['Trees', 'Shrubs and flowers', 'Cacti'],
  Buildings: ['Houses and towers', 'Arches and stairs', 'Landmarks'],
  Decoration: ['Posts and fences', 'Signs and shade', 'Boats and sails', 'Balloons'],
  Blocks: ['Plain shapes', 'By material'],
}
const shelfOf = (type) => Object.keys(shelves).find((name) => shelves[name].includes(type))
// Where the pieces with settings of their own belong.
const shapeTypes = {
  platform: 'Adjustable',
  solid: 'Plain shapes',
  tree: 'Trees',
  plant: 'Shrubs and flowers',
  cactus: 'Cacti',
  rock: 'Boulders and crystals',
  crystal: 'Boulders and crystals',
  building: 'Houses and towers',
  arch: 'Arches and stairs',
  stairs: 'Arches and stairs',
  post: 'Posts and fences',
  fence: 'Posts and fences',
  boat: 'Boats and sails',
  balloon: 'Balloons',
}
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

// Hollows are drawn dark, as the space they leave.
const inside = { Water: '#38b4d8', Lava: '#ff6a21' }
export const pieceLook = (id, liquid = null) => ({
  ...variant('Land', id),
  liquid,
  ...(pieceShapes[id].options.hollow && {
    color: inside[liquid] ?? '#41535a',
    sideColor: '#22333a',
  }),
})

// Category, then type, then variants. Every list uses the same three levels.
export function createLibrary($, native, thumbnail, game, store, tools) {
  const { session, terrain } = game
  const { choose, chooseGameplay, notify } = tools
  const level = () => !!session.mode || terrain.region.file?.type === 'level'
  const scope = () => (level() ? 'level' : 'world')
  let tab = 'kitTab',
    category = 'Platforms',
    ticket = 0
  function card(item) {
    const b = document.createElement('button')
    b.className = 'card'
    b.innerHTML = '<span class="shot"></span><b></b><small></small>'
    b.children[1].textContent = item.name
    b.children[2].textContent = item.note ?? ''
    b.title = item.name + (item.note ? ' · ' + item.note : '')
    if (item.asset) b.dataset.asset = item.asset
    if (item.key) b.dataset.key = ''
    b.onclick = async () => {
      // There is only one, so its card leads to it.
      const there = tools.placed(item.asset)
      if (there) return tools.show(there.id)
      const o = await item.load()
      if (!o) return notify('This piece is too large to copy')
      if (gameplay.includes(o.kind) || catalog[o.kind]?.section === 'World') chooseGameplay(o.kind)
      else choose(o, o.kind)
      mark(b)
    }
    thumbnail(b.firstChild, item.look ?? item.load, item.picture)
    return b
  }
  // What a card says about how many there are.
  function tally(kind) {
    const n = tools.count(kind)
    if (singles.includes(kind)) return n ? 'Placed' : ''
    if (kind === 'Gear crate') return n ? n + ' placed' : ''
    if (!terrain.region.file || level()) return ''
    if (kind === 'Collectible') return n + ' of ' + tools.quota()
    return kind === 'Puzzle piece' && n ? n + ' placed' : ''
  }
  function sync() {
    for (const b of $('left').querySelectorAll('.card[data-key]')) {
      const { asset } = b.dataset
      b.lastChild.textContent = tally(asset)
      b.classList.toggle('there', singles.includes(asset) && !!tools.count(asset))
      b.title = tools.placed(asset) ? 'Show it' : 'Place ' + b.children[1].textContent
    }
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
  const across = (id) => {
    const { size } = startOf(id)
    return size[0] + ' × ' + size[2] + ' m'
  }
  const landItems = () => [
    ...Object.entries(pieceShapes)
      .filter(([id]) => id !== 'pool' && !oldShapes.includes(id))
      .map(([id, { name, options }]) => ({
        type: 'Land shapes',
        hollow: !!options.hollow,
        name,
        note: across(id),
        asset: 'piece-' + id,
        picture: 'piece-' + id,
        load: () => variant('Land', id),
        look: () => pieceLook(id),
      })),
    ...landGroups.map(({ id, name, load }) => ({
      type: 'Land shapes',
      whole: true,
      name,
      note: 'Group',
      asset: 'group-' + id,
      picture: 'group-' + id,
      load,
    })),
    ...liquids.map((liquid) => ({
      type: 'Land shapes',
      liquid,
      name: liquid,
      note: across('pool'),
      asset: 'piece-' + liquid.toLowerCase(),
      picture: 'piece-' + liquid.toLowerCase(),
      load: () => ({ ...variant('Land', 'pool'), name: liquid, liquid }),
      look: () => pieceLook('pool', liquid),
    })),
  ]
  // The land shapes on the Terrain page.
  function landCards() {
    if ($('shapeCards').childElementCount) return
    for (const item of landItems())
      $(
        item.whole
          ? 'wholeCards'
          : item.liquid
            ? 'liquidCards'
            : item.hollow
              ? 'hollowCards'
              : 'shapeCards',
      ).append(card(item))
  }
  const gearNames = Object.values(gear)
    .map((i) => i.name)
    .join(', ')
  // Everything a world is played for, by what it is.
  function keyItems() {
    const { file } = terrain.region,
      world = !!file && !level(),
      item = (type, kind, name = pickupName(kind), more) => ({
        type,
        key: true,
        name,
        asset: kind,
        load: () => variant(kind),
        ...more,
      })
    return [
      ...(file || level() ? [item('Essentials', 'Start')] : []),
      ...(world ? [item('Essentials', 'Portal')] : []),
      ...(level() ? [] : [item('Gear', 'Gear crate', undefined, { note: gearNames })]),
      ...gameplay
        .filter((kind) => !(kind === 'Flow bolt' && level()))
        .map((kind) => item('Collectibles and powers', kind)),
      ...Object.entries(platformStyles)
        .filter(([, s]) => s.only && allowed(s.only) && !s.type)
        .map(([id, s]) =>
          item('Gates', id, s.name, { picture: id, load: () => variant('Platform', id) }),
        ),
      ...(world ? [item('Puzzle', 'Puzzle piece')] : []),
    ]
  }
  // The Key items page. Its cards only change with the kind of scene.
  let made = ''
  function keyCards() {
    const items = keyItems(),
      text = items.map((i) => i.asset).join() + level()
    if (text !== made) {
      made = text
      const box = $('keyCards'),
        types = Map.groupBy(items, (i) => i.type)
      // The scatter controls may be on loan to this page.
      $('palette').append($('scatterBox'))
      box.replaceChildren(
        ...[...types].flatMap(([type, list]) => {
          const head = document.createElement('h3'),
            grid = document.createElement('div')
          head.textContent = type
          grid.className = 'cards'
          grid.append(...list.map(card))
          if (type === 'Collectibles and powers') grid.id = 'pickupCards'
          return [head, grid]
        }),
      )
    }
    sync()
  }
  function kitItems() {
    const items = tools.presets().map((item) => ({ ...item, type: shapeTypes[item.shape] }))
    for (const [id, s] of Object.entries(platformStyles))
      if (!s.only && !s.type)
        items.push({
          type: s.group,
          name: s.name,
          note: s.world,
          asset: id,
          picture: id,
          load: () => variant('Platform', id),
        })
    for (const [id, s] of Object.entries(propStyles))
      if (!s.type)
        items.push({
          type: s.group,
          name: s.name,
          note: s.world,
          asset: id,
          picture: id,
          load: () => variant('Prop', id),
        })
    // Land lives in Terrain and what a world is played for in Key items. A search here finds
    // them too.
    if (terrain.region.file) items.push(...landItems())
    items.push(...keyItems())
    for (const [id, { name }] of Object.entries(surfaces))
      items.push({
        type: 'By material',
        name,
        note: 'Block',
        asset: 'material-' + id,
        picture: 'material-' + id,
        load: () => variant('Platform', 'block', id),
      })
    const place = ({ type }) => Object.values(shelves).flat().indexOf(type)
    return items
      .map((item) => ({ ...item, category: shelfOf(item.type) }))
      .sort((a, b) => place(a) - place(b))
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
      const o = r.stand ? null : native.describe(r)
      return {
        category: r.stand
          ? (shelfOf(propStyles[r.style]?.group) ?? 'Plants')
          : r.p
            ? 'Platforms'
            : r.family === 'Structures'
              ? 'Buildings'
              : 'Loose parts',
        type: r.stand
          ? (propStyles[r.style]?.group ?? 'Plants')
          : r.p
            ? (kindNames[r.p.kind] ?? 'Other platforms')
            : bulk(o),
        name: r.stand ? r.label : size(o),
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
    const keys = await store.keys(),
      prefix = 'kit:' + scope() + ':'
    // World files are built from kit pieces only, not copied meshes.
    const fits = async (k) => {
      if (!k.startsWith(prefix)) return false
      return !terrain.region.file || [...solidKinds, 'Group'].includes((await store.get(k))?.kind)
    }
    const usable = await Promise.all(keys.map(async (k) => (await fits(k)) && k))
    return usable.filter(Boolean).map((k) => ({
      category: 'Saved',
      type: level() ? 'Saved for levels' : 'Saved for worlds',
      name: k.slice(prefix.length),
      load: async () => {
        const o = await store.get(k)
        return { ...o, kind: o.kind ?? 'Replica' }
      },
    }))
  }
  function chips(names) {
    if (!names.includes(category)) category = names[0]
    const row = $('category'),
      at = row.scrollLeft
    row.replaceChildren(
      ...names.map((name) => {
        const b = document.createElement('button')
        b.textContent = name
        b.classList.toggle('on', name === category)
        b.onclick = async () => {
          category = name
          $('search').value = ''
          await filter()
          // Bring the next ones into view.
          row.querySelector('.on')?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
            inline: 'center',
          })
        }
        return b
      }),
    )
    row.hidden = names.length < 2
    row.scrollLeft = at
    edges()
  }
  // The categories are one row that scrolls, and fades where there is more.
  function edges() {
    const row = $('category'),
      most = row.scrollWidth - row.clientWidth
    row.classList.toggle('before', row.scrollLeft > 2)
    row.classList.toggle('after', row.scrollLeft < most - 2)
  }
  $('category').addEventListener('scroll', edges)
  new ResizeObserver(edges).observe($('category'))
  // An ordinary mouse wheel scrolls it too.
  $('category').addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      $('category').scrollLeft += e.deltaY
    },
    { passive: false },
  )
  async function filter() {
    const mine = ++ticket
    const query = $('search').value.trim().toLowerCase()
    const items = await { kitTab: kitItems, nativeTab: sceneItems, savedTab: savedItems }[tab]()
    if (mine !== ticket) return
    chips([...new Set(items.map((i) => i.category).filter(Boolean))])
    const visible = items.filter((i) =>
      query
        ? (i.name + ' ' + i.type + ' ' + (i.category ?? '') + ' ' + (i.note ?? ''))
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
    sync()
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
    if (!value) return notify('Cannot save this piece')
    try {
      await store.set('kit:' + scope() + ':' + o.name, { ...value, name: o.name })
      notify('Saved to Assets › Saved · ' + o.name)
      if (tab === 'savedTab') filter()
    } catch {
      notify('Could not save this piece. Check browser storage.')
    }
  }
  return {
    allowed,
    landCards,
    keyCards,
    filter,
    sync,
    save,
    clear: () => mark(null),
    reset: () => openTab('kitTab'),
  }
}
