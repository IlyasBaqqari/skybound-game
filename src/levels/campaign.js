import {
  accessible,
  legacyCount,
  order as worldOrder,
  worldName,
  worlds,
} from '../worlds/registry.js'
import progression from '../worlds/progression.json'
import { worldProgress } from '../worlds/format/progress.js'

// Course IDs are permanent save keys. Display order can change independently.
export const names = [
  'Meadow Run',
  'Amber Crossing',
  'Frostline Pass',
  'Skyway Bend',
  'Cloudfall Canyon',
  'Glacier Rise',
  'Relay Ridge',
  'Split Spire',
  'Violet Drift',
  'Second Wind',
  'Cloud Circuit',
  'Razor Ridge',
  'Storm Crest',
  'Wall Garden',
  'First Flight',
  'Tidal Lift',
  'Bell Tower',
  'Updraft Keep',
  'Prism Cut',
  'Skipping Stones',
  'Breakwater Bend',
  'Switchback',
  'Jetstream',
  'Crown Ascent',
  'Night Express',
  'Grandmaster',
  'Breeze Basin',
  'Blue Plunge',
]
// What belongs to each original set and its levels for good: the set's master outfit, the wrap
// design, then each level's wrap colour and skill. Moving a level to another set in
// progression.json doesn't change the wrap it gives.
const series = [
  [
    'footwork',
    'Street Rebel',
    0,
    [1, 2, 14, 3],
    ['Meadow', 'Solar', 'Mint', 'Cherry'],
    ['Jump & land', 'Sprint & edge jump', 'Wall runs', 'Flow & turns'],
  ],
  [
    'flight-school',
    'Stardust',
    2,
    [27, 28, 15, 4, 11, 5],
    ['Seafoam', 'Orchid', 'Breeze', 'Dawn', 'Stratus', 'Dusk'],
    [
      'Paraglider',
      'Wingsuit & water',
      'Suit & glider',
      'Flight transfers',
      'Air gates',
      'Precision drops',
    ],
  ],
  [
    'super-jump',
    'Iron Knight',
    1,
    [6, 10, 17, 18],
    ['Glacial', 'Plasma', 'Tidal', 'Arc'],
    ['Charge & release', 'Air launches', 'Vault & climb', 'Summit flight'],
  ],
  [
    'super-dash',
    'Neon Fox',
    3,
    [7, 9, 19, 12],
    ['Ultraviolet', 'Dynamo', 'Venom', 'Eclipse'],
    ['Dash distance', 'Hover aim', 'Turn & dash', 'Mixed relays'],
  ],
  [
    'super-run',
    'Deep Current',
    4,
    [20, 21, 16, 8],
    ['Lagoon', 'Sunset', 'Coral', 'Surge'],
    ['Water running', 'Carving turns', 'Uphill & kicks', 'Power chains'],
  ],
  [
    'master-trials',
    'Void Ronin',
    5,
    [22, 23, 24, 25, 13, 26],
    ['Citrine', 'Opal', 'Sapphire', 'Amethyst', 'Amber', 'Prismatic'],
    ['Footwork', 'Flight school', 'Super Jump', 'Super Dash', 'Super Run', 'All five trials'],
  ],
]
const colors = [
  ['#7ada7e', '#ffa432', '#41f4c4', '#fe566b'],
  ['#45df8d', '#ed8cf9', '#62ece6', '#ffae83', '#8caeff', '#fa77d9'],
  ['#48cdff', '#d585ff', '#ffda1f', '#36f5df'],
  ['#a084ff', '#40cfff', '#a3ec38', '#ff535d'],
  ['#23dfc9', '#ff9340', '#fc5883', '#ffdb48'],
  ['#e5fd56', '#ffc0f4', '#40adff', '#b887ff', '#ff9744', '#f8dd83'],
]
const made = new Map(
  series.map(([id, reward, design], i) => [id, { reward, design, color: colors[i][0] }]),
)
const traits = new Map(
  series.flatMap(([, , design, ids, tones, skills], set) =>
    ids.map((id, i) => [
      id,
      {
        id,
        design,
        variant: i,
        skill: skills[i],
        title: names[id - 1],
        name: tones[i] + ' ' + ['Stripe', 'Circuit', 'Feather', 'Fang', 'Crest', 'Halo'][design],
        color: colors[set][i],
      },
    ]),
  ),
)
export const levelTraits = (id) => traits.get(id)
// The sets, in the order players meet them. Studio edits the list. Levels made in Studio can
// be in it too, but the game can't open those yet, so they and sets of only those are left out.
export const sets = progression.levelSets
  .map(({ id, title, about, levels }) => {
    const ids = levels.filter((n) => traits.has(n)),
      { reward = null, design, color = traits.get(ids[0])?.color } = made.get(id) ?? {}
    return { id, title, about, reward, design, ids, color }
  })
  .filter((set) => set.ids.length)
