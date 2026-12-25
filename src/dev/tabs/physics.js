import { el } from '../elements.js'
import { switches } from '../switches.js'

export const physicsSwitches = [
  'timeScale',
  'noCrash',
  'noLavaBurn',
  'speedScale',
  'gravityScale',
  'jumpPowerScale',
  'wallRunDurationScale',
  'pickupRadiusScale',
  'anyAltitudeFlight',
  'flightSpeedScale',
  'flightSinkScale',
]

export function renderPhysics(ui) {
  const { body, render, setStatus } = ui
  const simCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Simulation & Safety' }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Reset All Physics',
        disabled: switches.changed(physicsSwitches) === 0,
        onclick: () => {
          switches.reset(physicsSwitches)
          setStatus('Reset physics & player tuning to defaults')
          render()
        },
      }),
    ]),
    el('div', { class: 'dtToggleGrid' }, [
      ui.toggle({
        key: 'noCrash',
        title: 'No Fall / Impact Crash',
        hint: 'Disables hard-fall ragdolls and wingsuit ground crashes.',
      }),
      ui.toggle({
        key: 'noLavaBurn',
        title: 'No Lava Burn',
        hint: 'Prevents volcanic burn respawns in Mt Brasa & Ember Vault.',
      }),
    ]),
    el('div', { class: 'dtTweakGrid' }, [
      ui.slider({
        key: 'timeScale',
        label: 'Simulation Time Scale',
        hint: 'Slow-motion (0.2x) or fast-forward (2x) physics step',
        min: 0.2,
        max: 2,
        step: 0.1,
        accent: '#ff9852',
      }),
      ui.slider({
        key: 'pickupRadiusScale',
        label: 'Collectible Magnet Radius',
        hint: 'Scales ring/coin/slice pickup distance (base 2.25/2.85 m)',
        min: 0.5,
        max: 4,
        step: 0.25,
        accent: '#ffda1f',
      }),
    ]),
  ])

  const moveCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Base Locomotion & Gravity' }),
      el('span', { class: 'dtCardSub', text: 'Walk 9 · Sprint 15 m/s · Gravity 24 m/s²' }),
    ]),
    el('div', { class: 'dtTweakGrid' }, [
      ui.slider({
        key: 'speedScale',
        label: 'Run & Sprint Speed',
        hint: 'Scales walk, jog, and sprint target speeds',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#60f3cb',
      }),
      ui.slider({
        key: 'gravityScale',
        label: 'Gravity Scale',
        hint: 'Lower for moon-jumps; higher for snappy drops',
        min: 0.25,
        max: 2,
        step: 0.05,
        accent: '#60f3cb',
      }),
      ui.slider({
        key: 'jumpPowerScale',
        label: 'Normal Jump Height',
        hint: 'Scales ground & edge jump vertical launch velocity',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#60f3cb',
      }),
      ui.slider({
        key: 'wallRunDurationScale',
        label: 'Wall-Run Duration',
        hint: 'Base max wall-run time 1.3s',
        min: 0.5,
        max: 3,
        step: 0.1,
        accent: '#60f3cb',
      }),
    ]),
  ])

  const flightCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Wingsuit & Glider' }),
      el('span', { class: 'dtCardSub', text: 'Default min clearance 10 m' }),
    ]),
    el('div', { class: 'dtToggleGrid' }, [
      ui.toggle({
        key: 'anyAltitudeFlight',
        title: 'Deploy Flight at Any Altitude',
        hint: 'Removes the 10 m minimum clearance for Wingsuit (E) & Glider (Q).',
      }),
    ]),
    el('div', { class: 'dtTweakGrid' }, [
      ui.slider({
        key: 'flightSpeedScale',
        label: 'Flight Horizontal Speed',
        hint: 'Scales wingsuit (25 m/s) and glider speed',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#79caff',
      }),
      ui.slider({
        key: 'flightSinkScale',
        label: 'Flight Sink Rate',
        hint: 'Lower values glide farther and lose less altitude',
        min: 0.2,
        max: 2,
        step: 0.1,
        accent: '#79caff',
      }),
    ]),
  ])

  body.replaceChildren(el('div', { class: 'dtStack' }, [simCard, moveCard, flightCard]))
}
