import '../../styles/dev-tools.css'
import { best, courseInfo, medals, names, order, sets } from '../levels/campaign.js'
import { clearLessons, lessonIds, setLessons } from '../levels/lessons.js'
import { outfits } from '../cosmetics/outfits.js'
import { types } from '../player/abilities.js'
import { accessible, worlds } from '../worlds/shared/portal.js'
import { activeTuningOverrides, DEFAULT_TUNING, resetTuning, tuning } from '../core/tuning.js'
import { createDevHud } from './hud.js'
import { PRESET_CATEGORIES, PRESETS } from './presets.js'
import { createDevState } from './state.js'

const NAV_GROUPS = [
  {
    label: 'Testing',
    tabs: [
      { id: 'presets', label: 'Presets' },
      { id: 'warp', label: 'Warp & Teleport' },
    ],
  },
  {
    label: 'Save Data',
    tabs: [
      { id: 'collectibles', label: 'Collectibles' },
      { id: 'campaign', label: 'Campaign & Jigsaws' },
      { id: 'cosmetics', label: 'Cosmetics' },
      { id: 'raw', label: 'Raw Save' },
    ],
  },
  {
    label: 'Tinkering',
    tabs: [
      { id: 'powerups', label: 'Powerups & Flow' },
      { id: 'physics', label: 'Physics & Player' },
      { id: 'hud', label: 'Dev HUD' },
    ],
  },
]

const POWERUP_KEYS = [
  'infinitePowers',
  'infiniteSurf',
  'surfDuration',
  'surfSpeedScale',
  'surfDrainScale',
  'jumpChargeScale',
  'jumpHeightScale',
  'dashChargeScale',
  'dashDistanceScale',
  'alwaysFullFlow',
  'flowAlwaysEnabled',
  'flowMax',
  'flowGainScale',
  'flowBoltGain',
  'chainWindowScale',
  'extraSlots',
]

const PHYSICS_KEYS = [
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

const PHASES = ['welcome', 'training', 'tour', 'explore', 'modes', 'ready']

const MILESTONES = [
  [
    [0, '0'],
    [29, '29 (Seafoam-1)'],
    [30, '30'],
    [79, '79'],
    [80, '80'],
    [149, '149'],
    [150, '150'],
    [199, '199 (Portal-1)'],
    [200, '200 (Portal)'],
    [299, '299'],
    [300, '300 (All)'],
  ],
  [
    [0, '0'],
    [29, '29 (Hibiscus-1)'],
    [30, '30'],
    [79, '79'],
    [80, '80'],
    [149, '149'],
    [150, '150'],
    [199, '199 (Portal-1)'],
    [200, '200 (Portal)'],
    [299, '299'],
    [300, '300 (All)'],
  ],
  [
    [0, '0'],
    [49, '49'],
    [50, '50'],
    [149, '149'],
    [199, '199'],
    [299, '299'],
    [349, '349 (Ring-1)'],
    [350, '350'],
    [449, '449 (Slot-1)'],
    [450, '450 (Slot 3)'],
    [499, '499'],
    [500, '500 (All)'],
  ],
]

const WORLD_ACCENTS = ['#ff9852', '#ffb560', '#27f6db']
const POWER_ACCENTS = ['#3dbaff', '#b875ff', '#ffda1f']

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v
    else if (k === 'text') node.textContent = v
    else if (k === 'html') node.innerHTML = v
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) node.style.setProperty(sk, String(sv))
        else node.style[sk] = sv
      }
    } else if (k.startsWith('on') && typeof v === 'function') node[k] = v
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, String(v))
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child !== null && child !== undefined && child !== false) node.append(child)
  }
  return node
}

function countModified(keys) {
  let n = 0
  for (const k of keys) if (tuning[k] !== DEFAULT_TUNING[k]) n++
  return n
}

