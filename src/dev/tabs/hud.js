import { el, toggleCard } from '../elements.js'
import { SHAPES } from '../shapes.js'

export function renderHud(ui) {
  const { body, render, setStatus, devHud, shapes } = ui
  const cfg = devHud.config
  const positions = [
    ['top-left', 'Top-Left'],
    ['top-right', 'Top-Right'],
    ['bottom-left', 'Bottom-Left'],
    ['bottom-right', 'Bottom-Right'],
  ]

  const masterCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Telemetry Overlay (Dev HUD)' }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Reset HUD Config',
        onclick: () => {
          devHud.resetConfig()
          setStatus('Reset Dev HUD settings to defaults')
          render()
        },
      }),
    ]),
    el('div', { class: 'dtToggleGrid' }, [
      toggleCard({
        title: 'Show Dev HUD Overlay',
        hint: 'Displays live telemetry on screen while playing (persists across reloads).',
        checked: cfg.enabled,
        onChange: (v) => {
          devHud.updateConfig({ enabled: v })
          setStatus('Dev HUD ' + (v ? 'enabled' : 'hidden'))
          render()
        },
      }),
      toggleCard({
        title: 'Compact Layout',
        hint: 'Tighter spacing and smaller font for narrow or mobile screens.',
        checked: cfg.compact,
        onChange: (v) => {
          devHud.updateConfig({ compact: v })
          setStatus('Dev HUD compact mode ' + (v ? 'on' : 'off'))
          render()
        },
      }),
    ]),
    el('div', { class: 'dtField', style: { marginBottom: 0 } }, [
      el('label', { text: 'Screen Position' }),
      el(
        'div',
        { class: 'dtBtnRow' },
        positions.map(([id, label]) =>
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            'aria-pressed': String(cfg.position === id),
            text: label,
            onclick: () => {
              devHud.updateConfig({ position: id })
              setStatus('Dev HUD moved to ' + label)
              render()
            },
          }),
        ),
      ),
    ]),
  ])

  const metrics = [
    ['fps', 'FPS & Frame Time', 'Smoothed frames per second, frame ms, and active time scale.'],
    [
      'coords',
      'Coordinates & Facing',
      'Runner X, Y, Z position plus camera Yaw and Pitch degrees.',
    ],
    ['velocity', 'Velocity & Speed', 'Horizontal speed (m/s) and raw [Vx, Vy, Vz] vector.'],
    [
      'state',
      'Movement State & Clearance',
      'Ground/Air/Flight/Wall/Surf state, altitude clearance, world/level, and Flow chain.',
    ],
    [
      'flow',
      'Flow & Power Stack',
      'Flow points, slot capacity, queued power stack, and active Super Run timer.',
    ],
    [
      'progress',
      'World / Course Progress',
      'Current collectible total, jigsaw count, or course timer & checkpoints.',
    ],
    ['camera', 'Camera', 'Field of view, distance from you and position.'],
    [
      'overrides',
      'Active Tuning Badges',
      'Shows pill badges whenever any powerup, Flow, or physics override is active.',
    ],
  ]

  const metricsCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Displayed Metrics' }),
      el('span', { class: 'dtCardSub', text: 'Choose exactly what appears on screen' }),
    ]),
    el(
      'div',
      { class: 'dtToggleGrid', style: { marginBottom: 0 } },
      metrics.map(([key, title, hint]) =>
        toggleCard({
          title,
          hint,
          checked: !!cfg[key],
          onChange: (v) => {
            devHud.updateConfig({ [key]: v })
            setStatus(title + (v ? ' added to Dev HUD' : ' hidden from Dev HUD'))
            render()
          },
        }),
      ),
    ),
  ])

  const shapesCard = el('div', { class: 'dtCard' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Hidden shapes' }),
      el('span', { class: 'dtCardSub', text: 'Press B in play to show or hide' }),
    ]),
    el(
      'div',
      { class: 'dtToggleGrid', style: { marginBottom: 0 } },
      SHAPES.map(([key, title, hint]) =>
        toggleCard({
          title,
          hint,
          checked: shapes.config[key],
          onChange: (on) => {
            shapes.set({ [key]: on })
            setStatus(title + (on ? ' showing' : ' hidden'))
            render()
          },
        }),
      ),
    ),
    el('p', {
      class: 'dtNote',
      text: 'The white box is you. The ground, water and lava are surfaces, not boxes, so they aren’t outlined.',
    }),
  ])

  body.replaceChildren(el('div', { class: 'dtStack' }, [shapesCard, masterCard, metricsCard]))
}
