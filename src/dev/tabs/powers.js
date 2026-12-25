import { mechanics } from '../../core/mechanics.js'
import { types } from '../../player/abilities.js'
import { el } from '../elements.js'
import { switches } from '../switches.js'

const POWER_KEYS = [
  'infinitePowers',
  'infiniteSurf',
  'surfDuration',
  'surfSpeedScale',
  'surfDrainScale',
  'jumpChargeScale',
  'jumpHeightScale',
  'dashChargeScale',
  'dashDistanceScale',
]
const FLOW_KEYS = [
  'alwaysFullFlow',
  'flowAlwaysEnabled',
  'flowMax',
  'flowGainScale',
  'flowBoltGain',
  'chainWindowScale',
  'extraSlots',
]
export const powerSwitches = [...POWER_KEYS, ...FLOW_KEYS]

export function renderPowers(ui) {
  const { body, render, setStatus, game } = ui
  const { abilities, powerState, session, tide } = game
  const size = mechanics.flow.gaugeSize
  const stackLabel = abilities.stack.length
    ? abilities.stack.map((k) => types[k]?.name || k).join(' → ')
    : 'Empty'

  const liveCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Live Session Powers' }),
      el('span', {
        class: 'dtCardSub',
        text:
          'Flow ' + Math.round(abilities.points * 10) / 10 + '/' + size + ' · Stack: ' + stackLabel,
      }),
    ]),
    el('div', { class: 'dtBtnRow' }, [
      el('button', {
        class: 'dtBtn sm mint',
        type: 'button',
        text: 'Fill Flow (' + size + '/' + size + ')',
        disabled: !abilities.flowEnabled,
        onclick: () => {
          abilities.points = size
          abilities.bankSingle()
          setStatus('Flow meter filled')
          render()
        },
      }),
      ...['jump', 'dash', 'surf'].map((kind) =>
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: '+ ' + types[kind].name,
          disabled: !session.mode && !abilities.capacity,
          onclick: () => {
            abilities.store(kind)
            setStatus('Added ' + types[kind].name + ' to power stack')
            render()
          },
        }),
      ),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Clear Stack',
        onclick: () => {
          abilities.stack.length = abilities.points = powerState.surfTime = 0
          abilities.charge = null
          setStatus('Cleared stored powers & Flow meter')
          render()
        },
      }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Highlight Beacons (10s)',
        disabled: !!session.mode,
        onclick: () => {
          tide.reveal()
          setStatus('Puzzle piece beacons highlighted for 10s')
        },
      }),
    ]),
  ])

  const powerCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Powerup Tuning' }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Reset Powerups',
        disabled: switches.changed(POWER_KEYS) === 0,
        onclick: () => {
          switches.reset(POWER_KEYS)
          setStatus('Reset powerup tuning to defaults')
          render()
        },
      }),
    ]),
    el('div', { class: 'dtToggleGrid' }, [
      ui.toggle({
        key: 'infinitePowers',
        title: 'Infinite Stored Powers',
        hint: 'Firing Jump, Dash, or Run keeps the charge in your stack.',
      }),
      ui.toggle({
        key: 'infiniteSurf',
        title: 'Infinite Super Run',
        hint: 'Active Super Run never drains on flat ground, hills, or ramps.',
      }),
    ]),
    el('div', { class: 'dtTweakGrid' }, [
      ui.slider({
        key: 'surfDuration',
        label: 'Super Run Duration',
        hint: 'Default 20s (scales Tidal Lift proportionally)',
        min: 5,
        max: 60,
        step: 1,
        unit: 's',
        accent: '#ffda1f',
      }),
      ui.slider({
        key: 'surfSpeedScale',
        label: 'Super Run Speed',
        hint: 'Base flat speed 22.5 m/s',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#ffda1f',
      }),
      ui.slider({
        key: 'surfDrainScale',
        label: 'Super Run Drain Rate',
        hint: '0x pauses drain; 2x burns twice as fast',
        min: 0,
        max: 2,
        step: 0.1,
        accent: '#ffda1f',
      }),
      ui.slider({
        key: 'jumpHeightScale',
        label: 'Super Jump Height',
        hint: 'Base range 4.4–35 m',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#3dbaff',
      }),
      ui.slider({
        key: 'jumpChargeScale',
        label: 'Super Jump Charge Time',
        hint: 'Base 1.25s (lower = faster full charge)',
        min: 0.1,
        max: 2,
        step: 0.1,
        accent: '#3dbaff',
      }),
      ui.slider({
        key: 'dashDistanceScale',
        label: 'Super Dash Distance',
        hint: 'Base range 8–30 m',
        min: 0.5,
        max: 2.5,
        step: 0.1,
        accent: '#b875ff',
      }),
      ui.slider({
        key: 'dashChargeScale',
        label: 'Super Dash Charge Time',
        hint: 'Base 0.75s (lower = faster full charge)',
        min: 0.1,
        max: 2,
        step: 0.1,
        accent: '#b875ff',
      }),
    ]),
  ])

  const flowCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Flow Gauge Mechanics' }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Reset Flow',
        disabled: switches.changed(FLOW_KEYS) === 0,
        onclick: () => {
          switches.reset(FLOW_KEYS)
          setStatus('Reset Flow gauge tuning to defaults')
          render()
        },
      }),
    ]),
    el('div', { class: 'dtToggleGrid' }, [
      ui.toggle({
        key: 'alwaysFullFlow',
        title: 'Always Full Flow',
        hint: 'Keeps the Flow meter topped up so you can pick powers anytime.',
      }),
      ui.toggle({
        key: 'flowAlwaysEnabled',
        title: 'Unlock Flow & All 3 Choices',
        hint: 'Enables Flow and 1/2/3 power picking in Playground without solving puzzles.',
      }),
    ]),
    el('div', { class: 'dtTweakGrid' }, [
      ui.slider({
        key: 'flowMax',
        label: 'Flow Meter Max Points',
        hint: 'Points needed to fill Flow (default 12)',
        min: 4,
        max: 24,
        step: 1,
        unit: 'pts',
        accent: '#53f6d8',
      }),
      ui.slider({
        key: 'flowGainScale',
        label: 'Flow Gain Multiplier',
        hint: 'Scales Flow earned from chains & bolts',
        min: 0.25,
        max: 4,
        step: 0.25,
        accent: '#53f6d8',
      }),
      ui.slider({
        key: 'flowBoltGain',
        label: 'Flow Charge Bolt Points',
        hint: 'Base points per green lightning bolt (default 6)',
        min: 1,
        max: 12,
        step: 1,
        unit: 'pts',
        accent: '#53f6d8',
      }),
      ui.slider({
        key: 'chainWindowScale',
        label: 'Jump Chain Grace Window',
        hint: 'Widens or tightens the 180/320 ms chain timing',
        min: 0.5,
        max: 3,
        step: 0.1,
        accent: '#53f6d8',
      }),
      ui.slider({
        key: 'extraSlots',
        label: 'Extra Power Slots',
        hint: 'Adds bonus slots on top of unlocked storage (max 4)',
        min: 0,
        max: 3,
        step: 1,
        unit: 'slots',
        accent: '#53f6d8',
      }),
    ]),
  ])

  body.replaceChildren(el('div', { class: 'dtStack' }, [liveCard, powerCard, flowCard]))
}
