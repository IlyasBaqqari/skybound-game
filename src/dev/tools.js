import '../../styles/dev-tools.css'
import { names, order } from '../levels/campaign.js'
import { newLesson } from '../levels/lessons.js'
import { toast } from '../ui/hud.js'
import { worlds } from '../worlds/registry.js'
import { backup } from './backup.js'
import { createCameraTools } from './camera.js'
import { CONTROLS, control, describe, keysIn } from './controls.js'
import { button, copyText, el } from './elements.js'
import { createDevHud } from './hud.js'
import { PRESETS } from './presets.js'
import { createSaveEditor } from './save.js'
import { mostSlots, types } from '../player/abilities.js'
import { items } from '../player/equipment.js'
import { renderSearch } from './search.js'
import { createShapes } from './shapes.js'
import { active, connectSwitches, DEFAULTS, realChanges, switches } from './switches.js'
import { renderCamera } from './tabs/camera.js'
import { renderCampaign } from './tabs/campaign.js'
import { renderCollectibles } from './tabs/collectibles.js'
import { renderCosmetics } from './tabs/cosmetics.js'
import { renderGear } from './tabs/gear.js'
import { renderHud } from './tabs/hud.js'
import { renderPhysics } from './tabs/physics.js'
import { renderPowers } from './tabs/powers.js'
import { renderPresets } from './tabs/presets.js'
import { disarmWipe, renderRaw } from './tabs/raw.js'
import { renderWarp } from './tabs/warp.js'
import { createWarp } from './warp.js'

const GROUPS = [
  {
    label: 'Testing',
    tabs: [
      { id: 'presets', label: 'Presets', draw: renderPresets },
      { id: 'warp', label: 'Warp & Teleport', draw: renderWarp },
    ],
  },
  {
    label: 'Save Data',
    tabs: [
      { id: 'collectibles', label: 'Collectibles', draw: renderCollectibles },
      { id: 'campaign', label: 'Campaign & Jigsaws', draw: renderCampaign },
      { id: 'cosmetics', label: 'Cosmetics', draw: renderCosmetics },
      { id: 'raw', label: 'Raw Save', draw: renderRaw },
    ],
  },
  {
    label: 'Tinkering',
    tabs: [
      { id: 'physics', label: 'Physics & Movement', draw: renderPhysics },
      { id: 'gear', label: 'Gear', draw: renderGear },
      { id: 'powerups', label: 'Powers & Flow', draw: renderPowers },
      { id: 'camera', label: 'Camera', draw: renderCamera },
      { id: 'hud', label: 'HUD & Shapes', draw: renderHud },
    ],
  },
]
const TABS = GROUPS.flatMap((g) => g.tabs)
const RETURN = 'skybound-dev-return'

const LAST_PRESET = 'skybound-dev-last-preset'
// What the footer says when there's no news.
const TIPS = {
  presets: 'A preset loads a ready-made save and refreshes the page.',
  warp: 'Warps happen straight away.',
  save: 'Changes wait here until you apply them.',
  raw: 'Applying a pasted save refreshes the page.',
  live: 'Settings change straight away.',
}
const TIP_OF = {
  presets: 'presets',
  warp: 'warp',
  collectibles: 'save',
  campaign: 'save',
  cosmetics: 'save',
  raw: 'raw',
}

