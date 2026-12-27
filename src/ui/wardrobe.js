import { showRewards, slotArt } from '../progression/rewards.js'
import { sliceSlotCost } from '../player/abilities.js'
import { medals, mastered, earnedGear, gearCourse, sets, setOpen } from '../levels/campaign.js'
import * as T from 'three'
import { makeRunner, outfits } from '../cosmetics/outfits.js'
import { flightGear } from '../cosmetics/flight-gear.js'
import { createShowcase } from '../cosmetics/showcase.js'
import { createStage } from '../cosmetics/stage.js'
import { createGuideCard } from './guide-card.js'
import { marks } from './gear.js'
import { badge } from './badge.js'
import '../../styles/wardrobe.css'
import { worlds, accessible, threshold } from '../worlds/shared/portal.js'

const $ = (id) => document.getElementById(id)
const key = 'skybound-highland-outfits-v1'
const lock =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>'
const sheet =
  '<path fill="currentColor" d="M4 5a3 3 0 0 1 3-3h18a3 3 0 0 1 0 6H7a3 3 0 0 1-3-3Zm3 5h18v17q-4.500 4-9 1t-9 1Z"/>'
const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>'

// Use the same rig for the wardrobe, the portraits and the game. Render only
// on selection, resizing or dragging, with no second running animation loop.
function studio(rows) {
  const canvas = $('tryOn')
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  // Reading back a shader's log makes the page wait for it to compile.
  gl.debug.checkShaderErrors = false
  const stage = createStage(gl)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const { body, chest, limbs, wear, paint, articulate } = makeRunner()
  const model = new T.Group()
  model.add(body)
  const gear = flightGear(chest, model, paint, limbs)
  const showcase = createShowcase(gl, stage, paint)
  let view = 'outfit',
    roll = { pattern: null, turn: 0 },
    // What the large preview is showing, to put back after drawing small pictures.
    shown = null,
    waiting = []

  scene.add(model, new T.HemisphereLight(0xfffaff, 0xbacfff, 1.76))
  for (const [x, y, z, c, p] of [
    [3, 5, -4, 0xfff6da, 2.16],
    [-2, 3, 3, 0x91dcff, 3.6],
  ]) {
    const light = new T.DirectionalLight(c, p)
    light.position.set(x, y, z)
    scene.add(light)
  }
  // Yaw, lean, roll, arm swings, arm spread, and stride for each silhouette.
  const portraits = [
    [-0.44, 0, 0, -0.22, 0.25, 0.18, 0.21, 0.18],
    [0.51, -0.16, 0.055, 0.92, -0.83, 0.48, 0.34, 0.71],
    [-0.59, 0.04, -0.075, 0.4, 0.11, 1.04, 0.12, -0.32],
    [0.14, -0.036, 0, 0.15, 0.15, 0.46, 0.46, 0.04],
    [0.57, -0.11, 0.105, -0.55, 0.96, 0.28, 0.73, -0.54],
    [-0.38, 0.09, -0.08, 0.6, -0.25, 0.72, 0.48, 0.3],
    [-0.24, -0.14, -0.09, -0.26, 0.42, 1.19, 1.03, 0.35],
    [0.45, 0.06, 0.14, -0.31, 0.57, 0.21, 1.38, -0.4],
    [-0.27, -0.09, 0, 0.46, 0.46, 0.28, 0.28, -0.34],
    [0.32, 0.03, -0.085, 0.01, 0.4, 1.25, 0.85, 0.5],
    [-0.62, -0.24, 0.065, 0.88, -1.04, 0.23, 0.57, 0.89],
    [0.61, -0.12, -0.08, -0.51, 0.17, 0.89, 0.61, 0.42],
    [-0.3, -0.12, -0.068, -0.5, 0.84, 0.36, 0.98, 0.56],
  ]
  function pose(i) {
    const family =
      i < 3 ? 0 : i < 5 ? 1 : i < 8 ? 2 : i < 10 ? 3 : i < 13 ? 4 : i < 16 ? 5 : i < 19 ? 6 : i - 12
    const [angle, lean, roll, left, right, l, r, stride] = portraits[family]
    model.rotation.y = angle
    body.rotation.set(lean, 0, roll)
    body.position.set(Math.sin(roll) * 1.23, 0, -Math.sin(lean) * 1.25)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(stride * k, 0, k * 0.12)
      arm.rotation.set(k < 0 ? left : right, 0, k * (k < 0 ? l : r))
    }
    settle(3)
  }
  function neutral() {
    body.rotation.set(0, 0, 0)
    body.position.set(0, 0, 0)
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(0.13 * k, 0, 0.073 * k)
      arm.rotation.set(-0.16 * k, 0, 0.18 * k)
    }
    settle()
  }
  // Knees, elbows and loose cloth come to rest in the new pose.
  function settle(speed = 1.2) {
    for (let i = 0; i < 3; i++) articulate(1, { speed, wide: view === 'glider', still: true })
  }
  neutral()
  model.rotation.y = -0.44
  function render(w, h, focus, span, { target, lift } = {}) {
    if (!w || !h) return
    const half = span * 0.5
    Object.assign(camera, {
      left: (-half * w) / h,
      right: (half * w) / h,
      top: half,
      bottom: -half,
    })
    camera.position.set(0, focus + (view === 'glider' ? 5 : 1), -7)
    camera.lookAt(0, focus, 0)
    camera.updateProjectionMatrix()
    if (target) stage.picture(scene, camera, target)
    else stage.fill(scene, camera, w, h, lift)
  }
  // Small pictures are painted a few milliseconds at a time, so a long list never holds up
  // the click that opened it. The large preview shares the canvas, so it's drawn again after.
  function paintSoon(jobs) {
    waiting = jobs
    paintSome()
  }
  function paintSome(later) {
    const until = performance.now() + 5
    if (!waiting.length) return
    do waiting.shift()()
    while (waiting.length && performance.now() < until)
    if (later && shown) show(...shown)
    if (waiting.length) requestAnimationFrame(paintSome)
  }
  // Prepare only the visible collection on entry to the outfit tab.
  // A mid-run unlock never needs to draw the wardrobe's thumbnail list.
  function thumbnail(row, i) {
    const angle = model.rotation.y,
      was = view
    view = 'outfit'
    model.rotation.y = -0.44
    gear.display(null)
    wear(i)
    pose(i)
    const thumb = row.querySelector('canvas')
    render(
      thumb.width,
      thumb.height,
      i === 18 ? 1.53 : 1.32,
      i === 18 ? 2.36 : [4, 8, 9, 16, 17, 19, 22, 24].includes(i) ? 2.15 : 1.84,
      { target: thumb },
    )
    row.dataset.painted = 'true'
    neutral()
    model.rotation.y = angle
    view = was
  }
  function thumbnails() {
    const jobs = []
    rows.forEach((row, i) => {
      if (row.isConnected && !row.dataset.painted) jobs.push(() => thumbnail(row, i))
    })
    paintSoon(jobs)
  }
  function size() {
    const scale = Math.min(2, devicePixelRatio * 1.3),
      lift = +getComputedStyle(canvas).getPropertyValue('--lift')
    return [canvas.clientWidth, canvas.clientHeight, lift].map((side) => Math.round(side * scale))
  }
  function draw() {
    const [w, tall, lift] = size(),
      h = tall - lift,
      at = { lift }
    if (h <= 0) return
    if (view === 'roll') showcase.draw('roll', { ...roll, width: w, height: h, lift })
    else if (view === 'glider') render(w, h, 3.08, Math.max(6.9, (7.4 * h) / w), at)
    else render(w, h, 1.04, Math.max(2.74, (1.95 * h) / w), at)
  }
  new ResizeObserver(draw).observe(canvas)
  function turn(angle) {
    // The roll faces the camera from the other side, so it turns the other way.
    if (view === 'roll') roll.turn -= angle
    else model.rotation.y += angle
    draw()
  }
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    turn(-e.movementX * 0.018)
  }
  canvas.onkeydown = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      turn(e.key === 'ArrowRight' ? 0.32 : -0.32)
    }
  }
  function show(index, next = 'outfit', pattern = null) {
    shown = [index, next, pattern]
    if (view !== next)
      model.rotation.y = next === 'outfit' ? -0.44 : Math.PI - (next === 'glider' ? 0.17 : 0.4)
    if (view !== next) roll.turn = 0
    view = next
    wear(index)
    if (view === 'roll') {
      roll.pattern = pattern
      draw()
      return
    }
    gear.apply(pattern, index)
    // Hands up on the lines of a glider. The wingsuit hangs down their back as they stand.
    const up = view === 'glider'
    for (const { leg, arm, k } of limbs) {
      leg.rotation.set(0.13 * k, 0, 0.073 * k)
      arm.rotation.set(up ? 2.28 : -0.16 * k, 0, k * (up ? 0.56 : 0.07))
    }
    settle()
    gear.display(view, false)
    draw()
  }
  // Snapshot the actual rig. The image continues to work when the wardrobe
  // is closed and its preview canvas has no layout dimensions.
  show.thumbnails = thumbnails
  show.paintSoon = paintSoon
  // Compile every shader and send the current outfit over before the first visit.
  show.warm = async (look, pattern) => {
    const [w, h] = size()
    if (w && h) gl.setSize(w, h, false)
    wear(look)
    await gl.compileAsync(scene, camera)
    await showcase.warm(pattern)
    const scrap = document.createElement('canvas')
    scrap.width = scrap.height = 16
    for (const id of ['roll', 'glider', 'wingsuit']) {
      await new Promise((next) => setTimeout(next, 20))
      show.picture(scrap, id, look, null)
    }
  }
  // Equipment, and wraps on their roll, in the player's own colours.
  show.picture = (target, id, look, pattern) => {
    wear(look)
    showcase.picture(target, id, { look, pattern })
  }
  show.unveil = (target, id, time, { look, pattern }) => {
    wear(look)
    showcase.unveil(target, id, time, { look, pattern })
  }
  // An outfit on the runner, or a wrap on its roll.
  show.portrait = (target, look, pattern) => {
    if (pattern) {
      show.picture(target, 'roll', look, pattern)
      return
    }
    model.rotation.y = -0.46
    show(look)
    pose(look)
    render(target.width, target.height, look === 18 ? 1.27 : 1.12, look === 18 ? 2.87 : 2.66, {
      target,
    })
    neutral()
    model.rotation.y = -0.44
  }
  return show
}
export function wardrobe(areas, coinAreas, sliceAreas, equip, resume, startOver, visited, kit) {
  const dialog = $('wardrobe'),
    note = $('lookNote')
  let deferredNotice = false,
    preferGear = false,
    selected = 0,
    equipped = 0,
    preview,
    noticeTimer,
    latest = null
  const groups = [areas, coinAreas, sliceAreas],
    starts = [0, 5, 10, 19]
  const saved = groups.map(() => new Set())
  const counts = () => saved.map((set) => set.size)
  const worldOf = (i) => (i >= 19 ? 3 : i >= 10 ? 2 : i >= 5 ? 1 : 0)
  const currencyOf = (area) => (area.slice ? 2 : area.coin ? 1 : 0)
  const allPatterns = [null, ...groups.flat(), ...medals]
  // The wraps on show. The outfit's own colours always come first.
  let patterns = [null]
  const setOf = (i) => sets.findIndex((s) => s.design === i - 19)
  const awaitingVisit = (i) => (i === starts[1] || i === starts[2]) && !visited(worldOf(i))
  const available = (i) =>
    i >= 19
      ? mastered(setOf(i))
      : !awaitingVisit(i) &&
        accessible(worldOf(i), counts()) &&
        saved[worldOf(i)].size >= outfits[i].cost
  let activeGear = null,
    selectedGear = null,
    latestGear = null,
    gearMode = false,
    kitMode = false,
    view = 'roll'
  const unlocked = (area) =>
    !area || (area.id ? earnedGear(area) : area.total > 0 && area.found === area.total)
  function apply() {
    equip(equipped, activeGear)
  }
  try {
    const data = JSON.parse(localStorage.getItem(key))
    activeGear = allPatterns.slice(1).find((a) => a.name === data?.gear) ?? null
    if (Array.isArray(data?.rings)) saved[0] = new Set(data.rings)
    for (const [i, ids] of [
      [1, data?.coins],
      [2, data?.slices],
    ]) {
      if (!Array.isArray(ids)) continue
      const known = new Set(ids)
      for (const area of groups[i])
        for (let n = 0; n < area.total; n++) {
          const id = area.index + ':' + n
          if (known.has(id)) {
            saved[i].add(id)
            area.found++
          }
        }
    }
    if (Number.isInteger(data?.look) && outfits[data.look]) equipped = data.look
  } catch {}
  function save() {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          rings: [...saved[0]],
          coins: [...saved[1]],
          slices: [...saved[2]],
          look: equipped,
          gear: activeGear?.name,
        }),
      )
    } catch {
      $('saveWarning').hidden = false
    }
  }
  // A square card, like the ones on the Gear page.
  function makeCard(choose) {
    const card = document.createElement('div')
    card.className = 'kitCard'
    card.innerHTML =
      '<button class="kitPick"><canvas width="260" height="208"></canvas><b></b><i>Equipped</i>' +
      `<span class="lock">${lock}</span></button>`
    card.firstChild.onclick = choose
    return card.firstChild
  }
  // `name` is left out for anything still locked.
  function label(row, name, worn, chosen) {
    row.toggleAttribute('data-locked', !name)
    row.setAttribute('aria-pressed', chosen)
    row.querySelector('b').textContent = name || ''
    row.querySelector('i').hidden = !worn
  }
  const rows = outfits.map(({ accent }, i) => {
    const row = makeCard(() => {
      if (available(i)) equipped = i
      wearChoice()
      select(i)
    })
    row.style.setProperty('--tint', accent)
    return row
  })
  const pickGear = (area) => () => {
    if (unlocked(area)) activeGear = area
    wearChoice()
    selectGear(area)
  }
  const gearRows = new Map(allPatterns.map((area) => [area, area && makeCard(pickGear(area))]))
  // What goes with the outfit is one wide card, kept above all the others.
  const match = document.createElement('button')
  match.id = 'matchOutfit'
  match.innerHTML =
    '<canvas width="132" height="108"></canvas><span><b>Match outfit</b><em></em></span>' +
    `<span class="lock">${check}Equipped</span>`
  match.onclick = pickGear(null)
  gearRows.set(null, match)
  $('gearPanel').prepend(match)

  // One heading for each world and one for the levels, with its cards underneath. Nothing
  // here hints at a world, a set of levels or a colour that hasn't been come across yet.
  function shelves(root, groups) {
    root.replaceChildren(
      ...groups.flatMap((cards, i) => {
        if (!cards.length) return []
        const shelf = document.createElement('div')
        shelf.innerHTML = `<div class="kitRow">${worlds[i]?.name ?? 'Levels'}</div><div class="cards"></div>`
        shelf.lastChild.append(...cards.map((card) => card.parentElement))
        return shelf
      }),
    )
  }
  const partial = (area) => !unlocked(area) && !area.id && area.found > 0
  function stock() {
    const looks = [0, 1, 2].map((world) =>
      rows.filter((_, i) => worldOf(i) === world && available(i)),
    )
    looks.push(sets.filter((_, i) => setOpen(i)).map(({ design }) => rows[starts[3] + design]))
    shelves($('looks'), looks)

    const wraps = groups.map((areas) => areas.filter((area) => unlocked(area) || partial(area)))
    wraps.push(medals.filter(({ set }) => setOpen(set)))
    patterns = [null, ...wraps.flat()]
    shelves(
      $('patterns'),
      wraps.map((areas) => areas.map((area) => gearRows.get(area))),
    )
    // A set that's been started shows how far along it is, like a puzzle on the Gear page.
    for (const area of patterns.filter((area) => area && !area.id)) {
      const row = gearRows.get(area)
      row.querySelector('.medal')?.remove()
      if (!partial(area)) continue
      const medal = document.createElement('span')
      medal.className = 'medal'
      medal.innerHTML = badge(
        `<svg viewBox="0 0 32 32" aria-hidden="true">${sheet}</svg>`,
        area.found / area.total,
      )
      row.append(medal)
    }
  }
  // Bring the chosen card to the middle of its list.
  function reveal(card) {
    const list = card.closest('.shelves')
    if (!list) return
    const from = list.getBoundingClientRect(),
      to = card.getBoundingClientRect()
    list.scrollTop += to.top + to.height / 2 - from.top - from.height / 2
  }
  function drawModels() {
    // The wrap comes on its roll. Icons try it on whatever has been found.
    const models = ['roll', ...kit.models]
    if (!unlocked(selectedGear) || !models.includes(view)) view = 'roll'
    $('gearViews').hidden = !gearMode || !unlocked(selectedGear)
    $('gearViews').replaceChildren(
      ...models.map((id) => {
        const button = document.createElement('button')
        button.dataset.model = id
        const name = id === 'roll' ? 'Sheet' : kit.label(id)
        button.innerHTML =
          '<svg viewBox="0 0 32 32" aria-hidden="true">' + (marks[id] || sheet) + '</svg>'
        button.title = name
        button.setAttribute('aria-label', 'Show on ' + name.toLowerCase())
        button.setAttribute('aria-pressed', view === id)
        button.onclick = () => {
          view = id
          selectGear(selectedGear)
        }
        return button
      }),
    )
  }
  // Locked wraps all share one grey roll. The rest are drawn once each.
  let greyRoll = null
  const faceOf = (area) => (unlocked(area) ? area?.name || 'outfit ' + equipped : 'locked')
  function paintRow(row, area) {
    const canvas = row.querySelector('canvas'),
      known = unlocked(area)
    row.dataset.painted = faceOf(area)
    if (known) {
      preview.picture(canvas, 'roll', equipped, area)
      return
    }
    if (!greyRoll) {
      greyRoll = canvas.cloneNode()
      preview.picture(greyRoll, 'roll', equipped, 'locked')
    }
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(greyRoll, 0, 0)
  }
  // How a wrap is earned, which stays on show once it has been.
  function howToEarn(area) {
    if (!area) return ''
    if (area.id) return 'Clear ' + gearCourse(area)
    const { token } = worlds[currencyOf(area)]
    const tally = unlocked(area) ? '' : ' · ' + area.found + ' / ' + area.total
    return 'Find every ' + token + ' in ' + area.name + tally
  }
  function selectGear(area) {
    selectedGear = area
    const look = outfits[equipped],
      known = unlocked(area)
    dialog.style.setProperty('--look', area?.color || look.accent)
    dialog.dataset.world = area?.id ? 3 : area ? currencyOf(area) : 0
    $('lookName').textContent = !known ? 'Locked wrap' : area?.name || look.name
    dialog.classList.toggle('lockedLook', !known)
    drawModels()
    for (const a of patterns) {
      const row = gearRows.get(a)
      row.style.setProperty('--tint', a?.color || look.accent)
      if (a) label(row, unlocked(a) && a.name, a === activeGear, a === area)
    }
    match.querySelector('em').textContent = look.name
    match.toggleAttribute('data-worn', !activeGear)
    match.setAttribute('aria-pressed', !area)
    preview.paintSoon(
      patterns
        .filter((a) => !(a && partial(a)) && gearRows.get(a).dataset.painted !== faceOf(a))
        .map((a) => () => paintRow(gearRows.get(a), a)),
    )
    note.textContent = howToEarn(area)
    preview(equipped, view, known ? area : 'locked')
  }
  function drawKit() {
    kit.draw((canvas, id) => preview.picture(canvas, id, equipped, activeGear), chooseKit, explain)
    dialog.classList.remove('lockedLook')
    dialog.style.setProperty('--look', activeGear?.color || outfits[equipped].accent)
    $('lookName').textContent = kit.name || outfits[equipped].name
    note.textContent = kit.line
    preview(equipped, kit.chosen || 'outfit', activeGear)
  }
  const card = createGuideCard(() => preview, kit.badges)
  const dress = () => ({ look: equipped, pattern: activeGear })
  function explain(id) {
    card.open(id, { look: dress(), done: () => dialog.open && tab('kit') })
  }
  // Wraps mean nothing before there is something to put them on.
  function showWrapTab() {
    $('gearTab').hidden = !kit.models.length
  }
  function chooseKit(id) {
    kit.equip(id)
    drawKit()
    $('kitItems')
      .querySelector('[data-item=' + id + ']')
      .focus({ preventScroll: true })
  }
  // Three pages share the preview: 'kit', 'looks' and 'wraps'. The last two open on what's
  // being worn, or with `fresh` on what has just been unlocked.
  function tab(page, fresh = false) {
    showWrapTab()
    if (page === 'wraps' && !kit.models.length) page = 'looks'
    const gear = page === 'wraps'
    if (gear && !gearMode) view = 'roll'
    gearMode = gear
    kitMode = page === 'kit'
    dialog.classList.toggle('kitMode', kitMode)
    $('kitTab').setAttribute('aria-pressed', kitMode)
    $('kitPanel').hidden = !kitMode
    dialog.classList.toggle('gearMode', gear)
    $('lookTab').setAttribute('aria-pressed', page === 'looks')
    $('gearTab').setAttribute('aria-pressed', gear)
    $('looks').hidden = page !== 'looks'
    $('gearPanel').hidden = !gear
    $('gearViews').hidden = true
    if (kitMode) {
      kit.open()
      drawKit()
    } else if (gear) {
      selectGear(fresh && latestGear ? latestGear : activeGear)
      latestGear = null
      $('gearTab').classList.remove('newLook')
      reveal(gearRows.get(selectedGear))
    } else {
      preview.thumbnails()
      select(fresh && latest !== null ? latest : equipped)
      latest = null
      $('lookTab').classList.remove('newLook')
      reveal(rows[selected])
    }
    $('outfits').classList.toggle('newLook', !!latestGear || latest !== null)
  }
  $('kitTab').onclick = () => tab('kit')
  $('lookTab').onclick = () => tab('looks')
  $('gearTab').onclick = () => tab('wraps')
  function select(i) {
    selected = i
    const { accent, name, cost } = outfits[i]
    const locked = !available(i)
    dialog.dataset.world = worldOf(i)
    dialog.classList.toggle('lockedLook', locked)
    dialog.style.setProperty('--look', locked ? '#8996a3' : accent)
    $('lookName').textContent = locked ? 'Locked outfit' : name
    rows.forEach((row, n) => label(row, available(n) && outfits[n].name, n === equipped, i === n))
    const { name: world, token } = worlds[worldOf(i)] ?? {}
    note.textContent = !world
      ? 'Clear every level in ' + sets[setOf(i)].title
      : cost
        ? `Collect ${cost} ${token}s in ${world}`
        : i
          ? 'Visit ' + world
          : 'Yours from the start'
    preview(i)
  }
  // Clicking anything unlocked puts it on straight away.
  function wearChoice() {
    apply()
    save()
  }
  function prizeCard(i, set, reason, fresh = true) {
    const card = document.createElement('span')
    card.className = 'prizeCard'
    const tint = set?.color || outfits[i].accent
    card.style.setProperty('--prize', tint)
    card.innerHTML =
      '<canvas width="208" height="208"></canvas><span><small></small><b></b><em></em></span>'
    card.querySelector('small').textContent =
      (fresh ? 'Unlocked' : 'Earned') +
      ' · ' +
      (set ? 'Wrap' : i >= 19 ? 'Master outfit' : 'Outfit')
    card.querySelector('b').textContent = set?.name || outfits[i].name
    card.querySelector('em').textContent = reason
    preview ??= studio(rows)
    preview.portrait(card.firstChild, i, set)
    return card
  }
  function levelReward(medal, fresh) {
    const panel = $('levelLoot')
    panel.replaceChildren()
    if (medal.set === 0 && !medal.outfit) return
    function add(look, gear) {
      const btn = document.createElement('button')
      const detail = gear ? 'Cleared ' + medal.title : 'Mastered ' + sets[medal.set].title
      const card = prizeCard(look, gear, detail, fresh)
      if (gear && medal.set === 0) {
        card.querySelector('b').textContent = '4 Stripe wraps'
        card.querySelector('em').innerHTML =
          medals
            .filter((m) => m.set === 0)
            .map((m) => '<span style="color:' + m.color + '">●</span>')
            .join(' ') + ' &nbsp; Footwork'
      }
      btn.append(card)
      btn.title = 'View in Outfits'
      btn.onclick = () => {
        if (gear) latestGear = gear
        else latest = look
        enter(gear ? 'wraps' : 'looks', true)
      }
      // Without equipment the wrap is still announced, but has nowhere to go yet.
      if (gear && !kit.models.length) {
        btn.disabled = true
        btn.title = 'Find some gear to use this wrap'
      }
      panel.append(btn)
    }
    if ((fresh || medal.outfit) && mastered(medal.set)) add(starts[3] + medal.design, null)
    add(equipped, medal)
  }
  function enter(page, fresh) {
    preview ??= studio(rows)
    stock()
    dialog.showModal()
    tab(page, fresh)
  }
  function hideNotice() {
    delete $('unlocked').dataset.slot
    deferredNotice = false
    clearTimeout(noticeTimer)
    $('unlocked').hidden = true
  }
  $('closeLooks').onclick = () => dialog.close()
  function showUnlocks(index, count, i, set, slot) {
    const rewards = []
    const currencyName = worlds[index].token + 's'
    if (slot) {
      const card = document.createElement('span')
      card.className = 'prizeCard slotPrize'
      card.innerHTML =
        slotArt +
        '<span><small>Unlocked · Storage</small><b>Extra power slot</b><em>' +
        sliceSlotCost +
        ' slices · Solara Isles</em></span>'
      rewards.push(card)
      $('unlocked').dataset.slot = 'true'
    }
    if (i > 0) {
      latest = i
      $('lookTab').classList.add('newLook')
      rewards.push(prizeCard(i, null, count + ' ' + currencyName + ' · ' + worlds[index].name))
    }
    if (set) {
      latestGear = set
      $('gearTab').classList.add('newLook')
      rewards.push(
        prizeCard(equipped, set, 'All ' + set.total + ' ' + currencyName + ' · ' + set.name),
      )
    }
    if (i > 0 || set) $('outfits').classList.add('newLook')
    $('reward').replaceChildren(...rewards)
    $('unlocked').style.setProperty('--look', slot ? '#69ffda' : set?.color || outfits[i].accent)
  }

  function announce() {
    clearTimeout(noticeTimer)
    $('unlocked').hidden = false
    noticeTimer = setTimeout(hideNotice, 4600)
  }
  const prompt = $('resetPrompt')
  $('resetProgress').onclick = () => prompt.showModal()
  $('cancelReset').onclick = () => prompt.close()
  $('confirmReset').onclick = () => {
    prompt.close()
    eraseAll()
  }
  dialog.onclose = resume
  function eraseAll() {
    try {
      localStorage.removeItem(key)
    } catch {
      $('saveWarning').hidden = false
    }
    for (const set of saved) set.clear()
    for (const a of groups.flat()) a.found = 0
    equipped = selected = 0
    activeGear = selectedGear = latestGear = latest = null
    preferGear = gearMode = false
    view = 'roll'
    hideNotice()
    for (const id of ['outfits', 'lookTab', 'gearTab']) $(id).classList.remove('newLook')
    apply()
    startOver()
  }
  return {
    // Get the wardrobe ready while the loading screen is up.
    warm() {
      preview ??= studio(rows)
      // Lay the page out unseen for a moment, so the preview can be given its real size.
      dialog.classList.add('measuring')
      preview.warm(equipped, areas[0])
      dialog.classList.remove('measuring')
    },
    // Play the reveal for equipment that has just been found.
    unveil(id, done) {
      preview ??= studio(rows)
      card.open(id, { look: dress(), found: true, done })
    },
    get counts() {
      return counts()
    },
    get slices() {
      return saved[2].size
    },
    rewards(index) {
      hideNotice()
      preview ??= studio(rows)
      showRewards(index, saved[index].size, starts[index], starts[index + 1], preview.portrait)
    },
    restore(rings, index) {
      // Stable world positions prevent a ring being earned twice after a rebuild.
      const collected = new Set(),
        order = groups[index].map(() => 0)
      for (const r of rings) {
        r.ringId = index
          ? r.area.index + ':' + order[r.area.index]++
          : r.position
              .toArray()
              .map((v) => v.toFixed(2))
              .join(',')
        if (!saved[index].has(r.ringId)) continue
        collected.add(r.ringId)
        r.visible = false
        r.area.found++
      }
      saved[index] = collected
      if (!available(equipped)) equipped = 0
      if (!unlocked(activeGear)) activeGear = null
      apply()
      return collected.size
    },
    collect(r) {
      const index = currencyOf(r.area),
        currency = saved[index]
      if (!r.ringId || currency.has(r.ringId)) return
      currency.add(r.ringId)
      save()
      const opening = index < 2 && currency.size === threshold
      const i = outfits.findIndex((o, n) => worldOf(n) === index && o.cost === currency.size)
      const set = unlocked(r.area) ? r.area : null
      const slot = index === 2 && currency.size === sliceSlotCost
      const hasReward = i > 0 || set || slot
      if (opening || hasReward) hideNotice()
      if (!hasReward) return
      preferGear = i < 1
      showUnlocks(index, currency.size, i, set, slot)
      deferredNotice = opening
      if (!opening) announce()
    },
    afterReveal() {
      // A colour set can still finish on the same pickup as the portal.
      if (deferredNotice) {
        deferredNotice = false
        announce()
      }
    },
    arrival(index) {
      const i = starts[index]
      hideNotice()
      latest = i
      preferGear = false
      $('lookTab').classList.add('newLook')
      $('outfits').classList.add('newLook')
      $('reward').replaceChildren(prizeCard(i, null, 'First visit · ' + worlds[index].name))
      $('unlocked').style.setProperty('--look', outfits[i].accent)
      announce()
    },
    hideNotice,
    levelReward,
    // G swaps to the Gear page, or closes the menu from it.
    toggleKit() {
      if (kitMode) dialog.close()
      else tab('kit')
    },
    // `reward` goes to what has just been unlocked instead of `page`.
    open(page, reward = false) {
      hideNotice()
      $('outfits').classList.remove('newLook')
      enter(reward ? (preferGear && latestGear ? 'wraps' : 'looks') : page, reward)
    },
    get active() {
      return dialog.open
    },
  }
}
