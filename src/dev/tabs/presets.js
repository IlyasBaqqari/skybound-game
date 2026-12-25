import { el } from '../elements.js'
import { PRESET_CATEGORIES, PRESETS } from '../presets.js'

let filter = 'all',
  query = ''

export function renderPresets(ui) {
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
          renderPresets(ui)
        },
      }),
    ),
  )
  const search = el('input', {
    class: 'dtSearch',
    type: 'search',
    placeholder: 'Filter presets...',
    value: query,
    oninput: (e) => {
      query = e.target.value
      renderCards(ui, grid)
    },
  })
  const toolbar = el('div', { class: 'dtToolbar' }, [filterBar, search])
  const grid = el('div', { class: 'dtPresetGrid' })
  renderCards(ui, grid)
  ui.body.replaceChildren(toolbar, grid)
}

function renderCards(ui, grid) {
  const q = query.trim().toLowerCase()
  const list = PRESETS.filter((p) => {
    if (filter !== 'all' && p.category !== filter) return false
    if (!q) return true
    return (
      p.name.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q))
    )
  })
  grid.replaceChildren(
    ...list.map((preset) => {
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
    }),
  )
}