// main.js calls this once, under `npm run dev:tools` or in Studio. Studio passes
// a host: the tools only answer during its playtests, and it reloads the page
// itself so unsaved work survives.
export function mountDevTools(game, host) {
  if (host) {
    const { build } = game
    game = {
      ...game,
      build(level) {
        host.leave()
        build(level)
      },
    }
  }
  const refresh = () => (host ? host.reload() : location.reload())
  const { $, session, region, pos, journey, tide, menu, resume, hud } = game
  connectSwitches(game.abilities, game.spares)
  backup.onEndedElsewhere(refresh)
  // Changed settings outlast a refresh, so the save has to stay protected too.
  try {
    if (active().length) backup.protect()
  } catch {
    switches.reset()
  }
  const save = createSaveEditor(game)
  // Unlock or lock one piece of equipment. The crate comes back when it is locked.
  game.setGear = (id, unlocked) => {
    const { equipment, recovery, finds } = game
    if (!items[id]) throw Error('Unknown gear: ' + id)
    recovery.clearFlight()
    if (unlocked) equipment.find(id)
    else equipment.lose(id)
    finds.place()
    return equipment.owned
  }
  game.setBadge = (kind, level) => {
    if (!types[kind]) throw Error('Unknown power: ' + kind)
    if (![1, 2, 3].includes(level)) throw Error('Badge levels are 1, 2 and 3')
    game.abilities.badges.set(kind, level)
  }
  const warp = createWarp(game)
  const devHud = createDevHud(game)
  const view = createCameraTools(game)
  const shapes = createShapes({ ...game, freeCamera: view.free })
  save.captureHighland()

  let tab = 'presets'
  let keepPlaying = false
  let openedFromPlay = false
  let query = ''
  let keepArmed = false
  let newsTimer = 0

  const trigger = el('button', {
    id: 'devToolsTrigger',
    type: 'button',
    hidden: true,
    'aria-haspopup': 'dialog',
    'aria-label': 'Open Developer Tools',
    html:
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>' +
      '</svg><span>Dev Tools</span><em>`</em>',
    title: 'Press ` to open or close',
    onclick: () => open(),
  })
  const dialog = el('dialog', { id: 'devTools', 'aria-labelledby': 'dtHeading' })
  const loading = el('div', { id: 'devLoading', role: 'status', text: 'Loading save…' })
  loading.hidden = true
  // In play this says which game you're feeling, and flips it on touch screens.
  const comparePill = el('button', { id: 'devCompare', type: 'button', onclick: () => compare() })
  const freeBar = el('div', { id: 'devFreeBar' }, [
    el('b', { text: 'Free camera' }),
    button('Move Runner Here · G', 'sm mint', () => landHere()),
    button('Stop · F', 'sm primary', () => flyCamera(false)),
  ])
  document.body.append(trigger, comparePill, freeBar, dialog, loading)

  const stats = el('div', { class: 'dtStats' })
  const saveBar = el('div', { class: 'dtSaveBar' })
  const tweaks = el('div', { class: 'dtTweaks', 'aria-label': 'Changed settings' })
  const nav = el('nav', {
    class: 'dtSide',
    role: 'tablist',
    'aria-label': 'Developer tools sections',
  })
  const body = el('div', { class: 'dtBody' })
  const status = el('span', { role: 'status' })
  const actions = el('div', { class: 'dtFootActions' })
  const touch = matchMedia('(pointer: coarse)').matches
  const search = el('input', {
    class: 'dtSearch',
    type: 'search',
    placeholder: touch ? 'Search everything' : 'Search everything  /',
    'aria-label': 'Search settings, presets, places and levels',
    oninput: () => {
      query = search.value.trim()
      body.scrollTop = 0
      render()
      showTip()
    },
  })
  const close = el('button', {
    class: 'dtClose',
    type: 'button',
    'aria-label': 'Close Developer Tools',
    html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    onclick: () => dialog.close(),
  })
  dialog.append(
    el('div', { class: 'dtHead' }, [
      el('h2', { id: 'dtHeading', text: 'Dev Tools' }),
      search,
      stats,
      close,
    ]),
    el('div', { class: 'dtBars' }, [saveBar, tweaks]),
    el('div', { class: 'dtShell' }, [nav, body]),
    el('div', { class: 'dtFoot' }, [
      el('div', { class: 'dtStatus' }, [el('span', { class: 'dtDot' }), status]),
      actions,
    ]),
  )

  // News shows for a few seconds, then the footer explains the open tab again.
  function showTip() {
    clearTimeout(newsTimer)
    status.textContent = query
      ? 'Results from every tab. Settings here change straight away.'
      : TIPS[TIP_OF[tab] || 'live']
    status.parentElement.classList.remove('news')
  }
  function setStatus(text) {
    clearTimeout(newsTimer)
    status.textContent = text
    status.parentElement.classList.add('news')
    newsTimer = setTimeout(showTip, 6000)
  }
  function show(id) {
    tab = id
    query = search.value = ''
    disarm()
    body.scrollTop = 0
    // First, so a tab can say something more useful as it opens.
    showTip()
    render()
  }
  function disarm() {
    disarmWipe()
    keepArmed = false
  }
  // Runs an action, or explains why it could not and leaves things as they were.
  function attempt(action) {
    try {
      action()
      return true
    } catch (error) {
      tell(error.message)
      return false
    }
  }
  function closeAndPlay() {
    keepPlaying = dialog.open
    dialog.close()
    resume()
    // The free camera keeps the game frozen.
    if (view.free.on) session.paused = true
  }

  // Warps and other moves that drop you back into the game.
  function play(action, done, failed) {
    attempt(() => {
      backup.protect()
      view.setFree(false)
      if (action() === false) throw Error(failed)
      closeAndPlay()
      setStatus(done)
    })
  }
  function setSwitch(key, value, message) {
    attempt(() => {
      backup.protect()
      switches.set(key, value)
      hud()
      devHud.refresh()
      if (!message) return
      setStatus(message)
      render()
    })
  }
  const tell = (text) => (dialog.open ? setStatus(text) : toast(text))
  function flyCamera(on) {
    if (on && (dialog.open || !overlay.hidden)) closeAndPlay()
    if (!view.setFree(on)) toast('Wait for this to finish first')
  }
  // Safe ground at the camera's spot, on top of whatever is there.
  function landHere() {
    const { x, z } = view.free.spot
    play(() => warp.toCoords(x, NaN, z), 'Moved the runner')
  }
  async function savePicture() {
    const blob = await view.picture()
    if (!blob) return tell('Your browser could not save the picture')
    const place = session.mode ? names[session.mode - 1] : worlds[region.worldIndex].name
    const link = el('a', {
      href: URL.createObjectURL(blob),
      download: 'skybound-' + place.toLowerCase().replace(/\W+/g, '-') + '-' + Date.now() + '.png',
    })
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    tell('Picture saved to your downloads')
  }
  function drawPill() {
    comparePill.hidden = !active().length
    comparePill.classList.toggle('normal', switches.comparing)
    comparePill.replaceChildren(
      switches.comparing ? 'Normal game' : 'Your settings',
      el('kbd', { text: 'C' }),
    )
  }
  function compare() {
    switches.compare()
    hud()
    devHud.refresh()
    drawPill()
    if (!dialog.open) return
    setStatus(switches.comparing ? 'Playing with normal settings' : 'Playing with your settings')
    render()
  }
  // Names and numbers someone can paste into a note or mechanics.js.
  async function copyChanges() {
    const settings = active().map(([key, value]) => {
      const c = control(key)
      if (!c.value) return '- ' + c.label + ': ' + (value ? 'on' : 'off')
      return '- ' + c.label + ': ' + c.value(value) + ' (normally ' + c.value(DEFAULTS[key]) + ')'
    })
    const numbers = realChanges().map(([name, from, to]) => name + ': ' + from + ' → ' + to)
    const text = ['Skybound settings', ...settings]
    if (numbers.length) text.push('', 'src/core/mechanics.js', ...numbers)
    const copied = await copyText(text.join('\n'), dialog)
    setStatus(copied ? 'Copied your changes' : 'Your browser blocked copying')
  }
  function resetSwitches(keys, message) {
    switches.reset(keys)
    hud()
    devHud.refresh()
    setStatus(message)
    render()
  }

  function reload(next) {
    // Studio opens its own scene again, so only the spot and the tab matter.
    if (host) next = { tab: next.tab ?? tab, spot: warp.here().spot }
    try {
      sessionStorage.setItem(RETURN, JSON.stringify(next))
    } catch {}
    dialog.close()
    loading.hidden = false
    // Give the message a frame to appear before the page goes away.
    setTimeout(refresh, 60)
  }
  function apply(next = { ...warp.here(), tab }) {
    attempt(() => {
      save.apply()
      reload(next)
    })
  }
  function loadPreset(preset) {
    const { world = 0, level = 0, launch, spawnAt } = preset
    attempt(() => {
      save.loadPreset(preset)
      sessionStorage.setItem(LAST_PRESET, preset.id)
      apply({ world, level, launch, spawnAt })
    })
  }
  function restore() {
    attempt(() => {
      backup.restore()
      switches.reset()
      reload({})
    })
  }

  // Finish what was started before the refresh.
  function arrive() {
    let next
    try {
      next = JSON.parse(sessionStorage.getItem(RETURN))
      sessionStorage.removeItem(RETURN)
    } catch {}
    if (!next) return
    if (TABS.some((t) => t.id === next.tab)) tab = next.tab
    // Training, tours and first-visit cards have to start the normal way.
    if (!journey.ready && !host) return
    if (next.level) {
      warp.toLevel(next.level)
      if (!next.tab && newLesson(next.level)) game.beginGuide()
    } else if (next.world) warp.toWorld(next.world)
    if (next.spot) warp.place(next.spot.x, next.spot.y, next.spot.z, next.spot.yaw)
    if (next.launch === 'tour') game.startTour()
    else if (next.spawnAt === 'portal') warp.toPortal()
    else if (next.spawnAt === 'nextCollectible') warp.toCollectible()
    else if (next.spawnAt === 'nextPiece') warp.toPiece()
    if (!next.tab) return
    menu()
    open()
    setStatus('Save changes applied')
  }

  function drawStats(snap) {
    const chip = (label, value, total) =>
      el('span', { class: 'dtChip' }, [
        label + ' ',
        el('span', {}, [el('b', { text: value }), '/' + total]),
      ])
    const where = session.mode ? names[session.mode - 1] : worlds[region.worldIndex].name
    stats.replaceChildren(
      el('span', { class: 'dtChip' }, [el('b', { text: where })]),
      chip('Rings', snap.counts[0], worlds[0].total),
      chip('Coins', snap.counts[1], worlds[1].total),
      chip('Slices', snap.counts[2], worlds[2].total),
      chip('Slots', snap.slots, mostSlots),
      chip('Levels', snap.cleared, order.length),
    )
  }
  // Only there while your real save is set aside.
  function drawSaveBar() {
    saveBar.hidden = !backup.testing
    if (saveBar.hidden) return
    saveBar.replaceChildren(
      el('p', {}, [
        el('b', { text: 'Test save.' }),
        el('span', { text: ' Your real save is backed up.' }),
      ]),
      button(keepArmed ? 'Replace my real save?' : 'Keep This Save', 'sm', () => {
        if (!keepArmed) {
          keepArmed = true
          setStatus('Click again to make this your real save. The backup will be replaced')
          render()
          return
        }
        keepArmed = false
        attempt(() => {
          backup.keep()
          // Playing on with changed settings must not touch the save just kept.
          const changed = active().length > 0
          if (changed) backup.protect()
          setStatus(
            changed
              ? 'Kept. Your settings are still on, so new progress goes to a test save'
              : 'This is now your real save',
          )
          render()
        })
      }),
      button('Restore My Save', 'sm mint', restore),
    )
  }
  // Everything you've changed, whichever tab it's on.
  function drawTweaks() {
    const changed = active()
    tweaks.hidden = !changed.length
    tweaks.classList.toggle('comparing', switches.comparing)
    tweaks.replaceChildren(
      button(switches.comparing ? 'Use My Settings' : 'Compare With Normal', 'sm', compare, {
        title: 'Press C in play',
      }),
      button('Copy Changes', 'sm mint', copyChanges),
      button('Reset All', 'sm danger', () =>
        resetSwitches(
          CONTROLS.map((c) => c.key),
          'Every setting is back to normal',
        ),
      ),
      ...changed.map(([key, value]) => {
        const c = control(key)
        return el(
          'button',
          {
            class: 'dtTweak',
            type: 'button',
            title: 'Back to normal',
            'aria-label': 'Reset ' + describe(c, value),
            onclick: () => resetSwitches([key], c.label + ' is back to normal'),
          },
          [describe(c, value), el('span', { 'aria-hidden': 'true', text: '×' })],
        )
      }),
    )
  }
  function drawNav() {
    const badges = {
      powerups: switches.changed(keysIn('Powers', 'Flow')),
      physics: switches.changed(keysIn('Movement', 'Sliding', 'Flight', 'World')),
      camera:
        switches.changed(keysIn('Camera')) + Number(view.view !== 'normal') + Number(view.clean),
      hud: devHud.config.enabled || shapes.on ? 'ON' : 0,
    }
    nav.replaceChildren(
      ...GROUPS.map((group) =>
        el('div', { class: 'dtNavGroup' }, [
          el('div', { class: 'dtNavLabel', text: group.label }),
          ...group.tabs.map(({ id, label }) =>
            el(
              'button',
              {
                type: 'button',
                role: 'tab',
                'aria-selected': String(!query && tab === id),
                onclick: () => show(id),
              },
              [
                el('span', { text: label }),
                badges[id]
                  ? el('span', {
                      class: 'dtNavPill' + (id === 'hud' ? ' mint' : ''),
                      text: badges[id],
                    })
                  : null,
              ],
            ),
          ),
        ]),
      ),
    )
  }
  function drawActions() {
    const { changes } = save
    actions.replaceChildren(
      ...(changes
        ? [
            button('Discard', '', () => {
              save.discard()
              setStatus('Discarded your save changes')
              render()
            }),
            button('Apply Save Changes', 'primary', () => apply()),
          ]
        : [button('Reload Page', '', refresh), button('Resume Game', 'primary', closeAndPlay)]),
    )
  }
  // Redrawing replaces the control in use, so hand the focus to its successor.
  const focusable = 'button, input, select, textarea, summary'
  function keepingFocus(draw) {
    const area = [body, nav, saveBar, tweaks, actions].find((a) =>
      a.contains(document.activeElement),
    )
    const place = area && [...area.querySelectorAll(focusable)].indexOf(document.activeElement)
    const label = document.activeElement?.getAttribute('aria-label')
    draw()
    if (!area) return
    const now = [...area.querySelectorAll(focusable)]
    const next = (label && now.find((n) => n.getAttribute('aria-label') === label)) || now[place]
    if (next && !next.disabled) next.focus({ preventScroll: true })
    else close.focus()
  }
  function render() {
    keepingFocus(() => {
      const snap = {
        ...save.snapshot(),
        mode: session.mode,
        world: region.worldIndex,
        pos: { x: pos.x, y: pos.y, z: pos.z },
      }
      drawStats(snap)
      drawSaveBar()
      drawTweaks()
      drawNav()
      if (query) renderSearch(ui, query)
      else TABS.find((t) => t.id === tab).draw(ui, snap)
      drawActions()
    })
    // On phones the tabs scroll sideways. Keep the open one in the middle.
    const current = nav.querySelector('[aria-selected=true]')
    if (current)
      nav.scrollLeft =
        current.offsetLeft - nav.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2
    devHud.refresh()
    drawPill()
  }

  const ui = {
    game,
    body,
    save,
    warp,
    devHud,
    shapes,
    view,
    flyCamera,
    landHere,
    savePicture,
    render,
    setStatus,
    play,
    apply,
    loadPreset,
    setSwitch,

    resetSwitches,
    show,
    get lastPreset() {
      return sessionStorage.getItem(LAST_PRESET)
    },
  }

  // The button sits above the pause card and follows it as it changes size.
  const overlay = $('overlay')
  const card = overlay.querySelector('section')
  function positionTrigger() {
    trigger.hidden = overlay.hidden || dialog.open || !!$('lesson')?.open
    if (trigger.hidden) return
    const rect = card.getBoundingClientRect()
    trigger.style.top = Math.max(8, Math.round(rect.top - trigger.offsetHeight - 12)) + 'px'
    trigger.style.left = Math.round(rect.left + rect.width / 2) + 'px'
  }
  new MutationObserver(() => {
    positionTrigger()
    requestAnimationFrame(positionTrigger)
  }).observe(overlay, { attributes: true, attributeFilter: ['hidden', 'class'] })
  new ResizeObserver(positionTrigger).observe(card)
  window.addEventListener('resize', positionTrigger)

  function open(fromPlay = false) {
    if (dialog.open) return
    openedFromPlay = fromPlay
    save.captureHighland()
    showTip()
    render()
    dialog.showModal()
    positionTrigger()
    // Phones would open their keyboard for the search box.
    if (touch) close.focus()
    else search.focus()
  }
  // The ` key opens the tools from play or the pause menu, and goes back again.
  const isShortcut = (e) => (e.code === 'Backquote' || e.key === '`') && !e.repeat
  // The game uses none of these letters, except G. It opens the Gear menu unless
  // the free camera is on.
  const KEYS = {
    KeyC: () => active().length && compare(),
    KeyB: () => toast(shapes.toggle() ? 'Shapes on' : 'Shapes off'),
    KeyF: () => flyCamera(!view.free.on),
    KeyV: () => toast('View · ' + view.nextView()),
    KeyH: () => view.setClean(!view.clean),
    KeyP: savePicture,
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (document.querySelector('dialog[open]') || (host && !host.playing())) return
      const plain = !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey
      if (isShortcut(e)) {
        // Otherwise the key is typed into the search box.
        e.preventDefault()
        const playing = overlay.hidden
        if (playing) $('pause').click()
        // The game refuses to pause during tours and travel.
        if (!overlay.hidden) open(playing)
      } else if (plain && e.code === 'KeyG' && view.free.on) {
        e.stopPropagation()
        landHere()
      } else if (plain && Object.hasOwn(KEYS, e.code)) KEYS[e.code]()
      else if (view.press(e)) e.stopPropagation()
    },
    true,
  )
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation()
    const typing = e.target.matches('textarea, input[type=search], input[type=number]')
    if (e.code === 'Escape') {
      e.preventDefault()
      if (query) show(tab)
      else dialog.close()
    } else if (isShortcut(e) && !e.target.matches('textarea')) {
      e.preventDefault()
      if (openedFromPlay) closeAndPlay()
      else dialog.close()
    } else if (e.key === '/' && !typing) {
      e.preventDefault()
      search.focus()
    }
  })
  dialog.addEventListener('close', () => {
    disarm()
    query = search.value = ''
    clearTimeout(newsTimer)
    // Redraw the pause card behind, unless we're heading back into the game.
    if (!keepPlaying && !overlay.hidden) menu()
    keepPlaying = false
    positionTrigger()
  })

  // Like the menu, back up the save before a warp or a changed setting.
  const protectedCalls = (target, names) =>
    Object.fromEntries(
      names.map((name) => [
        name,
        (...args) => {
          backup.protect()
          return target[name](...args)
        },
      ]),
    )
  // What's going on, in numbers, so nobody needs a screenshot to find out.
  function state() {
    const { player, race, abilities, closet } = game
    const round = (n) => Number(n.toFixed(2))
    return {
      world: session.mode ? null : worlds[region.worldIndex].name,
      level: session.mode ? { id: session.mode, name: names[session.mode - 1] } : null,
      phase: journey.phase,
      paused: session.paused,
      pos: pos.toArray().map(round),
      speed: round(Math.hypot(player.vx, player.vz)),
      vy: round(player.vy),
      onGround: !!player.ground,
      sliding: player.sliding,
      swimming: !!player.swimming,
      flight: player.flight || null,
      crashed: !!player.crash,
      chain: player.chain,
      flow: abilities.points,
      powers: [...abilities.stack],
      slots: abilities.capacity,
      collected: [...closet.counts],
      race: session.mode
        ? { time: round(race.elapsed), nextGate: race.nextGate / 4, won: race.won }
        : null,
      changed: Object.fromEntries(active()),
      testSave: backup.testing,
    }
  }

  // The same actions for the console, agents and browser tests.
  window.skyboundDev = {
    presets: PRESETS.map((p) => p.id),
    loadPreset(id) {
      const preset = PRESETS.find((p) => p.id === id)
      if (!preset) throw Error('Unknown preset: ' + id)
      loadPreset(preset)
    },
    open,
    apply,
    restore,
    state,
    // Every setting's name and value now.
    settings: () => Object.fromEntries(CONTROLS.map(({ key }) => [key, switches.get(key)])),
    save,
    warp: {
      ...warp,
      ...protectedCalls(
        warp,
        Object.keys(warp).filter((name) => name === 'place' || name.startsWith('to')),
      ),
    },
    switches: {
      get: switches.get,
      changed: switches.changed,
      get comparing() {
        return switches.comparing
      },
      ...protectedCalls(switches, ['set', 'reset', 'compare']),
    },
    shapes,
    view,
    realChanges,
    backup,
    reveal: tide.reveal,
    // gear('wingsuit') unlocks it, gear('wingsuit', false) locks it again.
    gear: (id, unlocked = true) => game.setGear(id, unlocked),
    // badge('jump', 2) sets a power's badge level. Kinds are jump, dash and surf.
    badge: (kind, level) => game.setBadge(kind, level),
  }

  drawPill()
  if (!host) arrive()
  positionTrigger()
  document.body.dataset.devTools = 'ready'
  return {
    arrive,
    finish: () => save.finish(PRESETS.find((p) => p.id === 'completionist-100')),
    // Set the player up as chosen. Returns whether the page has to load again first.
    start(choice, full) {
      const preset = PRESETS.find((p) => p.id === choice.from)
      if (full ? save.finish(preset) : save.start(preset, choice)) return true
      for (const [kind, level] of Object.entries(choice.powers))
        if (level) game.setBadge(kind, level)
      for (const id of Object.keys(items))
        if (game.equipment.owns(id) !== choice.gear.includes(id))
          game.setGear(id, choice.gear.includes(id))
      return false
    },
    get testing() {
      return backup.testing
    },
    open: () => {
      $('pause').click()
      if (!overlay.hidden) open(true)
    },
    // Hand the screen and camera back when a playtest ends.
    stop() {
      view.setFree(false)
      view.setClean(false)
      dialog.close()
    },
  }
}
