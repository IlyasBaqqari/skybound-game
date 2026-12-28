import { node } from '../dom.js'

// What lies around the world: the ground itself, the sea, clouds, open sky or a dark void.
// The same controls appear wherever you would look for them, and always agree.
const kinds = {
  land: ['Land', 'The ground runs flat to the edge.'],
  sea: ['Sea', 'The ground slopes under the water all the way round.'],
  clouds: [
    'Clouds',
    'The ground sinks into clouds. Anyone who falls in goes back to where they stood.',
  ],
  sky: ['Sky', 'Nothing but open sky below. Anyone who falls goes back to where they stood.'],
  void: ['Void', 'Darkness below. Anyone who falls goes back to where they stood.'],
}
export const aroundOf = ({ ground }) =>
  ground.sea !== null ? 'sea' : (ground.below?.kind ?? 'land')
// How far under the ground each one usually lies.
const depth = { sea: 9, clouds: 22, sky: 60, void: 60 }
export function setAround(draft, kind, at) {
  const { ground } = draft.world,
    level = at ?? ground.height - depth[kind]
  ground.sea = kind === 'sea' ? level : null
  ground.below = ['land', 'sea'].includes(kind) ? null : { kind, at: level }
  if (kind === 'land') ground.open = false
}

export function createSurroundings(hosts, { getDraft, edit }) {
  const all = hosts.map((host) => {
    const buttons = Object.entries(kinds).map(([kind, [name, title]]) => {
      const b = node('button', { textContent: name, title })
      b.dataset.around = kind
      b.onclick = () => {
        const draft = getDraft()
        if (!draft.world || aroundOf(draft.world) === kind) return
        edit(() => {
          const bare = !draft.land?.layers.some((o) => !o.hidden)
          setAround(draft, kind)
          // Flat ground hides whatever is below it, so take it away until there is a landscape.
          if (draft.world.ground.below && bare) draft.world.ground.open = true
        })
      }
      return b
    })
    const out = node('output'),
      level = node('input', { type: 'range', min: -100, max: 100, step: 0.5 }),
      slide = node('label', { className: 'slide' }, node('span', {}, node('i'), out), level),
      bare = node('input', { type: 'checkbox' }),
      check = node(
        'label',
        { className: 'check' },
        node('span', { textContent: 'No ground' }),
        bare,
      ),
      note = node('p', { className: 'note' }),
      title = slide.querySelector('i')
    level.dataset.level = 1
    bare.dataset.bare = 1
    const write = () => {
      const { ground } = getDraft().world
      if (ground.sea !== null) ground.sea = +level.value
      else if (ground.below) ground.below.at = +level.value
      out.textContent = level.value + ' m'
    }
    level.oninput = () => edit(write, true)
    level.onchange = () => edit(write)
    bare.onchange = () => edit(() => (getDraft().world.ground.open = bare.checked))
    host.replaceChildren(
      node('div', { className: 'segmented tight' }, ...buttons),
      slide,
      check,
      note,
    )
    return function render() {
      const { world } = getDraft()
      host.hidden = !world
      if (!world) return
      const kind = aroundOf(world),
        { ground } = world
      for (const b of buttons) b.classList.toggle('on', b.dataset.around === kind)
      slide.hidden = check.hidden = kind === 'land'
      title.textContent =
        kind === 'sea' ? 'Sea level' : kind === 'clouds' ? 'Cloud height' : 'Depth'
      level.value = ground.sea ?? ground.below?.at ?? 0
      out.textContent = level.value + ' m'
      bare.checked = ground.open
      note.textContent = !ground.open
        ? ''
        : kind === 'sea'
          ? 'Only sea, with whatever you place in it.'
          : 'No ground at all. Add sky islands or platforms to stand on.'
    }
  })
  return () => all.forEach((render) => render())
}
