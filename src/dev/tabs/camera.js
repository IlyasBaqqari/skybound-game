import { VIEWS } from '../camera.js'
import { inSection } from '../controls.js'
import { button, el, sectionBar, settingsCard, toggleCard } from '../elements.js'

const key = (name) => el('kbd', { class: 'dtKey', text: name })

export function renderCamera(ui) {
  const { body, render, setStatus, view } = ui
  const viewCard = el('div', { class: 'dtCard', 'data-section': 'Views' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Views' }),
      el('span', { class: 'dtCardSub' }, ['Next view ', key('V')]),
    ]),
    el(
      'div',
      { class: 'dtBtnRow' },
      VIEWS.map(([id, label]) =>
        button(
          label,
          'sm',
          () => {
            view.setView(id)
            setStatus('View set to ' + label)
            render()
          },
          { 'aria-pressed': String(view.view === id) },
        ),
      ),
    ),
    el('p', {
      class: 'dtNote',
      text: 'You can play in any view. Movement still follows the way you face.',
    }),
  ])
  const freeCard = el('div', { class: 'dtCard', 'data-section': 'Free camera' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Free camera' }),
      el('span', { class: 'dtCardSub' }, ['On or off ', key('F')]),
    ]),
    el('div', { class: 'dtBtnRow' }, [
      view.free.on
        ? button('Stop Flying', 'sm', () => ui.flyCamera(false))
        : button('Fly the Camera', 'sm primary', () => ui.flyCamera(true)),
      button('Move Runner Here', 'sm mint', ui.landHere, { disabled: !view.free.on }),
    ]),
    el('p', {
      class: 'dtNote',
      text: 'Freezes the game while you look around. Drag to look, W A S D or the stick to move, E and Q for up and down, Shift to go faster, scroll to change speed. G moves the runner to safe ground where you are.',
    }),
  ])
  const pictureCard = el('div', { class: 'dtCard', 'data-section': 'Pictures' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Pictures' }),
      button('Save Picture', 'sm mint', ui.savePicture, { title: 'Press P in play' }),
    ]),
    el('div', { class: 'dtToggleGrid', style: { marginBottom: 0 } }, [
      toggleCard({
        title: 'Hide the HUD',
        hint: 'A clear screen for recording. Press H in play.',
        checked: view.clean,
        onChange: (on) => {
          view.setClean(on)
          setStatus(on ? 'HUD hidden in play' : 'HUD showing')
          render()
        },
      }),
    ]),
    el('p', {
      class: 'dtNote',
      text: 'Pictures never include the HUD. Press P in play to save one from the view on screen.',
    }),
  ])
  body.replaceChildren(
    sectionBar(['Camera', 'Views', 'Free camera', 'Pictures']),
    el('div', { class: 'dtStack' }, [
      settingsCard(ui, 'Camera', inSection('Camera')),
      viewCard,
      freeCard,
      pictureCard,
    ]),
  )
}
