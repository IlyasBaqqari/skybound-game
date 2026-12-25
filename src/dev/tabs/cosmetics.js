import { outfits } from '../../cosmetics/outfits.js'
import { medals } from '../../levels/campaign.js'
import { el } from '../elements.js'

const OUTFIT_GROUPS = [
  ['Highland Park', 0, 5],
  ['Saffron Rift', 5, 10],
  ['Solara Isles', 10, 19],
  ['Campaign Masters', 19, outfits.length],
]
let trying = null

export function renderCosmetics(ui, snap) {
  const { body, render, setStatus, save, game } = ui
  const { collections, avatar, gear: flightGear } = game
  const gearGroups = [
    ['Highland Park', [...collections.areas, collections.trails]],
    ['Saffron Rift', collections.coinAreas],
    ['Solara Isles', collections.sliceAreas],
    ['Campaign Rewards', medals],
  ]
  const patterns = gearGroups.flatMap(([, list]) => list)
  const { look, gear } = trying || snap
  function tryOn(next) {
    trying = { look, gear, ...next }
    avatar.wear(trying.look)
    flightGear.apply(patterns.find((a) => a.name === trying.gear) ?? null, trying.look)
    setStatus('Trying on ' + outfits[trying.look].name + (trying.gear ? ' · ' + trying.gear : ''))
    render()
  }

  const outfitSelect = el(
    'select',
    { class: 'dtSelect', onchange: (e) => tryOn({ look: Number(e.target.value) }) },
    OUTFIT_GROUPS.map(([label, start, end]) =>
      el(
        'optgroup',
        { label },
        outfits.slice(start, end).map((o, i) =>
          el('option', {
            value: start + i,
            text: o.name + (o.cost ? ' (' + o.cost + ')' : ''),
          }),
        ),
      ),
    ),
  )
  outfitSelect.value = look
  const gearSelect = el(
    'select',
    { class: 'dtSelect', onchange: (e) => tryOn({ gear: e.target.value || null }) },
    [
      el('option', { value: '', text: 'Match outfit (Default)' }),
      ...gearGroups.map(([label, list]) =>
        el(
          'optgroup',
          { label },
          list.map((a) => el('option', { value: a.name, text: a.name })),
        ),
      ),
    ],
  )
  gearSelect.value = gear ?? ''

  body.replaceChildren(
    el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Outfits & Flight Gear' }),
        el('span', { class: 'dtCardSub', text: outfits[look]?.name }),
      ]),
      el('div', { class: 'dtTwoCol' }, [
        el('div', { class: 'dtField' }, [el('label', { text: 'Outfit' }), outfitSelect]),
        el('div', { class: 'dtField' }, [
          el('label', { text: 'Wingsuit & Glider Pattern' }),
          gearSelect,
        ]),
      ]),
      el('div', { class: 'dtBtnRow' }, [
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Add to Save Changes',
          onclick: () => {
            save.setCosmetics({ look, gear: gear ?? undefined })
            setStatus('Added to your save changes')
            render()
          },
        }),
      ]),
      el('p', {
        class: 'dtNote',
        text: 'Choices show straight away, even if they are locked, until the world reloads. A saved look only stays on if that save has unlocked it.',
      }),
    ]),
  )
}
