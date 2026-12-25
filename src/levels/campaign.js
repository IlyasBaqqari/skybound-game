import { worlds, accessible, worldName } from '../worlds/shared/portal.js'
import { types } from '../player/abilities.js'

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
const series = [
  [
    'Footwork',
    'Street Rebel',
    0,
    [1, 2, 14, 3],
    ['Meadow', 'Solar', 'Mint', 'Cherry'],
    ['Jump & land', 'Sprint & edge jump', 'Wall runs', 'Flow & turns'],
  ],
  [
    'Flight school',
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
    'Super Jump',
    'Iron Knight',
    1,
    [6, 10, 17, 18],
    ['Glacial', 'Plasma', 'Tidal', 'Arc'],
    ['Charge & release', 'Air launches', 'Vault & climb', 'Summit flight'],
  ],
  [
    'Super Dash',
    'Neon Fox',
    3,
    [7, 9, 19, 12],
    ['Ultraviolet', 'Dynamo', 'Venom', 'Eclipse'],
    ['Dash distance', 'Hover aim', 'Turn & dash', 'Mixed relays'],
  ],
  [
    'Super Run',
    'Deep Current',
    4,
    [20, 21, 16, 8],
    ['Lagoon', 'Sunset', 'Coral', 'Surge'],
    ['Water running', 'Carving turns', 'Uphill & kicks', 'Power chains'],
  ],
  [
    'Master Trials',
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
export const sets = series.map(([title, reward, design, ids], i) => ({
  title,
  reward,
  design,
  ids,
  color: colors[i][0],
}))
const masters = sets.at(-1)
export const medals = series.flatMap(([title, reward, design, ids, tones, skills], set) =>
  ids.map((id, i) => ({
    id,
    set,
    design,
    variant: i,
    skill: skills[i],
    title: names[id - 1],
    name: tones[i] + ' ' + ['Stripe', 'Circuit', 'Feather', 'Fang', 'Crest', 'Halo'][design],
    color: colors[set][i],
    outfit: i === ids.length - 1 ? reward : null,
  })),
)
export const order = medals.map((m) => m.id)
export const courseInfo = (id) => medals.find((m) => m.id === id)
export const levelKey = (id) => (id === 13 ? 'skybound-master-storm' : 'skybound-trails-' + id)
// Carry already earned looks and prints across the syllabus change, even
// when their new course is further down the track. Never grant new clears.
const journeyKey = 'skybound-onboarding-v1'
const prior = 'skybound-campaign-keepsakes-v1'
let keepsakes = [],
  priorFlight = false
try {
  const old = localStorage.getItem(prior)
  priorFlight = [15, 4, 11, 5].every((id) => Number(localStorage.getItem(levelKey(id))) > 0)
  if (old) {
    keepsakes = JSON.parse(old)
    // Preserve gear earned before Footwork became the introduction.
    if (!localStorage.getItem(journeyKey)) {
      for (const m of medals)
        if (
          m.set === 0 &&
          Number(localStorage.getItem(levelKey(m.id))) > 0 &&
          !keepsakes.includes(m.name)
        )
          keepsakes.push(m.name)
      localStorage.setItem(prior, JSON.stringify(keepsakes))
    }
  } else if (!localStorage.getItem(journeyKey)) {
    const earned = (id) => Number(localStorage.getItem('skybound-trails-' + id)) > 0
    const previous = [
      [1, 2, 14, 3],
      [6, 7, 16, 8],
      [15, 11, 4, 5],
      [9, 10, 12, 13],
    ]
    for (const [i, ids] of previous.entries()) {
      const line = medals.filter((m) => m.design === i && m.id <= 26)
      ids.forEach((id, j) => {
        if (earned(id)) keepsakes.push(line[j].name)
      })
      if (ids.every(earned)) keepsakes.push(line.at(-1).outfit)
    }
    localStorage.setItem(prior, JSON.stringify(keepsakes))
  }
} catch {}
export const retained = (name) => keepsakes.includes(name)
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
  keepsakes = []
  priorFlight = false
  localStorage.setItem(prior, '[]')
  localStorage.removeItem('skybound-trails-13')
  for (const id of order) localStorage.removeItem(levelKey(id))
}
const regular = sets.slice(0, -1).flatMap((s) => s.ids)
export const mastered = (set) =>
  (set === 1 && priorFlight) || sets[set].ids.every((id) => best(id) > 0)
export const earnedGear = (m) => retained(m.name) || (m.set === 0 ? mastered(0) : !!best(m.id))
export const gearCourse = (m) => (m.set === 0 ? courseInfo(sets[0].ids.at(-1)).title : m.title)
const training = sets[0].ids.slice(0, -1)
export function onboarding(counts, puzzles) {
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
    const visited = counts.map((n, i) => n > 0 || !!puzzles[i].bits)
    // Older builds did not store visits. A local trial time is also evidence.
    try {
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith('skybound-rift-run-')) visited[1] = true
        if (key.startsWith('skybound-isles-run-')) visited[2] = true
      }
    } catch {}
    if (visited[2]) visited[1] = true
    data =
      completed() || keepsakes.length || visited.some(Boolean)
        ? { phase: 'ready', seen: 1 | (visited[1] ? 2 : 0) | (visited[2] ? 4 : 0) }
        : fresh()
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
      return !!(data.seen & (1 << i))
    },
    visited(i) {
      data.seen |= 1 << i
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
  const trial = masters.ids.indexOf(id)
  if (trial === 5)
    return (
      masters.ids.slice(0, 5).every((n) => best(n) > 0) &&
      sets.slice(0, 5).every((_, i) => mastered(i))
    )
  if (trial >= 0) return mastered(trial)
  return (
    regular.includes(id) &&
    (!!best(id) ||
      regular
        .slice(0, regular.indexOf(id))
        .every((n) => best(n) > 0 || (priorFlight && [27, 28].includes(n))))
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
  return m?.outfit && m.set < 5 && mastered(m.set) ? courseInfo(masters.ids[m.set]) : null
}
export const completed = () => order.filter((id) => best(id) > 0).length
const $ = (id) => document.getElementById(id)
export function levelList(enter, format) {
  const list = $('choices')
  for (const set of sets) {
    const panel = document.createElement('div')
    panel.className = 'series' + (set === masters ? ' trials' : '')
    panel.style.setProperty('--ink', set.color)
    panel.innerHTML =
      '<h3>' +
      set.title +
      '<span>' +
      set.ids.filter((id) => best(id)).length +
      ' / ' +
      set.ids.length +
      '</span></h3>'
    for (const id of set.ids) {
      const m = courseInfo(id),
        ok = canEnter(id),
        time = best(id)
      const btn = document.createElement('button')
      const desc =
        set === masters
          ? id === 26
            ? 'All five trials'
            : (ok ? 'Trial · ' : 'Clear ') + m.skill
          : m.outfit
            ? 'Skill check · ' + (mastered(m.set) ? m.outfit : 'Master outfit')
            : m.skill
      btn.disabled = !ok
      btn.dataset.level = id
      btn.className = time ? 'cleared' : ok ? 'next' : ''
      btn.style.setProperty('--ink', m.color)
      btn.innerHTML =
        '<i>' +
        String(order.indexOf(id) + 1).padStart(2, '0') +
        '</i><span>' +
        m.title +
        '<em>' +
        desc +
        '</em></span><small>' +
        (time ? format(time) : ok ? 'Play ›' : 'Locked') +
        '</small>'
      btn.title =
        m.set === 0
          ? m.skill + ' · Four flight sets and a master outfit at ' + gearCourse(m)
          : m.skill +
            ' · ' +
            (earnedGear(m) ? m.name + ' flight set' : 'Flight set') +
            (m.outfit ? ' + ' + (mastered(m.set) ? m.outfit : 'master outfit') : '')
      btn.onclick = () => {
        if (canEnter(id)) enter(id)
      }
      panel.append(btn)
    }
    list.append(panel)
  }
}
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
    worlds
      .map(({ total, token }, i) => {
        const found = accessible(i, counts)
        if (!found)
          return (
            '<article class="undiscovered"><h4>' +
            worldName(i, counts) +
            '</h4><em>Portal locked</em></article>'
          )
        const p = puzzles[i],
          power = types[p.kind]
        return (
          '<article><h4>' +
          worldName(i, counts) +
          '</h4>' +
          meter(token[0].toUpperCase() + token.slice(1) + 's', counts[i], total, '#ff9852') +
          meter(power.name, p.count, p.total, power.color) +
          '<em>' +
          (p.count === p.total ? 'Power unlocked' : 'Find the puzzle pieces') +
          '</em></article>'
        )
      })
      .join('') +
    '</div><h3>Levels <span>' +
    medals.filter(earnedGear).length +
    ' / ' +
    order.length +
    ' flight sets</span></h3><div class="seriesStats">' +
    sets
      .map(
        (s, i) =>
          '<article>' +
          meter(s.title, s.ids.filter((id) => best(id)).length, s.ids.length, s.color) +
          '<em>' +
          (mastered(i) || retained(s.reward)
            ? '✓ ' + s.reward + ' unlocked'
            : 'Master outfit locked') +
          '</em></article>',
      )
      .join('') +
    '</div>'
  const next = medals.find((m) => !best(m.id) && canEnter(m.id))
  el.innerHTML +=
    '<div class="nextCourse">' +
    (next ? 'Next up &nbsp; / &nbsp; ' + next.title + ' · ' + next.skill : 'All sets complete') +
    '</div>'
}
