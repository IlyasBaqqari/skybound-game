import '../../styles/dev-tools.css'
import { best, courseInfo, medals, names, order, sets } from '../levels/campaign.js'
import { clearLessons, lessonIds, setLessons } from '../levels/lessons.js'
import { outfits } from '../cosmetics/outfits.js'
import { types } from '../player/abilities.js'
import { accessible, worlds } from '../worlds/shared/portal.js'
import { PRESET_CATEGORIES, PRESETS } from './presets.js'
import { createDevState } from './state.js'

const TABS = [
  { id: 'presets', label: 'Presets' },
  { id: 'collectibles', label: 'Collectibles' },
  { id: 'powers', label: 'Powers & Puzzles' },
  { id: 'levels', label: 'Levels & Onboarding' },
  { id: 'cosmetics', label: 'Cosmetics & Warp' },
  { id: 'raw', label: 'Raw Save' },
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

export function mountDevTools(ctx) {
  const { $, collections, tide, resume, menu } = ctx
  const dev = createDevState(ctx)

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

  const navWrap = el('div', { class: 'dtNavWrap' })
  const tabBar = el('div', { class: 'dtTabs', role: 'tablist' })
  navWrap.append(tabBar)

  const body = el('div', { class: 'dtBody' })

  const foot = el('div', { class: 'dtFoot' })
  const statusText = el('span', { text: 'Dev mode active — changes persist to localStorage.' })
  const statusWrap = el('div', { class: 'dtStatus' }, [el('span', { class: 'dtDot' }), statusText])
  const footActions = el('div', { class: 'dtFootActions' }, [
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
  dialog.append(head, navWrap, body, foot)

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
    statsBar.replaceChildren(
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
    )
  }

  function renderTabs() {
    tabBar.replaceChildren(
      ...TABS.map((t) =>
        el('button', {
          type: 'button',
          role: 'tab',
          'aria-selected': String(activeTab === t.id),
          text: t.label,
          onclick: () => {
            activeTab = t.id
            wipeArmed = false
            render()
          },
        }),
      ),
    )
  }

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
      const sliderRow = el('div', { class: 'dtSliderRow' }, [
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
      ])
      card.append(sliderRow)

      const milestones = el(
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
      )
      card.append(milestones)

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
        const areaGrid = el(
          'div',
          { class: 'dtAreaGrid' },
          areaStats.map((area) => {
            const done = area.total > 0 && area.found === area.total
            return el('div', { class: 'dtAreaRow' + (done ? ' done' : '') }, [
              el('span', {
                class: 'dtSwatch',
                style: { '--swatch': area.color },
              }),
              el('span', { class: 'dtAreaName', text: area.name }),
              el('span', {
                class: 'dtAreaCount',
                text: area.found + '/' + area.total,
              }),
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
                    dev.setAreaCollectibleCount(worldIndex, area.index, Math.max(0, area.total - 1))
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
        )
        details.append(areaGrid)
      }
      card.append(details)
      stack.append(card)
    })
    body.replaceChildren(stack)
  }

  function renderPowersTab(snap) {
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
            el('span', {
              class: 'dtCardSub',
              text: p.place + ' · ' + p.count + '/' + p.total,
            }),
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

    const stackLabel = snap.stack.length
      ? snap.stack.map((k) => types[k]?.name || k).join(' → ')
      : 'Empty'
    const runtimeCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Live Session Powers' }),
        el('span', {
          class: 'dtCardSub',
          text: 'Flow ' + snap.flowPoints + '/12 · Stack: ' + stackLabel,
        }),
      ]),
      el('div', { class: 'dtBtnRow' }, [
        el('button', {
          class: 'dtBtn sm mint',
          type: 'button',
          text: 'Fill Flow (12/12)',
          disabled: !snap.flowEnabled,
          title: snap.flowEnabled
            ? 'Fill the open-world Flow meter'
            : 'Solve at least 1 puzzle in Playground to enable Flow',
          onclick: () => {
            dev.fillFlow()
            setStatus('Flow meter filled to 12/12')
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

    body.replaceChildren(el('div', { class: 'dtStack' }, [slotBar, puzzleGrid, runtimeCard]))
  }

  function renderLevelsTab(snap) {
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
          const row = el('div', { class: 'dtCourseRow', style: { '--ink': info.color } }, [
            check,
            el('div', { class: 'dtCourseInfo' }, [
              el('b', {
                text: String(order.indexOf(id) + 1).padStart(2, '0') + ' · ' + info.title,
              }),
              el('small', {
                text: info.skill + (info.outfit ? ' · ' + info.outfit : ''),
              }),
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
          ])
          card.append(row)
        }
        return card
      }),
    )

    body.replaceChildren(el('div', { class: 'dtStack' }, [onboardingCard, setGrid]))
  }

  function renderCosmeticsTab(snap) {
    // Left card: World Jump & Teleport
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
        : [
            el('option', {
              value: '',
              text: 'Enter an open world to teleport to landmarks',
            }),
          ],
    )

    const warpCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'World Warp & Teleport' }),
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
        el('label', { text: 'Quick Teleport in Current World' }),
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
              dev.teleportToLandmark(target)
              setStatus('Teleported to ' + target.name)
            },
          }),
        ]),
      ]),
    ])

    // Right card: Outfits & Flight Gear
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

    const cosmeticsCard = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Outfits & Flight Gear' }),
        el('span', {
          class: 'dtCardSub',
          text: outfits[snap.wardrobe.look]?.name || 'Trailblazer',
        }),
      ]),
      el('div', { class: 'dtField' }, [el('label', { text: 'Equipped Outfit' }), outfitSelect]),
      el('div', { class: 'dtField' }, [
        el('label', { text: 'Equipped Wingsuit & Glider Pattern' }),
        gearSelect,
      ]),
      el('p', {
        class: 'dtNote',
        text: 'Tip: Equipping a locked outfit or flight gear previews it right away, though rebuilding a world validates unlocks against your collectibles & campaign clears.',
      }),
    ])

    body.replaceChildren(el('div', { class: 'dtTwoCol' }, [warpCard, cosmeticsCard]))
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
          setStatus('Click Wipe again to erase all Skybound localStorage keys & reload')
          return
        }
        dev.hardWipeAllStorage()
        location.reload()
      },
    })

    const actions = el('div', { class: 'dtBtnRow', style: { marginBottom: '10px' } }, [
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
    ])

    const card = el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Raw Save Data (localStorage)' }),
        el('span', { class: 'dtCardSub', text: 'skybound-* & valley-* keys' }),
      ]),
      actions,
      area,
      el('p', {
        class: 'dtNote',
        text: 'Export JSON to attach repro saves to bug reports, or paste any snapshot and click Apply JSON & Reload to cold-boot directly into it.',
      }),
    ])
    body.replaceChildren(card)
  }

  function renderBody(snap) {
    if (activeTab === 'presets') renderPresetsTab()
    else if (activeTab === 'collectibles') renderCollectiblesTab(snap)
    else if (activeTab === 'powers') renderPowersTab(snap)
    else if (activeTab === 'levels') renderLevelsTab(snap)
    else if (activeTab === 'cosmetics') renderCosmeticsTab(snap)
    else renderRawTab()
  }

  function render() {
    const snap = dev.getSnapshot()
    renderStats(snap)
    renderTabs()
    renderBody(snap)
  }

  positionTrigger()
}
