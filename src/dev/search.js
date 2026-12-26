import { courseInfo, order } from '../levels/campaign.js'
import { worlds } from '../worlds/shared/portal.js'
import { CONTROLS } from './controls.js'
import { button, el, settingCard } from './elements.js'
import { PRESETS } from './presets.js'
import { gearCard, gearIds, gearWords } from './tabs/gear.js'
import { badgeKinds, badgeRow, badgeWords } from './tabs/powers.js'
import { presetCard } from './tabs/presets.js'

const LIMIT = 8
// Things people look for that are only part of a tab.
const PAGES = [
  ['collectibles', 'Collectibles', 'rings coins slices portal unlock flight gear areas'],
  [
    'campaign',
    'Campaign & Jigsaws',
    'puzzle pieces power slots level times lessons intro tours auto-run',
  ],
  ['cosmetics', 'Cosmetics', 'outfits looks wingsuit glider pattern wardrobe'],
  ['raw', 'Raw Save', 'json copy paste export import wipe reset records'],
  ['gear', 'Gear', 'equipment unlock lock paraglider glider wingsuit crate'],
  ['warp', 'Warp & Teleport', 'coordinates position checkpoint portal collectible world'],
  [
    'powerups',
    'Powers & Flow',
    'super jump dash run fill flow beacons add power stack badge level tier double hold bank',
  ],
  [
    'camera',
    'Camera',
    'fov field of view first person free fly noclip screenshot picture hide hud angle zoom',
  ],
  [
    'hud',
    'HUD & Shapes',
    'dev hud fps speed velocity coordinates overlay telemetry collision boxes hitboxes edge jump zones pickup ranges gates',
  ],
]

// One box for settings, gear, badges, presets, places, levels and tabs.
export function renderSearch(ui, query) {
  const words = query.toLowerCase().split(/\s+/)
  const matches = (...text) => {
    const all = text.join(' ').toLowerCase()
    return words.every((word) => all.includes(word))
  }
  const { warp, play } = ui
  const row = (title, sub, action, go) =>
    el('div', { class: 'dtResult' }, [
      el('div', {}, [el('b', { text: title }), el('small', { text: sub })]),
      button(action, 'sm primary', go, { 'aria-label': action + ' ' + title }),
    ])

  const settings = CONTROLS.filter((c) => matches(c.label, c.hint, c.section, c.words || ''))
  const gear = gearIds.filter((id) => matches(gearWords(id)))
  const badges = badgeKinds.filter((kind) => matches(badgeWords(kind)))
  const presets = PRESETS.filter((p) => matches(p.name, p.summary, ...p.tags))
  const places = warp.landmarks
    .flatMap((areas, world) => areas.map(({ name }, index) => ({ name, world, index })))
    .filter((p) => matches(p.name, worlds[p.world].name))
  const levels = order.filter((id, i) => matches(courseInfo(id).title, courseInfo(id).skill, i + 1))
  const pages = PAGES.filter(([, label, words]) => matches(label, words))

  const groups = [
    ['Settings', 'dtTweakGrid', settings, (c) => settingCard(ui, c)],
    ['Gear', 'dtTweakGrid', gear, (id) => gearCard(ui, id)],
    ['Badge levels', 'dtStack', badges, (kind) => badgeRow(ui, kind)],
    [
      'Places',
      'dtTweakGrid',
      places,
      ({ name, world, index }) =>
        row(name, worlds[world].name, 'Go', () =>
          play(
            () => warp.toLandmark(world, index),
            'Landed safely at ' + name,
            'No safe landing spot at ' + name,
          ),
        ),
    ],
    [
      'Levels',
      'dtTweakGrid',
      levels,
      (id) => {
        const { title, skill } = courseInfo(id)
        const name = order.indexOf(id) + 1 + ' · ' + title
        return row(name, skill, 'Play', () => play(() => warp.toLevel(id), 'Started ' + title))
      },
    ],
    ['Presets', 'dtPresetGrid', presets, (p) => presetCard(ui, p)],
    [
      'Tabs',
      'dtTweakGrid',
      pages,
      ([id, label, sub]) => row(label, sub, 'Open', () => ui.show(id)),
    ],
  ].filter(([, , found]) => found.length)

  ui.body.replaceChildren(
    groups.length
      ? el(
          'div',
          { class: 'dtStack' },
          groups.map(([title, grid, found, draw]) =>
            el('div', {}, [
              el('h3', {
                class: 'dtResultHead',
                text:
                  title + (found.length > LIMIT ? ' · first ' + LIMIT + ' of ' + found.length : ''),
              }),
              el('div', { class: grid }, found.slice(0, LIMIT).map(draw)),
            ]),
          ),
        )
      : el('p', { class: 'dtEmpty', text: 'Nothing matches “' + query + '”.' }),
  )
}