const masters = sets.at(-1)
// Which set each trial tests. The last one asks for them all.
const follows = new Map(
  series.at(-1)[3].map((id, i, all) => [id, i < all.length - 1 && series[i][0]]),
)
export const medals = sets.flatMap(({ ids, reward }, set) =>
  ids.map((id, i) => ({
    ...traits.get(id),
    set,
    outfit: i === ids.length - 1 ? reward : null,
  })),
)
export const order = medals.map((m) => m.id)
export const courseInfo = (id) => medals.find((m) => m.id === id)
export const levelKey = (id) => (id === 13 ? 'skybound-master-storm' : 'skybound-trails-' + id)
const journeyKey = 'skybound-onboarding-v1'
const memory = new Map()
export function best(id) {
  try {
    return memory.get(id) || Math.max(0, Number(localStorage.getItem(levelKey(id))) || 0)
  } catch {
    return memory.get(id) || 0
  }
}
export function finish(id, time) {
  if (best(id) && best(id) <= time) return
  const score = Math.max(0.001, time)
  memory.set(id, score)
  try {
    localStorage.setItem(levelKey(id), score)
  } catch {
    document.getElementById('saveWarning').hidden = false
  }
}
export function clearTimes() {
  memory.clear()
  for (const id of order) localStorage.removeItem(levelKey(id))
}
const regular = sets.slice(0, -1).flatMap((s) => s.ids)
export const mastered = (set) => sets[set].ids.every((id) => best(id) > 0)
export const earnedGear = (m) => (m.set === 0 ? mastered(0) : !!best(m.id))
export const gearCourse = (m) => (m.set === 0 ? courseInfo(sets[0].ids.at(-1)).title : m.title)
const training = sets[0].ids.slice(0, -1)
export function onboarding() {
  const fresh = () => ({ phase: 'welcome', seen: 0 })
  let data
  try {
    data = JSON.parse(localStorage.getItem(journeyKey))
  } catch {}
  function save() {
    try {
      localStorage.setItem(journeyKey, JSON.stringify(data))
    } catch {
      document.getElementById('saveWarning').hidden = false
    }
  }
  if (!data) {
    data = fresh()
    save()
  }
  return {
    get ready() {
      return data.phase === 'ready'
    },
    get phase() {
      return data.phase
    },
    get next() {
      return training.find((id) => !best(id))
    },
    last: training.at(-1),
    get rings() {
      return data.rings || 0
    },
    record(rings) {
      data.rings = rings
      save()
    },
    seen(i) {
      return i < legacyCount ? !!(data.seen & (1 << i)) : !!data.files?.includes(worlds[i].id)
    },
    visited(i) {
      if (i < legacyCount) data.seen |= 1 << i
      else data.files = [...new Set([...(data.files ?? []), worlds[i].id])]
      if (data.phase === 'tour') data.phase = 'explore'
      save()
    },
    advance(phase) {
      data.phase = phase
      save()
    },
    reset() {
      data = fresh()
      save()
    },
  }
}
export function canEnter(id) {
  if (masters.ids.includes(id)) {
    const tests = sets.findIndex((s) => s.id === follows.get(id))
    if (tests >= 0) return mastered(tests)
    return (
      masters.ids.filter((n) => n !== id).every((n) => best(n) > 0) &&
      sets.slice(0, -1).every((_, i) => mastered(i))
    )
  }
  return (
    regular.includes(id) &&
    (!!best(id) || regular.slice(0, regular.indexOf(id)).every((n) => best(n) > 0))
  )
}
export function nextLevel(id) {
  if (!masters.ids.includes(id)) {
    const next = regular.slice(regular.indexOf(id) + 1).find((n) => !best(n))
    if (next && canEnter(next)) return next
  }
  return order.find((n) => !best(n) && canEnter(n))
}
export function openedTrial(id) {
  const m = courseInfo(id)
  if (!m?.outfit || !mastered(m.set)) return null
  return courseInfo(masters.ids.find((n) => follows.get(n) === sets[m.set].id)) ?? null
}
export const setOpen = (set) => sets[set].ids.some(canEnter)
export const setName = (set) => (setOpen(set) ? sets[set].title : 'Locked set')
// The set to clear before this one opens. Any of them opens the last, so it names the first.
export const setBefore = (set) => (sets[set] === masters ? 0 : set - 1)
export const completed = () => order.filter((id) => best(id) > 0).length
const $ = (id) => document.getElementById(id)
const filePuzzle = (world) => ({
  kind: world.file.puzzle?.reward,
  count: worldProgress(world).pieces.size,
  total: world.file.puzzle?.pieces?.length ?? 0,
  tint: 0x5fe3c0,
})
export function progress(counts, puzzles, storage) {
  const el = $('progressView')
  const meter = (name, n, total, color) =>
    '<div class="measure" style="--ink:' +
    color +
    '"><div>' +
    name +
    '<span>' +
    n +
    ' / ' +
    total +
    '</span></div><div class="bar"><i style="width:' +
    (100 * n) / total +
    '%"></i></div></div>'
  el.innerHTML =
    '<h3>Open worlds <span>' +
    storage +
    ' power slot' +
    (storage === 1 ? '' : 's') +
    '</span></h3><div class="worldStats">' +
    worldOrder
      .map((i) => {
        const { total, token } = worlds[i]
        const found = accessible(i, counts)
        if (!found)
          return (
            '<article class="undiscovered"><h4>' +
            worldName(i, counts) +
            '</h4><em>Portal locked</em></article>'
          )
        const p = puzzles[i] ?? filePuzzle(worlds[i])
        return (
          '<article><h4>' +
          worldName(i, counts) +
          '</h4>' +
          meter(token[0].toUpperCase() + token.slice(1) + 's', counts[i], total, '#ff9852') +
          (p.total
            ? meter('Puzzle pieces', p.count, p.total, '#' + p.tint.toString(16).padStart(6, '0'))
            : '') +
          '<em>' +
          (!p.total ? '' : p.count < p.total ? 'Find the puzzle pieces' : 'Puzzle complete') +
          '</em></article>'
        )
      })
      .join('') +
    '</div><h3>Levels <span>' +
    medals.filter(earnedGear).length +
    ' / ' +
    order.length +
    ' wraps</span></h3><div class="seriesStats">' +
    sets
      .map((s, i) => {
        if (!setOpen(i))
          return (
            '<article class="undiscovered"><h4>' +
            setName(i) +
            '</h4><em>Keep playing</em></article>'
          )
        return (
          '<article>' +
          meter(s.title, s.ids.filter((id) => best(id)).length, s.ids.length, s.color) +
          '<em>' +
          (!s.reward
            ? mastered(i)
              ? '✓ Complete'
              : 'Clear every level'
            : mastered(i)
              ? '✓ ' + s.reward + ' unlocked'
              : 'Master outfit locked') +
          '</em></article>'
        )
      })
      .join('') +
    '</div>'
}
