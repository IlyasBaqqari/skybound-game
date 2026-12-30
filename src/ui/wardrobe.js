import { showRewards, slotArt } from '../progression/rewards.js'
import { sliceSlotCost } from '../player/abilities.js'
import { medals, mastered, earnedGear, gearCourse, sets, setOpen } from '../levels/campaign.js'
import { outfits, outfitStarts } from '../cosmetics/outfits.js'
import { studio } from './studio.js'
import { createGuideCard } from './guide-card.js'
import { marks } from './gear.js'
import { wrapMedal } from './badge.js'
import { play } from '../effects/sound.js'
import '../../styles/wardrobe.css'
import { fileCounts, worldProgress } from '../worlds/format/progress.js'
import { accessible, legacyCount, nextWorld, worlds } from '../worlds/registry.js'

const $ = (id) => document.getElementById(id)
const key = 'skybound-highland-outfits-v1'
const lock =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>'
const sheet =
  '<path fill="currentColor" d="M4 5a3 3 0 0 1 3-3h18a3 3 0 0 1 0 6H7a3 3 0 0 1-3-3Zm3 5h18v17q-4.500 4-9 1t-9 1Z"/>'
const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>'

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
    starts = outfitStarts
  const saved = groups.map(() => new Set())
  const counts = () => [...saved.map((set) => set.size), ...fileCounts()]
  const worldOf = (i) => starts.findLastIndex((start) => i >= start)
  const currencyOf = (area) => (area.slice ? 2 : area.coin ? 1 : 0)
  const allPatterns = [null, ...groups.flat(), ...medals]
  // The wraps on show. The outfit's own colours always come first.
  let patterns = [null]
  const setOf = (i) => sets.findIndex((s) => s.design === i - starts[3])
  const awaitingVisit = (i) => (i === starts[1] || i === starts[2]) && !visited(worldOf(i))
  const available = (i) =>
    i >= starts[3]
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
        shelf.innerHTML = `<div class="kitRow">${i < legacyCount ? worlds[i].name : 'Levels'}</div><div class="cards"></div>`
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
    looks.push(
      sets
        .filter(({ reward }, i) => reward && setOpen(i))
        .map(({ design }) => rows[starts[3] + design]),
    )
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
      medal.innerHTML = wrapMedal(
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
    const { name: world, token } = worldOf(i) < legacyCount ? worlds[worldOf(i)] : {}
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
      (set ? 'Wrap' : i >= starts[3] ? 'Master outfit' : 'Outfit')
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
        card.querySelector('b').textContent = sets[0].ids.length + ' Stripe wraps'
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
    const { reward, design } = sets[medal.set]
    if (reward && (fresh || medal.outfit) && mastered(medal.set)) add(starts[3] + design, null)
    add(equipped, medal)
  }
  function enter(page, fresh) {
    preview ??= studio(rows)
    stock()
    dialog.showModal()
    // The button's own click comes first.
    play('bag_open', { delay: 0.05 })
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
    play('reward')
  }
  const prompt = $('resetPrompt')
  $('resetProgress').onclick = () => prompt.showModal()
  $('cancelReset').onclick = () => prompt.close()
  $('confirmReset').onclick = () => {
    prompt.close()
    eraseAll()
  }
  dialog.onclose = () => {
    play('bag_close', { delay: 0.05 })
    resume()
  }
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
      try {
        preview ??= studio(rows)
      } catch {
        // The browser won't draw a second picture. The game doesn't need this one to start.
        return
      }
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
      const first = groups[index] ? starts[index] : 0,
        end = groups[index] ? starts[index + 1] : 0
      showRewards(index, counts()[index], first, end, preview.portrait)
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
      // World files have no outfits or wraps of their own.
      if (r.file) {
        const progress = worldProgress(worlds[r.file])
        progress.found.add(r.ringId)
        progress.save()
        return
      }
      const index = currencyOf(r.area),
        currency = saved[index]
      if (!r.ringId || currency.has(r.ringId)) return
      currency.add(r.ringId)
      save()
      const opening = nextWorld(index) !== undefined && currency.size === worlds[index].goal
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
      if (!groups[index]) return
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
