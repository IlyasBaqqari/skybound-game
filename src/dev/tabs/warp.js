import { names, order } from '../../levels/campaign.js'
import { worlds } from '../../worlds/registry.js'
import { el } from '../elements.js'

const button = (text, onclick, style = 'sm mint', disabled = false) =>
  el('button', { class: 'dtBtn ' + style, type: 'button', text, disabled, onclick })
const card = (title, sub, children) =>
  el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: title }),
      el('span', { class: 'dtCardSub', text: sub }),
    ]),
    ...children,
  ])
const field = (text, child) => el('div', { class: 'dtField' }, [el('label', { text }), child])
const row = (children) => el('div', { class: 'dtBtnRow' }, children)

function worldCard({ play, warp }, { mode, world }) {
  const inLevel = !!mode
  const { landmarks } = warp
  const select = el(
    'select',
    { class: 'dtSelect', 'aria-label': 'Landmark' },
    worlds.map((w, i) =>
      el(
        'optgroup',
        { label: w.name },
        landmarks[i].map((area, n) => el('option', { value: i + ':' + n, text: area.name })),
      ),
    ),
  )
  if (landmarks[world].length) select.value = world + ':0'
  const goToLandmark = () => {
    const [w, n] = select.value.split(':').map(Number)
    const { name } = landmarks[w][n]
    play(() => warp.toLandmark(w, n), 'Landed safely at ' + name, 'No safe landing spot at ' + name)
  }
  return card('Worlds and places', inLevel ? 'In level: ' + names[mode - 1] : worlds[world].name, [
    field(
      'Open world (ignores portal locks)',
      row(
        worlds.map((w, i) =>
          button(
            w.name,
            () => play(() => warp.toWorld(i), 'Warped to ' + w.name),
            !inLevel && world === i ? 'primary' : '',
          ),
        ),
      ),
    ),
    field(
      'Landmark in any world',
      el('div', { class: 'dtRow' }, [select, button('Go', goToLandmark, 'sm primary')]),
    ),
    field(
      'Nearby',
      row([
        button(
          'Near World Portal',
          () => play(warp.toPortal, 'Beside the world portal', 'No safe spot by the portal'),
          'sm mint',
          inLevel,
        ),
        button('Next Collectible', () =>
          play(warp.toCollectible, 'Beside the next collectible', 'No collectibles left here'),
        ),
        button(
          'Next Puzzle Piece',
          () => play(warp.toPiece, 'Beside the next puzzle piece', 'No puzzle pieces left here'),
          'sm mint',
          inLevel,
        ),
      ]),
    ),
  ])
}

function levelCard({ play, warp }, { mode }) {
  const select = el(
    'select',
    { class: 'dtSelect', 'aria-label': 'Level' },
    order.map((id, i) =>
      el('option', { value: id, text: String(i + 1).padStart(2, '0') + ' · ' + names[id - 1] }),
    ),
  )
  if (mode) select.value = mode
  const start = () => {
    const id = Number(select.value)
    play(() => warp.toLevel(id), 'Started ' + names[id - 1])
  }
  const checks = warp.checkpoints()
  return card('Levels', mode ? names[mode - 1] : 'Not in a level', [
    field(
      'Start any level (ignores locks)',
      el('div', { class: 'dtRow' }, [select, button('Start', start, 'sm primary')]),
    ),
    !!mode &&
      field(
        'Checkpoint in this level',
        row(
          ['Start', ...checks.map((_, i) => String(i + 1))].map((text, i) =>
            button(text, () => play(() => warp.toCheckpoint(i), 'At checkpoint ' + text), 'sm'),
          ),
        ),
      ),
    el('p', {
      class: 'dtNote',
      text: 'Finishing from a checkpoint still records a best time in your test save.',
    }),
  ])
}

function coordCard({ play, warp, setStatus }, { pos }) {
  const input = (axis, value) =>
    el('input', {
      class: 'dtCoordInput',
      type: 'number',
      placeholder: axis === 'Y' ? 'Y (auto)' : axis,
      value,
      'aria-label': axis + ' coordinate',
    })
  const x = input('X', Math.round(pos.x)),
    y = input('Y', ''),
    z = input('Z', Math.round(pos.z))
  const read = ({ value }) => (value === '' ? NaN : Number(value))
  const here = [pos.x, pos.y, pos.z].map((n) => n.toFixed(1)).join(', ')
  return card('Exact coordinates', 'Current: ' + here, [
    field(
      'Leave Y empty to land on safe ground',
      el('div', { class: 'dtCoordRow' }, [
        x,
        y,
        z,
        button(
          'Warp',
          () =>
            play(() => warp.toCoords(read(x), read(y), read(z)), 'Warped', 'Enter both X and Z'),
          'primary',
        ),
      ]),
    ),
    row([
      button(
        'Copy Current Coords',
        async () => {
          try {
            await navigator.clipboard.writeText(here)
            setStatus('Copied ' + here)
          } catch {
            setStatus('Current coordinates: ' + here)
          }
        },
        'sm',
      ),
    ]),
  ])
}

export function renderWarp(ui, snap) {
  ui.body.replaceChildren(
    el('div', { class: 'dtStack' }, [
      worldCard(ui, snap),
      levelCard(ui, snap),
      coordCard(ui, snap),
    ]),
  )
}
