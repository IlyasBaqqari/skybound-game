import '../../styles/dev-tools.css'
import { names, order } from '../levels/campaign.js'
import { newLesson } from '../levels/lessons.js'
import { worlds } from '../worlds/shared/portal.js'
import { backup } from './backup.js'
import { el, sliderControl, toggleCard } from './elements.js'
import { createDevHud } from './hud.js'
import { PRESETS } from './presets.js'
import { createSaveEditor } from './save.js'
import { active, connectSwitches, switches } from './switches.js'
import { renderCampaign } from './tabs/campaign.js'
import { renderCollectibles } from './tabs/collectibles.js'
import { renderCosmetics } from './tabs/cosmetics.js'
import { renderHud } from './tabs/hud.js'
import { physicsSwitches, renderPhysics } from './tabs/physics.js'
import { powerSwitches, renderPowers } from './tabs/powers.js'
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
      { id: 'powerups', label: 'Powerups & Flow', draw: renderPowers },
      { id: 'physics', label: 'Physics & Player', draw: renderPhysics },
      { id: 'hud', label: 'Dev HUD', draw: renderHud },
    ],
  },
]
const TABS = GROUPS.flatMap((g) => g.tabs)
const RETURN = 'skybound-dev-return'

const button = (text, style, onclick) =>
  el('button', { class: 'dtBtn ' + style, type: 'button', text, onclick })

// main.js calls this once, only under `npm run dev:tools`.
export function mountDevTools(game) {
  const { $, session, region, pos, journey, tide, menu, resume, hud } = game
  backup.start()
  connectSwitches(game.abilities)
  const save = createSaveEditor(game)
  const warp = createWarp(game)
  const devHud = createDevHud(game)
  save.captureHighland()

  let tab = 'presets'
  let keepPlaying = false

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
    onclick: open,
  })
  const dialog = el('dialog', { id: 'devTools', 'aria-labelledby': 'dtHeading' })
  const loading = el('div', { id: 'devLoading', role: 'status', text: 'Loading save…' })
  loading.hidden = true
  document.body.append(trigger, dialog, loading)

  const stats = el('div', { class: 'dtStats' })
  const nav = el('nav', {
    class: 'dtSide',
    role: 'tablist',
    'aria-label': 'Developer tools sections',
  })
  const body = el('div', { class: 'dtBody' })
  const status = el('span', { role: 'status' })
  const actions = el('div', { class: 'dtFootActions' })
  const close = el('button', {
    class: 'dtClose',
    type: 'button',
    'aria-label': 'Close Developer Tools',
    html: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    onclick: () => dialog.close(),
  })
  dialog.append(
    el('div', { class: 'dtHead' }, [
      el('div', { class: 'dtBrand' }, [
        el('span', { class: 'dtBadge', text: 'DEV' }),
        el('h2', { id: 'dtHeading', text: 'Developer Tools' }),
      ]),
      stats,
      close,
    ]),
    el('div', { class: 'dtShell' }, [nav, body]),
    el('div', { class: 'dtFoot' }, [
      el('div', { class: 'dtStatus' }, [el('span', { class: 'dtDot' }), status]),
      actions,
    ]),
  )

  function setStatus(text) {
    status.textContent = text
  }
  // Runs an action, or explains why it could not and leaves things as they were.
  function attempt(action) {
    try {
      action()
      return true
    } catch (error) {
      setStatus(error.message)
      return false
    }
  }
  function closeAndPlay() {
    keepPlaying = true
    dialog.close()
    resume()
  }

  // Warps and other moves that drop you back into the game.
  function play(action, done, failed) {
    attempt(() => {
      backup.protect()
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

  function reload(next) {
    try {
      sessionStorage.setItem(RETURN, JSON.stringify(next))
    } catch {}
    dialog.close()
    loading.hidden = false
    // Give the message a frame to appear before the page goes away.
    setTimeout(() => location.reload(), 60)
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
    if (!journey.ready) return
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
    const tweaks = active().length
    stats.replaceChildren(
      el('span', { class: 'dtChip' }, [el('b', { text: where })]),
      chip('Rings', snap.counts[0], 300),
      chip('Coins', snap.counts[1], 300),
      chip('Slices', snap.counts[2], 500),
      chip('Slots', snap.slots, 3),
      chip('Levels', snap.cleared, order.length),
    )
    if (tweaks)
      stats.append(
        el('span', { class: 'dtChip mod', text: tweaks + (tweaks === 1 ? ' Tweak' : ' Tweaks') }),
      )
  }
  function drawNav() {
    const badges = {
      powerups: switches.changed(powerSwitches),
      physics: switches.changed(physicsSwitches),
      hud: devHud.config.enabled ? 'ON' : 0,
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
                'aria-selected': String(tab === id),
                onclick: () => {
                  tab = id
                  disarmWipe()
                  body.scrollTop = 0
                  render()
                },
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
    const buttons = []
    if (changes)
      buttons.push(
        button('Discard', '', () => {
          save.discard()
          setStatus('Discarded your save changes')
          render()
        }),
        button('Apply Save Changes', 'primary', () => apply()),
      )
    else {
      if (active().length)
        buttons.push(
          button('Reset Tweaks', 'danger', () => {
            switches.reset()
            hud()
            devHud.refresh()
            setStatus('Reset every slider and switch')
            render()
          }),
        )
      if (backup.testing)
        buttons.push(
          button('Keep This Save', '', () => {
            attempt(() => {
              backup.keep()
              setStatus('This is now your real save')
              render()
            })
          }),
          button('Restore My Save', 'mint', restore),
        )
      buttons.push(
        button('Reload Page', '', () => location.reload()),
        button('Resume Game', 'primary', closeAndPlay),
      )
    }
    actions.replaceChildren(...buttons)
  }
  function render() {
    const snap = {
      ...save.snapshot(),
      mode: session.mode,
      world: region.worldIndex,
      pos: { x: pos.x, y: pos.y, z: pos.z },
    }
    drawStats(snap)
    drawNav()
    TABS.find((t) => t.id === tab).draw(ui, snap)
    drawActions()
    devHud.refresh()
  }

  const ui = {
    game,
    body,
    save,
    warp,
    devHud,
    render,
    setStatus,
    play,
    apply,
    loadPreset,
    setSwitch,

    toggle: (options) => toggleCard(ui, options),
    slider: (options) => sliderControl(ui, options),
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

  function open() {
    save.captureHighland()
    setStatus(
      backup.testing
        ? 'You’re on a test save. Your real one is backed up.'
        : 'Your save is backed up before anything changes.',
    )
    render()
    dialog.showModal()
    positionTrigger()
    close.focus()
  }
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.code !== 'Escape') return
    e.preventDefault()
    dialog.close()
  })
  dialog.addEventListener('close', () => {
    disarmWipe()
    // Redraw the pause card behind, unless we're heading back into the game.
    if (!keepPlaying && !overlay.hidden) menu()
    keepPlaying = false
    positionTrigger()
  })

  // The same actions for the console and browser tests.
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
    save,
    warp,
    switches,
    backup,
    reveal: tide.reveal,
  }

  arrive()
  positionTrigger()
  document.body.dataset.devTools = 'ready'
}
