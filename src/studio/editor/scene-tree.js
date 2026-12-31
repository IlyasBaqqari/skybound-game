import { isHollow } from '../../worlds/format/land-pieces.js'
import { crates, pickups } from '../../worlds/format/format.js'
import { solidKinds } from '../assets.js'

// The scene as a tree: sections, then groups, then pieces. Many of the same piece share a row.
const sections = {
  essentials: 'Key items',
  land: 'Land',
  water: 'Water and lava',
  buildings: 'Buildings and props',
  collectibles: 'Collectibles',
  routes: 'Routes and places',
  code: 'Built in code',
  originals: 'Original pieces',
}
const homes = {
  Start: 'essentials',
  Portal: 'essentials',
  'Puzzle piece': 'essentials',
  ...Object.fromEntries(Object.keys(crates).map((kind) => [kind, 'essentials'])),
  Terrain: 'land',
  Land: 'land',
  Collectible: 'collectibles',
  ...Object.fromEntries(pickups.map((kind) => [kind, 'collectibles'])),
}
const homeOf = (o) => (o.liquid ? 'water' : (homes[o.kind] ?? 'buildings'))
const signs = {
  Start: 'flag',
  Portal: 'portal',
  'Puzzle piece': 'puzzle',
  ...Object.fromEntries(Object.keys(crates).map((kind) => [kind, 'crate'])),
  Terrain: 'terrain',
  Collectible: 'gem',
  Platform: 'box',
  Prop: 'tree',
  ...Object.fromEntries(pickups.map((kind) => [kind, 'bolt'])),
}
function signOf(o) {
  if (o.liquid) return o.liquid.toLowerCase()
  if (o.kind === 'Land') return o.hollow || isHollow(o.shape) ? 'hollow' : 'terrain'
  return signs[o.kind] ?? 'box'
}
// Only these keep a name of their own in a file.
const plain = (name) => name.replace(/(?: ·)? \d+$/, '')
// This many of the same thing become one row.
const REPEATS = 3

const first = ['flag', 'portal'],
  rank = ({ sign }) => (first.indexOf(sign) + 3) % 3
const order = new Intl.Collator('en', { numeric: true }),
  byName = (a, b) => order.compare(a.name, b.name)

const pieceRow = (o, group) => ({
  key: o.id,
  name: o.name,
  sign: signOf(o),
  ids: [o.id],
  select: o.id,
  group,
  piece: true,
  rename: solidKinds.includes(o.kind) && ((name) => (o.name = name)),
})
// Rows of the same thing, such as every Pine tree, become one that opens.
function gather(rows, where) {
  const alike = new Map()
  for (const row of rows) {
    const key = row.sign + '/' + plain(row.name)
    if (!alike.has(key)) alike.set(key, [])
    alike.get(key).push(row)
  }
  return [...alike]
    .flatMap(([key, same]) => {
      if (same.length < REPEATS) return same
      const [{ name, sign, piece, group, ids }] = same
      return {
        key: where + key,
        name: plain(name) + ' × ' + same.length,
        sign,
        piece,
        group,
        ids: ids && same.flatMap((row) => row.ids),
        children: same.sort(byName),
      }
    })
    .sort(byName)
}

// Everything in the scene, by section. `others` brings what isn't a placed piece.
export function sceneTree(draft, groups, others) {
  const found = Object.fromEntries(
      Object.keys(sections).map((id) => [id, { groups: [], loose: [] }]),
    ),
    together = new Map()
  for (const o of draft.objects) {
    // Steps on open ground belong to their route.
    if (o.kind === 'Route step') continue
    if (!o.group) found[homeOf(o)].loose.push(o)
    else if (together.has(o.group)) together.get(o.group).push(o)
    else together.set(o.group, [o])
  }
  for (const [id, list] of together) {
    // A group of one is only a piece.
    if (list.length === 1) {
      found[homeOf(list[0])].loose.push(list[0])
      continue
    }
    const count = {}
    for (const o of list) count[homeOf(o)] = (count[homeOf(o)] ?? 0) + 1
    const [home] = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
    found[home].groups.push({
      key: id,
      name: groups.nameOf(id, list),
      sign: 'group',
      ids: list.map((o) => o.id),
      select: id,
      group: id,
      piece: true,
      rename(name) {
        draft.groups = { ...draft.groups, [id]: name }
      },
      children: gather(
        list.map((o) => pieceRow(o, id)),
        id + '/',
      ),
    })
  }
  return Object.entries(sections)
    .map(([id, name]) => {
      const { groups: whole, loose } = found[id],
        rows = [
          ...whole.sort(byName),
          ...gather([...loose.map((o) => pieceRow(o, null)), ...(others[id] ?? [])], id + '/'),
        ]
      if (id === 'essentials') rows.sort((a, b) => rank(a) - rank(b))
      return { key: 'section:' + id, name, section: true, children: rows }
    })
    .filter((section) => section.children.length)
}

// The words a search can find something by, as well as its name.
const words = {
  flag: 'start spawn',
  portal: 'portal',
  terrain: 'land terrain mountain',
  hollow: 'land cave carve hollow',
  water: 'water pool liquid',
  lava: 'lava pool liquid',
  box: 'building platform',
  tree: 'prop scenery',
  gem: 'collectible',
  crate: 'gear crate paraglider wingsuit',
  bolt: 'pickup power',
  route: 'route course',
  paths: 'path road',
  place: 'place area',
  group: 'group',
}
// From the start of a word, so tree doesn't find a street lamp.
function starts(text, query) {
  let i = text.indexOf(query)
  while (i > 0 && /[a-z]/.test(text[i - 1])) i = text.indexOf(query, i + 1)
  return i >= 0
}
// The rows on show, from the top down.
export function flatten(tree, isOpen, query = '') {
  const rows = []
  const add = (node, depth, sure) => {
    if (!query || sure) {
      rows.push({ node, depth })
      if (node.children && isOpen(node)) for (const c of node.children) add(c, depth + 1, sure)
      return
    }
    const about = node.name + ' ' + (words[node.sign] ?? '') + ' ' + (node.also ?? ''),
      hit = starts(about.toLowerCase(), query)
    // What matches opens as usual. Otherwise look inside, and show only what does.
    if (hit) return add(node, depth, true)
    if (!node.children) return
    const before = rows.length
    rows.push({ node, depth, opened: true })
    for (const c of node.children) add(c, depth + 1, false)
    if (rows.length === before + 1) rows.pop()
  }
  for (const section of tree) {
    const before = rows.length,
      opened = !!query || isOpen(section)
    rows.push({ node: section, depth: 0, opened })
    const sure = !!query && starts(section.name.toLowerCase(), query)
    if (opened) for (const c of section.children) add(c, 0, sure)
    if (query && rows.length === before + 1) rows.pop()
  }
  return rows
}
// The rows that have to be open to see this piece or group.
export function pathTo(tree, id) {
  const look = (nodes) => {
    for (const node of nodes) {
      if (node.select === id) return []
      const inside = node.children && look(node.children)
      if (inside) return [node.key, ...inside]
    }
    return null
  }
  return look(tree) ?? []
}
