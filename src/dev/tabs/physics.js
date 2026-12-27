import { inSection } from '../controls.js'
import { el, sectionBar, settingsCard } from '../elements.js'

const SECTIONS = ['Movement', 'Sliding', 'Flight', 'World']

export function renderPhysics(ui) {
  ui.body.replaceChildren(
    sectionBar(SECTIONS),
    el(
      'div',
      { class: 'dtStack' },
      SECTIONS.map((name) => settingsCard(ui, name, inSection(name))),
    ),
  )
}