export function mountDevTools(ctx) {
  const { $, collections, tide, resume, menu, hud } = ctx
  const dev = createDevState(ctx)
  const devHud = createDevHud(ctx)

  // Floating trigger button positioned above the pause screen card, outside #overlay
  const trigger = el('button', {
    id: 'devToolsTrigger',
    type: 'button',
    hidden: true,
    'aria-haspopup': 'dialog',
    'aria-label': 'Open Developer Tools',
    html:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>' +
      '</svg><span>Dev Tools</span><em>DEV</em>',
  })
  document.body.append(trigger)

  const dialog = el('dialog', {
    id: 'devTools',
    'aria-labelledby': 'dtHeading',
  })
  document.body.append(dialog)

  const head = el('div', { class: 'dtHead' })
  const brand = el('div', { class: 'dtBrand' }, [
    el('span', { class: 'dtBadge', text: 'DEV' }),
    el('h2', { id: 'dtHeading', text: 'Developer Tools' }),
  ])
  const statsBar = el('div', { class: 'dtStats' })
  const closeBtn = el('button', {
    class: 'dtClose',
    type: 'button',
    'aria-label': 'Close Developer Tools',
    html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    onclick: () => dialog.close(),
  })
  head.append(brand, statsBar, closeBtn)

  const sideNav = el('nav', {
    class: 'dtSide',
    role: 'tablist',
    'aria-label': 'Developer tools sections',
  })
  const body = el('div', { class: 'dtBody' })
  const shell = el('div', { class: 'dtShell' }, [sideNav, body])

  const foot = el('div', { class: 'dtFoot' })
  const statusText = el('span', { text: 'Dev mode active — save edits persist to localStorage.' })
  const statusWrap = el('div', { class: 'dtStatus' }, [el('span', { class: 'dtDot' }), statusText])
  const resetTweaksBtn = el('button', {
    class: 'dtBtn danger',
    type: 'button',
    text: 'Reset Tweaks',
    hidden: true,
    onclick: () => {
      resetTuning()
      hud()
      devHud.refresh()
      setStatus('Reset all powerup, Flow, and physics tweaks to defaults')
      render()
    },
  })
  const footActions = el('div', { class: 'dtFootActions' }, [
    resetTweaksBtn,
    el('button', {
      class: 'dtBtn',
      type: 'button',
      text: 'Reload Page',
      title: 'Cold reload to verify localStorage boot behavior',
      onclick: () => location.reload(),
    }),
    el('button', {
      class: 'dtBtn primary',
      type: 'button',
      text: 'Resume Game',
      onclick: () => {
        skipPauseSync = true
        dialog.close()
        resume()
      },
    }),
  ])
  foot.append(statusWrap, footActions)
  dialog.append(head, shell, foot)

  let activeTab = 'presets'
  let presetFilter = 'all'
  let presetQuery = ''
  let wipeArmed = false
  let skipPauseSync = false
  const openAreas = [false, false, false]

  function setStatus(msg) {
    statusText.textContent = msg
  }

  function syncPauseBehind() {
    const overlay = $('overlay')
    if (!overlay || overlay.hidden) return
    const mode = overlay.classList.contains('selecting')
      ? 'levels'
      : overlay.classList.contains('tracking')
        ? 'progress'
        : undefined
    if (mode && !ctx.journey.ready) menu()
    else menu(mode)
  }

  function positionTrigger() {
    const overlay = $('overlay')
    const lessonOpen = $('lesson')?.open
    const visible = overlay && !overlay.hidden && !dialog.open && !lessonOpen
    trigger.hidden = !visible
    if (!visible) return
    const card = overlay.querySelector('section')
    if (!card) return
    const rect = card.getBoundingClientRect()
    const h = trigger.offsetHeight || 40
    const top = Math.max(8, Math.round(rect.top - h - 12))
    const centerX = Math.round(rect.left + rect.width / 2)
    trigger.style.top = top + 'px'
    trigger.style.left = centerX + 'px'
  }

  const overlayEl = $('overlay')
  const overlayCard = overlayEl.querySelector('section')
  new MutationObserver(() => {
    positionTrigger()
    requestAnimationFrame(positionTrigger)
  }).observe(overlayEl, { attributes: true, attributeFilter: ['hidden', 'class'] })
  new ResizeObserver(positionTrigger).observe(overlayCard)
  window.addEventListener('resize', positionTrigger)

  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.code === 'Escape') {
      e.preventDefault()
      dialog.close()
      positionTrigger()
    }
  })
  dialog.addEventListener('close', () => {
    wipeArmed = false
    if (!skipPauseSync) syncPauseBehind()
    skipPauseSync = false
    positionTrigger()
  })

  trigger.onclick = () => openDialog()

  function openDialog() {
    dev.captureHighlandCatalog()
    render()
    dialog.showModal()
    positionTrigger()
    closeBtn.focus()
  }

  function renderStats(snap) {
    const where = snap.mode ? names[snap.mode - 1] : worlds[snap.worldIndex].name
    const modCount = snap.overrides.length
    resetTweaksBtn.hidden = modCount === 0
    const chips = [
      el('span', { class: 'dtChip', html: '<b>' + where + '</b>' }),
      el('span', {
        class: 'dtChip',
        html: 'Rings <span><b>' + snap.counts[0] + '</b>/300</span>',
      }),
      el('span', {
        class: 'dtChip',
        html: 'Coins <span><b>' + snap.counts[1] + '</b>/300</span>',
      }),
      el('span', {
        class: 'dtChip',
        html: 'Slices <span><b>' + snap.counts[2] + '</b>/500</span>',
      }),
      el('span', {
        class: 'dtChip',
        html: 'Slots <span><b>' + snap.capacity + '</b>/3</span>',
      }),
      el('span', {
        class: 'dtChip',
        html: 'Levels <span><b>' + snap.clearedCount + '</b>/' + order.length + '</span>',
      }),
    ]
    if (modCount) {
      chips.push(
        el('span', {
          class: 'dtChip mod',
          text: modCount + (modCount === 1 ? ' Tweak' : ' Tweaks'),
        }),
      )
    }
    statsBar.replaceChildren(...chips)
  }

  function renderNav() {
    const powerMods = countModified(POWERUP_KEYS)
    const physicsMods = countModified(PHYSICS_KEYS)
    const hudOn = devHud.config.enabled

    sideNav.replaceChildren(
      ...NAV_GROUPS.map((group) =>
        el('div', { class: 'dtNavGroup' }, [
          el('div', { class: 'dtNavLabel', text: group.label }),
          ...group.tabs.map((t) => {
            let pill = null
            if (t.id === 'powerups' && powerMods) {
              pill = el('span', { class: 'dtNavPill', text: String(powerMods) })
            } else if (t.id === 'physics' && physicsMods) {
              pill = el('span', { class: 'dtNavPill', text: String(physicsMods) })
            } else if (t.id === 'hud' && hudOn) {
              pill = el('span', { class: 'dtNavPill mint', text: 'ON' })
            }
            return el(
              'button',
              {
                type: 'button',
                role: 'tab',
                'aria-selected': String(activeTab === t.id),
                onclick: () => {
                  activeTab = t.id
                  wipeArmed = false
                  body.scrollTop = 0
                  render()
                },
              },
              [el('span', { text: t.label }), pill],
            )
          }),
        ]),
      ),
    )
  }

  // ---- Helper widgets for Tinkering tabs ----

  function makeToggleCard({ key, title, hint, checked, onChange }) {
    const isOn = checked !== undefined ? checked : !!tuning[key]
    const box = el('input', {
      type: 'checkbox',
      checked: isOn,
      onchange: () => {
        if (onChange) onChange(box.checked)
        else {
          tuning[key] = box.checked
          hud()
          devHud.refresh()
          setStatus(title + (box.checked ? ' enabled' : ' disabled'))
          render()
        }
      },
    })
    return el('label', { class: 'dtToggleCard' + (isOn ? ' on' : '') }, [
      box,
      el('div', {}, [el('b', { text: title }), el('small', { text: hint })]),
    ])
  }

  function makeSliderControl({ key, label, hint, min, max, step, unit = 'x', accent = '#ff7628' }) {
    const val = tuning[key]
    const def = DEFAULT_TUNING[key]
    const modified = val !== def
    const format = (v) =>
      unit === 'x'
        ? Number(v)
            .toFixed(step < 0.1 ? 2 : step < 1 ? 2 : 0)
            .replace(/\.?0+$/, '') + 'x'
        : unit === 's'
          ? v + 's'
          : unit
            ? v + ' ' + unit
            : String(v)

    const valSpan = el('span', { class: 'dtTweakVal', text: format(val) })
    const range = el('input', {
      type: 'range',
      min,
      max,
      step,
      value: val,
      oninput: (e) => {
        const next = Number(e.target.value)
        tuning[key] = next
        valSpan.textContent = format(next)
        hud()
        devHud.refresh()
      },
      onchange: (e) => {
        const next = Number(e.target.value)
        tuning[key] = next
        hud()
        devHud.refresh()
        setStatus(label + ' set to ' + format(next))
        render()
      },
    })
    const resetOne = el('button', {
      class: 'dtBtn sm',
      type: 'button',
      text: 'Reset',
      disabled: !modified,
      onclick: () => {
        tuning[key] = def
        hud()
        devHud.refresh()
        setStatus(label + ' reset to ' + format(def))
        render()
      },
    })

    return el(
      'div',
      { class: 'dtTweakRow' + (modified ? ' modified' : ''), style: { '--ink': accent } },
      [
        el('div', { class: 'dtTweakTop' }, [el('label', { text: label }), valSpan]),
        hint ? el('span', { class: 'dtTweakHint', text: hint }) : null,
        el('div', { class: 'dtTweakCtrl' }, [range, resetOne]),
      ],
    )
  }

  // ---- Tab renderers ----

  function renderPresetsTab() {
    const filterBar = el(
      'div',
      { class: 'dtFilterBar' },
      PRESET_CATEGORIES.map((cat) =>
        el('button', {
          type: 'button',
          'aria-pressed': String(presetFilter === cat.id),
          text: cat.label,
          onclick: () => {
            presetFilter = cat.id
            renderBody(dev.getSnapshot())
          },
        }),
      ),
    )
    const search = el('input', {
      class: 'dtSearch',
      type: 'search',
      placeholder: 'Filter presets...',
      value: presetQuery,
      oninput: (e) => {
        presetQuery = e.target.value
        renderPresetCards(grid)
      },
    })
    const toolbar = el('div', { class: 'dtToolbar' }, [filterBar, search])
    const grid = el('div', { class: 'dtPresetGrid' })
    renderPresetCards(grid)
    body.replaceChildren(toolbar, grid)
  }

  function renderPresetCards(grid) {
    const q = presetQuery.trim().toLowerCase()
    const list = PRESETS.filter((p) => {
      if (presetFilter !== 'all' && p.category !== presetFilter) return false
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
              onclick: () => {
                skipPauseSync = true
                dialog.close()
                dev.applyPreset(preset)
                setStatus('Loaded preset: ' + preset.name)
              },
            }),
          ]),
        )
        return card
      }),
    )
  }

  function renderWarpTab(snap) {
    const worldBtns = worlds.map((w, i) =>
      el('button', {
        class: 'dtBtn' + (!snap.mode && snap.worldIndex === i ? ' primary' : ''),
        type: 'button',
        text: w.name,
        onclick: () => {
          skipPauseSync = true
          dialog.close()
          $('overlay').hidden = true
          dev.jumpToWorld(i)
          setStatus('Warped to ' + w.name)
        },
      }),
    )

    const landmarks = dev.getCurrentWorldLandmarks()
    const landmarkSelect = el(
      'select',
      { class: 'dtSelect', disabled: !!snap.mode || !landmarks.length },
      landmarks.length
        ? landmarks.map((l, idx) => el('option', { value: idx, text: l.name }))
        : [el('option', { value: '', text: 'Enter an open world to teleport to landmarks' })],
    )

    const xIn = el('input', {
      class: 'dtCoordInput',
      type: 'number',
      step: 1,
      placeholder: 'X',
      value: Math.round(snap.pos.x),
      'aria-label': 'X coordinate',
    })
    const yIn = el('input', {
      class: 'dtCoordInput',
      type: 'number',
      step: 1,
      placeholder: 'Y (auto)',
      value: '',
      'aria-label': 'Y coordinate (leave empty for safe ground)',
    })
    const zIn = el('input', {
      class: 'dtCoordInput',
      type: 'number',
      step: 1,
      placeholder: 'Z',
      value: Math.round(snap.pos.z),
      'aria-label': 'Z coordinate',
    })

    const worldCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Open Worlds & Quick Teleports' }),
        el('span', {
          class: 'dtCardSub',
          text: snap.mode ? 'In Level: ' + names[snap.mode - 1] : worlds[snap.worldIndex].name,
        }),
      ]),
      el('div', { class: 'dtField' }, [
        el('label', { text: 'Jump to Open World (bypasses portal lock)' }),
        el('div', { class: 'dtBtnRow' }, worldBtns),
      ]),
      el('div', { class: 'dtField' }, [
        el('label', { text: 'Safe Quick Teleports (validated against lava, water & walls)' }),
        el('div', { class: 'dtBtnRow' }, [
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'Near World Portal',
            disabled: !!snap.mode,
            onclick: () => {
              skipPauseSync = true
              dialog.close()
              $('overlay').hidden = true
              dev.teleportToPortal()
              setStatus('Teleported beside the world portal')
            },
          }),
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'Next Collectible',
            onclick: () => {
              skipPauseSync = true
              dialog.close()
              $('overlay').hidden = true
              const ok = dev.teleportToNearestCollectible()
              setStatus(
                ok ? 'Teleported next to nearest collectible' : 'No remaining collectibles here',
              )
            },
          }),
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'Next Puzzle Piece',
            disabled: !!snap.mode,
            onclick: () => {
              skipPauseSync = true
              dialog.close()
              $('overlay').hidden = true
              const ok = dev.teleportToNearestPuzzlePiece()
              setStatus(
                ok
                  ? 'Teleported next to nearest puzzle piece'
                  : 'No uncollected puzzle pieces in this world',
              )
            },
          }),
        ]),
      ]),
      el('div', { class: 'dtField', style: { marginBottom: 0 } }, [
        el('label', { text: 'Teleport to Landmark' }),
        el('div', { class: 'dtRow' }, [
          landmarkSelect,
          el('button', {
            class: 'dtBtn sm primary',
            type: 'button',
            text: 'Go',
            disabled: !!snap.mode || !landmarks.length,
            onclick: () => {
              const target = landmarks[Number(landmarkSelect.value)]
              if (!target) return
              skipPauseSync = true
              dialog.close()
              $('overlay').hidden = true
              const ok = dev.teleportToLandmark(target)
              setStatus(
                ok
                  ? 'Teleported safely to ' + target.name
                  : 'No safe landing spot found for ' + target.name,
              )
            },
          }),
        ]),
      ]),
    ])

    const coordCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Exact Coordinates' }),
        el('span', {
          class: 'dtCardSub',
          text:
            'Current: ' +
            snap.pos.x.toFixed(1) +
            ', ' +
            snap.pos.y.toFixed(1) +
            ', ' +
            snap.pos.z.toFixed(1),
        }),
      ]),
      el('div', { class: 'dtField' }, [
        el('label', { text: 'Teleport to X / Y / Z (leave Y blank to snap to safe ground)' }),
        el('div', { class: 'dtCoordRow' }, [
          xIn,
          yIn,
          zIn,
          el('button', {
            class: 'dtBtn primary',
            type: 'button',
            text: 'Warp',
            onclick: () => {
              skipPauseSync = true
              dialog.close()
              $('overlay').hidden = true
              dev.teleportToCoords(xIn.value, yIn.value, zIn.value)
              setStatus(
                'Warped to (' + xIn.value + ', ' + (yIn.value || 'auto') + ', ' + zIn.value + ')',
              )
            },
          }),
        ]),
      ]),
      el('div', { class: 'dtBtnRow' }, [
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Copy Current Coords',
          onclick: async () => {
            const text =
              snap.pos.x.toFixed(2) + ', ' + snap.pos.y.toFixed(2) + ', ' + snap.pos.z.toFixed(2)
            try {
              await navigator.clipboard.writeText(text)
              setStatus('Copied coordinates: ' + text)
            } catch {
              setStatus('Current coordinates: ' + text)
            }
          },
        }),
      ]),
      el('p', {
        class: 'dtNote',
        text: 'Landmark and collectible teleports check lava zones (Mt Brasa / Ember Vault), deep water, terrain slope, and platform geometry so you always land on solid ground.',
      }),
    ])

    body.replaceChildren(el('div', { class: 'dtStack' }, [worldCard, coordCard]))
  }

  function renderCollectiblesTab(snap) {
    const stack = el('div', { class: 'dtStack' })
    worlds.forEach((world, worldIndex) => {
      const count = snap.counts[worldIndex]
      const max = world.total
      const accent = WORLD_ACCENTS[worldIndex]
      const tokenPlural = world.token + 's'
      const portalReady = accessible(worldIndex + 1, snap.counts)
      const statusLabel =
        worldIndex < 2
          ? count >= world.goal
            ? 'Portal unlocked'
            : world.goal - count + ' to portal'
          : count >= 450
            ? 'Bonus slot unlocked'
            : count >= world.goal
              ? 450 - count + ' to bonus slot'
              : world.goal - count + ' to outer ring'

      const card = el('div', { class: 'dtCard', style: { '--ink': accent } })
      card.append(
        el('div', { class: 'dtCardHead' }, [
          el('h3', { text: world.name + ' · ' + tokenPlural }),
          el('span', {
            class: 'dtCardSub',
            text:
              count +
              ' / ' +
              max +
              ' · ' +
              statusLabel +
              (worldIndex < 2 && portalReady ? ' ✓' : ''),
          }),
        ]),
      )

      const range = el('input', {
        type: 'range',
        min: 0,
        max,
        value: count,
        oninput: (e) => {
          num.value = e.target.value
        },
        onchange: (e) => {
          dev.setWorldCollectibleCount(worldIndex, Number(e.target.value))
          setStatus(world.name + ' ' + tokenPlural + ' set to ' + e.target.value)
          render()
        },
      })
      const num = el('input', {
        class: 'dtNumInput',
        type: 'number',
        min: 0,
        max,
        value: count,
        onchange: (e) => {
          const val = Math.max(0, Math.min(max, Number(e.target.value) || 0))
          dev.setWorldCollectibleCount(worldIndex, val)
          setStatus(world.name + ' ' + tokenPlural + ' set to ' + val)
          render()
        },
      })
      card.append(
        el('div', { class: 'dtSliderRow' }, [
          range,
          num,
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: '0',
            onclick: () => {
              dev.setWorldCollectibleCount(worldIndex, 0)
              setStatus('Cleared ' + world.name + ' ' + tokenPlural)
              render()
            },
          }),
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'Max',
            onclick: () => {
              dev.setWorldCollectibleCount(worldIndex, max)
              setStatus('Maxed ' + world.name + ' ' + tokenPlural + ' (' + max + ')')
              render()
            },
          }),
        ]),
        el(
          'div',
          { class: 'dtMilestones' },
          MILESTONES[worldIndex].map(([value, label]) =>
            el('button', {
              type: 'button',
              class: count === value ? 'hit' : '',
              text: label,
              onclick: () => {
                dev.setWorldCollectibleCount(worldIndex, value)
                setStatus(world.name + ' ' + tokenPlural + ' set to ' + value)
                render()
              },
            }),
          ),
        ),
      )

      const areaStats = dev.getWorldAreaStats(worldIndex)
      const details = el('details', { class: 'dtAreasToggle', open: openAreas[worldIndex] })
      details.ontoggle = () => {
        openAreas[worldIndex] = details.open
      }
      const completedSets = areaStats
        ? areaStats.filter((a) => a.total > 0 && a.found === a.total).length
        : 0
      details.append(
        el('summary', {
          text: areaStats
            ? 'Flight gear areas (' + completedSets + ' / ' + areaStats.length + ' sets complete)'
            : 'Flight gear areas (scan Highland Park to edit per area)',
        }),
      )

      if (!areaStats) {
        details.append(
          el('div', { class: 'dtBtnRow', style: { marginTop: '10px' } }, [
            el('button', {
              class: 'dtBtn sm mint',
              type: 'button',
              text: 'Scan Highland Park Areas',
              onclick: () => {
                dev.ensureHighlandCatalog({ restoreScene: true })
                openAreas[0] = true
                setStatus('Scanned all 15 Highland Park ring areas')
                render()
              },
            }),
          ]),
        )
      } else {
        details.append(
          el(
            'div',
            { class: 'dtAreaGrid' },
            areaStats.map((area) => {
              const done = area.total > 0 && area.found === area.total
              return el('div', { class: 'dtAreaRow' + (done ? ' done' : '') }, [
                el('span', { class: 'dtSwatch', style: { '--swatch': area.color } }),
                el('span', { class: 'dtAreaName', text: area.name }),
                el('span', { class: 'dtAreaCount', text: area.found + '/' + area.total }),
                el('div', { class: 'dtMiniBtns' }, [
                  el('button', {
                    type: 'button',
                    text: '0',
                    title: 'Clear area',
                    onclick: () => {
                      dev.setAreaCollectibleCount(worldIndex, area.index, 0)
                      setStatus('Cleared ' + area.name)
                      render()
                    },
                  }),
                  el('button', {
                    type: 'button',
                    text: '-1',
                    title: 'All except 1 (test gear unlock)',
                    onclick: () => {
                      dev.setAreaCollectibleCount(
                        worldIndex,
                        area.index,
                        Math.max(0, area.total - 1),
                      )
                      setStatus(area.name + ' set to 1 remaining')
                      render()
                    },
                  }),
                  el('button', {
                    type: 'button',
                    text: 'Full',
                    title: 'Complete area flight gear set',
                    onclick: () => {
                      dev.setAreaCollectibleCount(worldIndex, area.index, area.total)
                      setStatus('Completed ' + area.name + ' flight gear set')
                      render()
                    },
                  }),
                ]),
              ])
            }),
          ),
        )
      }
      card.append(details)
      stack.append(card)
    })
    body.replaceChildren(stack)
  }

  function renderCampaignTab(snap) {
    const solvedCount = snap.puzzles.filter((p) => p.count === p.total).length
    const slotBar = el('div', { class: 'dtSlotBar' }, [
      el('strong', { text: 'POWER SLOTS: ' + snap.capacity + ' / 3' }),
      el('span', {
        class: 'dtSlotPill' + (solvedCount >= 1 ? ' on' : ''),
        text: 'Slot 1 · Any 1 puzzle + Flow',
      }),
      el('span', {
        class: 'dtSlotPill' + (solvedCount >= 3 ? ' on' : ''),
        text: 'Slot 2 · All 3 puzzles',
      }),
      el('span', {
        class: 'dtSlotPill' + (snap.counts[2] >= 450 ? ' on' : ''),
        text: 'Slot 3 · 450 Solara slices (' + snap.counts[2] + '/450)',
      }),
    ])

    const puzzleGrid = el(
      'div',
      { class: 'dtPuzzleGrid' },
      snap.puzzles.map((p, worldIndex) => {
        const accent = POWER_ACCENTS[worldIndex]
        const card = el('div', { class: 'dtCard', style: { '--ink': accent } })
        card.append(
          el('div', { class: 'dtCardHead' }, [
            el('h3', { text: p.power }),
            el('span', { class: 'dtCardSub', text: p.place + ' · ' + p.count + '/' + p.total }),
          ]),
        )
        const tiles = el('div', { class: 'dtPieceTiles' })
        for (let i = 0; i < p.total; i++) {
          const owned = !!(p.bits & (1 << i))
          tiles.append(
            el('button', {
              type: 'button',
              'aria-pressed': String(owned),
              text: String(i + 1),
              title: 'Toggle piece #' + (i + 1),
              onclick: () => {
                dev.togglePuzzlePiece(worldIndex, i)
                setStatus(p.power + ' piece #' + (i + 1) + ' toggled')
                render()
              },
            }),
          )
        }
        card.append(
          tiles,
          el('div', { class: 'dtBtnRow' }, [
            el('button', {
              class: 'dtBtn sm',
              type: 'button',
              text: '0/' + p.total,
              onclick: () => {
                dev.setPuzzleCount(worldIndex, 0)
                setStatus('Cleared ' + p.power + ' jigsaw')
                render()
              },
            }),
            el('button', {
              class: 'dtBtn sm',
              type: 'button',
              text: p.total - 1 + '/' + p.total,
              title: '1 piece left to test completion celebration',
              onclick: () => {
                dev.setPuzzleCount(worldIndex, p.total - 1)
                setStatus(p.power + ' set to 1 piece left')
                render()
              },
            }),
            el('button', {
              class: 'dtBtn sm mint',
              type: 'button',
              text: 'Solve',
              onclick: () => {
                dev.setPuzzleCount(worldIndex, p.total)
                setStatus('Unlocked ' + p.power)
                render()
              },
            }),
          ]),
        )
        return card
      }),
    )

    const onboardingCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Onboarding, Tours & Lessons' }),
        el('span', {
          class: 'dtCardSub',
          text:
            'Phase: ' +
            snap.journey.phase +
            ' · Lessons read: ' +
            snap.lessons.length +
            '/' +
            lessonIds.length,
        }),
      ]),
      el(
        'div',
        { class: 'dtPhaseRow' },
        PHASES.map((phase) =>
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            'aria-pressed': String(snap.journey.phase === phase),
            text: phase,
            onclick: () => {
              dev.setOnboarding({ phase })
              setStatus('Onboarding phase set to "' + phase + '"')
              render()
            },
          }),
        ),
      ),
      el('div', { class: 'dtCheckRow', style: { marginBottom: '10px' } }, [
        ...worlds.map((w, i) => {
          const bit = 1 << i
          const checked = !!(snap.journey.seen & bit)
          const box = el('input', {
            type: 'checkbox',
            checked,
            onchange: () => {
              const nextSeen = box.checked ? snap.journey.seen | bit : snap.journey.seen & ~bit
              dev.setOnboarding({ seen: nextSeen })
              setStatus(w.name + ' tour marked ' + (box.checked ? 'seen' : 'unseen'))
              render()
            },
          })
          return el('label', { class: 'dtCheck' }, [box, w.name + ' tour seen'])
        }),
        (() => {
          const box = el('input', {
            type: 'checkbox',
            checked: snap.autoRun,
            onchange: () => {
              dev.setAutoRun(box.checked)
              setStatus('Auto-run ' + (box.checked ? 'enabled' : 'disabled'))
              render()
            },
          })
          return el('label', { class: 'dtCheck' }, [box, 'Auto-run'])
        })(),
      ]),
      el('div', { class: 'dtBtnRow' }, [
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Mark All Lessons Read',
          onclick: () => {
            setLessons(lessonIds)
            setStatus('Marked all ' + lessonIds.length + ' technique lessons read')
            render()
          },
        }),
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Reset All Lessons',
          onclick: () => {
            clearLessons()
            setStatus('Reset all technique lessons')
            render()
          },
        }),
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Complete All 28 Courses',
          onclick: () => {
            sets.forEach((_, idx) => dev.setSetCleared(idx, 'all'))
            setStatus('Marked all 28 campaign courses cleared')
            render()
          },
        }),
        el('button', {
          class: 'dtBtn sm danger',
          type: 'button',
          text: 'Clear All Course Times',
          onclick: () => {
            sets.forEach((_, idx) => dev.setSetCleared(idx, 'none'))
            setStatus('Cleared all campaign course times')
            render()
          },
        }),
      ]),
    ])

    const setGrid = el(
      'div',
      { class: 'dtSetGrid' },
      sets.map((set, setIndex) => {
        const isTrials = setIndex === sets.length - 1
        const cleared = set.ids.filter((id) => best(id) > 0).length
        const card = el('div', {
          class: 'dtSetCard' + (isTrials ? ' trials' : ''),
          style: { '--ink': set.color },
        })
        card.append(
          el('div', { class: 'dtSetHead' }, [
            el('h4', { text: set.title + ' (' + cleared + '/' + set.ids.length + ')' }),
            el('button', {
              class: 'dtBtn sm',
              type: 'button',
              text: 'None',
              onclick: () => {
                dev.setSetCleared(setIndex, 'none')
                setStatus('Cleared ' + set.title)
                render()
              },
            }),
            el('button', {
              class: 'dtBtn sm',
              type: 'button',
              text: 'To Final',
              title: 'Clear all except the skill check / finale',
              onclick: () => {
                dev.setSetCleared(setIndex, 'exceptLast')
                setStatus(set.title + ' cleared up to final course')
                render()
              },
            }),
            el('button', {
              class: 'dtBtn sm mint',
              type: 'button',
              text: 'All',
              onclick: () => {
                dev.setSetCleared(setIndex, 'all')
                setStatus('Mastered ' + set.title + ' (' + set.reward + ')')
                render()
              },
            }),
          ]),
        )

        for (const id of set.ids) {
          const info = courseInfo(id)
          const time = best(id)
          const check = el('input', {
            type: 'checkbox',
            checked: time > 0,
            onchange: () => {
              dev.setCourseCleared(id, check.checked)
              setStatus(info.title + (check.checked ? ' marked cleared' : ' cleared time removed'))
              render()
            },
          })
          const timeInput = el('input', {
            class: 'dtTimeInput',
            type: 'number',
            min: 0,
            step: 0.1,
            placeholder: '--',
            value: time > 0 ? Number(time.toFixed(2)) : '',
            title: 'Best time in seconds (0 or empty to clear)',
            onchange: () => {
              dev.setCourseTime(id, timeInput.value)
              setStatus('Updated ' + info.title + ' time')
              render()
            },
          })
          card.append(
            el('div', { class: 'dtCourseRow', style: { '--ink': info.color } }, [
              check,
              el('div', { class: 'dtCourseInfo' }, [
                el('b', {
                  text: String(order.indexOf(id) + 1).padStart(2, '0') + ' · ' + info.title,
                }),
                el('small', { text: info.skill + (info.outfit ? ' · ' + info.outfit : '') }),
              ]),
              timeInput,
              el('button', {
                class: 'dtBtn sm',
                type: 'button',
                text: 'Play',
                title: 'Jump directly into ' + info.title,
                onclick: () => {
                  skipPauseSync = true
                  dialog.close()
                  $('overlay').hidden = true
                  dev.jumpToLevel(id)
                  setStatus('Launched ' + info.title)
                },
              }),
            ]),
          )
        }
        return card
      }),
    )

    body.replaceChildren(
      el('div', { class: 'dtStack' }, [slotBar, puzzleGrid, onboardingCard, setGrid]),
    )
  }

  function renderCosmeticsTab(snap) {
    const outfitGroups = [
      ['Highland Park', 0, 5],
      ['Saffron Rift', 5, 10],
      ['Solara Isles', 10, 19],
      ['Campaign Masters', 19, outfits.length],
    ]
    const outfitSelect = el(
      'select',
      {
        class: 'dtSelect',
        onchange: () => {
          const look = Number(outfitSelect.value)
          dev.setCosmetics({ look })
          setStatus('Equipped outfit: ' + outfits[look].name)
          render()
        },
      },
      outfitGroups.map(([label, start, end]) => {
        const group = el('optgroup', { label })
        for (let i = start; i < end; i++) {
          const o = outfits[i]
          const opt = el('option', {
            value: i,
            text: o.name + (o.cost ? ' (' + o.cost + ')' : ''),
          })
          if (snap.wardrobe.look === i) opt.selected = true
          group.append(opt)
        }
        return group
      }),
    )

    const gearGroups = [
      ['Highland Park', [...collections.areas, collections.trails].map((a) => a.name)],
      ['Saffron Rift', collections.coinAreas.map((a) => a.name)],
      ['Solara Isles', collections.sliceAreas.map((a) => a.name)],
      ['Campaign Rewards', medals.map((m) => m.name)],
    ]
    const gearSelect = el('select', {
      class: 'dtSelect',
      onchange: () => {
        const gear = gearSelect.value || null
        dev.setCosmetics({ gear })
        setStatus('Equipped flight gear: ' + (gear || 'Match outfit'))
        render()
      },
    })
    const matchOpt = el('option', { value: '', text: 'Match outfit (Default)' })
    if (!snap.wardrobe.gear) matchOpt.selected = true
    gearSelect.append(matchOpt)
    for (const [label, list] of gearGroups) {
      const group = el('optgroup', { label })
      for (const name of list) {
        const opt = el('option', { value: name, text: name })
        if (snap.wardrobe.gear === name) opt.selected = true
        group.append(opt)
      }
      gearSelect.append(group)
    }

    const card = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Outfits & Flight Gear' }),
        el('span', {
          class: 'dtCardSub',
          text: outfits[snap.wardrobe.look]?.name || 'Trailblazer',
        }),
      ]),
      el('div', { class: 'dtTwoCol' }, [
        el('div', { class: 'dtField' }, [el('label', { text: 'Equipped Outfit' }), outfitSelect]),
        el('div', { class: 'dtField' }, [
          el('label', { text: 'Equipped Wingsuit & Glider Pattern' }),
          gearSelect,
        ]),
      ]),
      el('p', {
        class: 'dtNote',
        text: 'Tip: Equipping a locked outfit or flight gear previews it immediately, though rebuilding a world validates unlocks against your collectibles & campaign clears.',
      }),
    ])
    body.replaceChildren(card)
  }

  function renderPowerupsTab(snap) {
    const stackLabel = snap.stack.length
      ? snap.stack.map((k) => types[k]?.name || k).join(' → ')
      : 'Empty'

    const liveCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Live Session Powers' }),
        el('span', {
          class: 'dtCardSub',
          text:
            'Flow ' +
            Math.round(snap.flowPoints * 10) / 10 +
            '/' +
            snap.flowMax +
            ' · Stack: ' +
            stackLabel,
        }),
      ]),
      el('div', { class: 'dtBtnRow' }, [
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Fill Flow (' + snap.flowMax + '/' + snap.flowMax + ')',
          disabled: !snap.flowEnabled,
          onclick: () => {
            dev.fillFlow()
            setStatus('Flow meter filled')
            render()
          },
        }),
        ...['jump', 'dash', 'surf'].map((kind) =>
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: '+ ' + types[kind].name,
            disabled: !snap.mode && snap.capacity === 0,
            onclick: () => {
              dev.grantPower(kind)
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
            dev.clearPowers()
            setStatus('Cleared stored powers & Flow meter')
            render()
          },
        }),
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Highlight Beacons (10s)',
          disabled: !!snap.mode,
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
          disabled: countModified(POWERUP_KEYS.slice(0, 9)) === 0,
          onclick: () => {
            resetTuning(POWERUP_KEYS.slice(0, 9))
            hud()
            devHud.refresh()
            setStatus('Reset powerup tuning to defaults')
            render()
          },
        }),
      ]),
      el('div', { class: 'dtToggleGrid' }, [
        makeToggleCard({
          key: 'infinitePowers',
          title: 'Infinite Stored Powers',
          hint: 'Firing Jump, Dash, or Run keeps the charge in your stack.',
        }),
        makeToggleCard({
          key: 'infiniteSurf',
          title: 'Infinite Super Run',
          hint: 'Active Super Run never drains on flat ground, hills, or ramps.',
        }),
      ]),
      el('div', { class: 'dtTweakGrid' }, [
        makeSliderControl({
          key: 'surfDuration',
          label: 'Super Run Duration',
          hint: 'Default 20s (scales Tidal Lift proportionally)',
          min: 5,
          max: 60,
          step: 1,
          unit: 's',
          accent: '#ffda1f',
        }),
        makeSliderControl({
          key: 'surfSpeedScale',
          label: 'Super Run Speed',
          hint: 'Base flat speed 22.5 m/s',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#ffda1f',
        }),
        makeSliderControl({
          key: 'surfDrainScale',
          label: 'Super Run Drain Rate',
          hint: '0x pauses drain; 2x burns twice as fast',
          min: 0,
          max: 2,
          step: 0.1,
          accent: '#ffda1f',
        }),
        makeSliderControl({
          key: 'jumpHeightScale',
          label: 'Super Jump Height',
          hint: 'Base range 4.4–35 m',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#3dbaff',
        }),
        makeSliderControl({
          key: 'jumpChargeScale',
          label: 'Super Jump Charge Time',
          hint: 'Base 1.25s (lower = faster full charge)',
          min: 0.1,
          max: 2,
          step: 0.1,
          accent: '#3dbaff',
        }),
        makeSliderControl({
          key: 'dashDistanceScale',
          label: 'Super Dash Distance',
          hint: 'Base range 8–30 m',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#b875ff',
        }),
        makeSliderControl({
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
          disabled: countModified(POWERUP_KEYS.slice(9)) === 0,
          onclick: () => {
            resetTuning(POWERUP_KEYS.slice(9))
            hud()
            devHud.refresh()
            setStatus('Reset Flow gauge tuning to defaults')
            render()
          },
        }),
      ]),
      el('div', { class: 'dtToggleGrid' }, [
        makeToggleCard({
          key: 'alwaysFullFlow',
          title: 'Always Full Flow',
          hint: 'Keeps the Flow meter topped up so you can pick powers anytime.',
        }),
        makeToggleCard({
          key: 'flowAlwaysEnabled',
          title: 'Unlock Flow & All 3 Choices',
          hint: 'Enables Flow and 1/2/3 power picking in Playground without solving puzzles.',
        }),
      ]),
      el('div', { class: 'dtTweakGrid' }, [
        makeSliderControl({
          key: 'flowMax',
          label: 'Flow Meter Max Points',
          hint: 'Points needed to fill Flow (default 12)',
          min: 4,
          max: 24,
          step: 1,
          unit: 'pts',
          accent: '#53f6d8',
        }),
        makeSliderControl({
          key: 'flowGainScale',
          label: 'Flow Gain Multiplier',
          hint: 'Scales Flow earned from chains & bolts',
          min: 0.25,
          max: 4,
          step: 0.25,
          accent: '#53f6d8',
        }),
        makeSliderControl({
          key: 'flowBoltGain',
          label: 'Flow Charge Bolt Points',
          hint: 'Base points per green lightning bolt (default 6)',
          min: 1,
          max: 12,
          step: 1,
          unit: 'pts',
          accent: '#53f6d8',
        }),
        makeSliderControl({
          key: 'chainWindowScale',
          label: 'Jump Chain Grace Window',
          hint: 'Widens or tightens the 180/320 ms chain timing',
          min: 0.5,
          max: 3,
          step: 0.1,
          accent: '#53f6d8',
        }),
        makeSliderControl({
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

  function renderPhysicsTab() {
    const simCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Simulation & Safety' }),
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Reset All Physics',
          disabled: countModified(PHYSICS_KEYS) === 0,
          onclick: () => {
            resetTuning(PHYSICS_KEYS)
            hud()
            devHud.refresh()
            setStatus('Reset physics & player tuning to defaults')
            render()
          },
        }),
      ]),
      el('div', { class: 'dtToggleGrid' }, [
        makeToggleCard({
          key: 'noCrash',
          title: 'No Fall / Impact Crash',
          hint: 'Disables hard-fall ragdolls and wingsuit ground crashes.',
        }),
        makeToggleCard({
          key: 'noLavaBurn',
          title: 'No Lava Burn',
          hint: 'Prevents volcanic burn respawns in Mt Brasa & Ember Vault.',
        }),
      ]),
      el('div', { class: 'dtTweakGrid' }, [
        makeSliderControl({
          key: 'timeScale',
          label: 'Simulation Time Scale',
          hint: 'Slow-motion (0.2x) or fast-forward (2x) physics step',
          min: 0.2,
          max: 2,
          step: 0.1,
          accent: '#ff9852',
        }),
        makeSliderControl({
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
        makeSliderControl({
          key: 'speedScale',
          label: 'Run & Sprint Speed',
          hint: 'Scales walk, jog, and sprint target speeds',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#60f3cb',
        }),
        makeSliderControl({
          key: 'gravityScale',
          label: 'Gravity Scale',
          hint: 'Lower for moon-jumps; higher for snappy drops',
          min: 0.25,
          max: 2,
          step: 0.05,
          accent: '#60f3cb',
        }),
        makeSliderControl({
          key: 'jumpPowerScale',
          label: 'Normal Jump Height',
          hint: 'Scales ground & edge jump vertical launch velocity',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#60f3cb',
        }),
        makeSliderControl({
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
        makeToggleCard({
          key: 'anyAltitudeFlight',
          title: 'Deploy Flight at Any Altitude',
          hint: 'Removes the 10 m minimum clearance for Wingsuit (E) & Glider (Q).',
        }),
      ]),
      el('div', { class: 'dtTweakGrid' }, [
        makeSliderControl({
          key: 'flightSpeedScale',
          label: 'Flight Horizontal Speed',
          hint: 'Scales wingsuit (25 m/s) and glider speed',
          min: 0.5,
          max: 2.5,
          step: 0.1,
          accent: '#79caff',
        }),
        makeSliderControl({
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

  function renderHudTab() {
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
        makeToggleCard({
          title: 'Show Dev HUD Overlay',
          hint: 'Displays live telemetry on screen while playing (persists across reloads).',
          checked: cfg.enabled,
          onChange: (v) => {
            devHud.updateConfig({ enabled: v })
            setStatus('Dev HUD ' + (v ? 'enabled' : 'hidden'))
            render()
          },
        }),
        makeToggleCard({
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
          makeToggleCard({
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

    body.replaceChildren(el('div', { class: 'dtStack' }, [masterCard, metricsCard]))
  }

  function renderRawTab() {
    const area = el('textarea', {
      class: 'dtTextarea',
      spellcheck: false,
      value: dev.exportSaveJson(),
    })
    area.value = dev.exportSaveJson()

    const wipeBtn = el('button', {
      class: 'dtBtn sm danger',
      type: 'button',
      text: wipeArmed ? 'Click again to confirm hard wipe' : 'Wipe All Save Keys',
      onclick: () => {
        if (!wipeArmed) {
          wipeArmed = true
          wipeBtn.textContent = 'Click again to confirm hard wipe'
          setStatus('Click Wipe again to erase all Skybound save keys & reload')
          return
        }
        dev.hardWipeAllStorage()
        location.reload()
      },
    })

    const card = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Raw Save Data (localStorage)' }),
        el('span', {
          class: 'dtCardSub',
          text: 'skybound-* & valley-* game keys (excludes Dev HUD)',
        }),
      ]),
      el('div', { class: 'dtBtnRow', style: { marginBottom: '10px' } }, [
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Copy JSON',
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(area.value)
              setStatus('Copied save JSON to clipboard')
            } catch {
              area.select()
              setStatus('Selected JSON — press Ctrl/Cmd+C to copy')
            }
          },
        }),
        el('button', {
          class: 'dtBtn sm primary',
          type: 'button',
          text: 'Apply JSON & Reload',
          onclick: () => {
            try {
              dev.importSaveJson(area.value)
              location.reload()
            } catch (err) {
              setStatus('Invalid JSON: ' + err.message)
            }
          },
        }),
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Refresh',
          onclick: () => {
            area.value = dev.exportSaveJson()
            setStatus('Refreshed raw localStorage snapshot')
          },
        }),
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          text: 'Clear Local Run Records',
          onclick: () => {
            dev.clearPracticeAndFlightRecords()
            area.value = dev.exportSaveJson()
            setStatus('Cleared practice & flight trial records')
          },
        }),
        wipeBtn,
      ]),
      area,
      el('p', {
        class: 'dtNote',
        text: 'Export JSON to attach repro saves to bug reports, or paste any snapshot and click Apply JSON & Reload to cold-boot directly into it. Dev HUD settings live under skybound-dev-hud-v1 and are preserved across wipes.',
      }),
    ])
    body.replaceChildren(card)
  }

  function renderBody(snap) {
    if (activeTab === 'presets') renderPresetsTab()
    else if (activeTab === 'warp') renderWarpTab(snap)
    else if (activeTab === 'collectibles') renderCollectiblesTab(snap)
    else if (activeTab === 'campaign') renderCampaignTab(snap)
    else if (activeTab === 'cosmetics') renderCosmeticsTab(snap)
    else if (activeTab === 'powerups') renderPowerupsTab(snap)
    else if (activeTab === 'physics') renderPhysicsTab()
    else if (activeTab === 'hud') renderHudTab()
    else renderRawTab()
  }

  function render() {
    const snap = dev.getSnapshot()
    renderStats(snap)
    renderNav()
    renderBody(snap)
    devHud.refresh()
  }

  // Expose dev handle in dev builds for Playwright & console tinkering
  window.__skyboundDev = { dev, devHud, tuning, resetTuning, activeTuningOverrides }

  positionTrigger()
}
