import { button, el } from '../elements.js'
import { PRESET_CATEGORIES, PRESETS } from '../presets.js'

let filter = 'all'

export function renderPresets(ui) {
  const last = PRESETS.find((p) => p.id === ui.lastPreset)
  const filterBar = el(
    'div',
    { class: 'dtFilterBar' },
    PRESET_CATEGORIES.map((cat) =>
      el('button', {
        type: 'button',
        'aria-pressed': String(filter === cat.id),
        text: cat.label,
        onclick: () => {
          filter = cat.id
          ui.render()
        },
      }),
    ),
  )
  ui.body.replaceChildren(
    el('div', { class: 'dtToolbar' }, [
      filterBar,
      last &&
        button('↺ ' + last.name, 'sm mint dtAgain', () => ui.loadPreset(last), {
          title: 'Load your last preset again',
        }),
    ]),
    el(
      'div',
      { class: 'dtPresetGrid' },
      PRESETS.filter((p) => filter === 'all' || p.category === filter).map((p) =>
        presetCard(ui, p),
      ),
    ),
  )
}

export function presetCard(ui, preset) {
  const card = el('article', {
    class: 'dtPresetCard',
    style: { '--ink': preset.accent },
  })
  card.append(
    el('div', { class: 'dtPresetTop' }, [
      el('h3', { text: preset.name }),
      el('span', { class: 'dtPresetBadge', text: preset.badge }),
    ]),
    el('p', { class: 'dtPresetDesc', text: preset.summary }),
    el('div', { class: 'dtPresetFoot' }, [
      ...preset.tags.map((t) => el('span', { class: 'dtTag', text: t })),
      el('button', {
        class: 'dtBtn sm primary',
        type: 'button',
        text: 'Load',
        onclick: () => ui.loadPreset(preset),
      }),
    ]),
  )
  return card
}
