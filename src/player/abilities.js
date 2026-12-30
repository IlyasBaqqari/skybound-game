import * as T from 'three'
import progression from '../worlds/progression.json'
import { mechanics } from '../core/mechanics.js'
import { createBadges } from './badges.js'
import { createOrb } from '../effects/orb.js'
import { drawSlot, fillCase, pulse } from '../ui/power-case.js'
import { types } from './powers.js'
import { drawFlowBar } from '../ui/flow-bar.js'
import { flowInFlight } from '../ui/flow-text.js'

export { glyphs, powerIcon, types } from './powers.js'
export const sliceSlotCost = progression.worlds.find((world) => world.id === 'solara-isles')
  .rewards['Extra power slot']
// The first puzzle solved opens a slot and enough slices add another, in either order.
export const slotsEarned = (solved, slices) => Number(solved >= 1) + Number(slices >= sliceSlotCost)
export const mostSlots = slotsEarned(Object.keys(types).length, sliceSlotCost)
const $ = (id) => document.getElementById(id)
const meter = $('bank')
// Playground pickups are only a few pixels tall beyond this many metres.
const viewRange = 180
export class Abilities {
  constructor(world) {
    this.world = world
    this.has = () => false
    this.sliceCount = () => 0
    this.banked = () => false
    this.running = () => false
    this.items = []
    this.badges = createBadges()
    // When the pickups were last drawn, and the seconds since the time before.
    this.drawn = 0
    this.frame = 0
    this.reset()
  }
  reset(level = 0) {
    this.inLevel = !!level
    // Storage in the advanced trials is sized to the longest transfer.
    this.trialSlots = level === 26 ? 3 : [24, 25, 13].includes(level) ? 2 : 0
    this.stage = 0
    this.borrowed = this.lost = null
    this.closing = 0
    this.lent = false
    this.flash = 0
    this.points = 0
    this.flowing = false
    this.stack = []
    this.charge = null
    for (const item of this.items) item.root.removeFromParent()
    this.items.length = 0
  }
  link(n) {
    const { chainStart, chainNext } = mechanics.flow
    return n >= 3 ? this.gain(n === 3 ? chainStart : chainNext) : 0
  }
  get solved() {
    return Number(this.has('jump')) + Number(this.has('dash')) + Number(this.has('surf'))
  }
  // Playground powers normally wait for their puzzle.
  owns(kind) {
    return !mechanics.storage.needsPuzzle || this.has(kind)
  }
  get capacity() {
    const earned = slotsEarned(this.solved, this.sliceCount())
    const free = !earned && !mechanics.storage.needsPuzzle ? 1 : 0
    return Math.min(mechanics.storage.maxSlots, earned + free + mechanics.storage.extraSlots)
  }
  // A borrowed power goes before the stored ones, as it won't last. A banked jump is already
  // on its way, so it stays first.
  get borrowing() {
    return !!this.borrowed && !this.banked()
  }
  get armed() {
    return (this.borrowing ? this.borrowed.kind : this.stack[0]) ?? null
  }
  // What a power can do here. It's level I until its badge says otherwise, and courses lend
  // level II, whatever has been earned.
  level(kind) {
    if (this.inLevel) return 2
    return this.owns(kind) ? this.badges.level(kind) : 1
  }
  // Two charge stages from level II. Marked launch pads also lend the second one,
  // because their landings are that far away.
  get twoStage() {
    return this.lent || this.level(this.armed) > 1
  }
  get duration() {
    const { superJump, superDash } = mechanics
    const power = this.armed === 'jump' ? superJump : this.armed === 'dash' ? superDash : null
    return power ? (this.twoStage ? power.chargeTime : power.stageOneTime) : 1
  }
  // Points banked while Flow Charge runs would start the next one early.
  // Returns how many of them fitted.
  gain(n) {
    if (this.flowing) return 0
    const before = this.points
    this.points = Math.min(mechanics.flow.gaugeSize, before + n)
    return this.points - before
  }
  // Whether a chain has anywhere to put its Flow.
  get hasRoom() {
    return !this.flowing && !this.full
  }
  get full() {
    return this.points >= mechanics.flow.gaugeSize
  }
  burst(kind) {
    this.last = kind
    this.flash = 0.47
  }
  get slots() {
    return this.inLevel ? this.trialSlots || 1 : this.capacity
  }
  // Full storage turns pickups away. The Playground holds one of each power, or
  // two of any at badge level III.
  refuses(kind) {
    const held = this.stack.filter((other) => other === kind).length
    const limit = this.inLevel ? Infinity : this.level(kind) > 2 ? 2 : 1
    return held >= limit || this.stack.length >= this.slots
  }
  // A borrowed power takes up a slot like any other.
  get held() {
    return this.stack.length + Number(!!this.borrowed)
  }
  // It has somewhere to go even before there's any storage, and can take over a stored power's
  // slot, but not a banked jump's.
  get canBorrow() {
    if (this.borrowed || this.charge !== null) return false
    return this.held < Math.max(1, this.slots) || this.stack.length > Number(this.banked())
  }
  // The newest power goes to the front, to be used first. One already charging or banked keeps
  // its place until it's fired. A borrowed power gives up the last slot to one that will keep.
  store(kind) {
    if (this.refuses(kind)) return false
    if (this.held >= this.slots) this.endBorrow()
    const inUse = this.charge !== null || this.banked()
    this.stack.splice(inUse ? 1 : 0, 0, kind)
    this.onTake?.(types[kind].color)
    return true
  }
  // Before its badge is earned, a power can be held for a few seconds, one at a time. It fills a
  // free slot, or replaces the newest stored power when there isn't one. `giveBack` lets its
  // pickup return.
  borrow(kind, giveBack) {
    if (!this.canBorrow) return false
    if (this.held >= Math.max(1, this.slots)) this.stack.splice(Number(this.banked()), 1)
    this.borrowed = { kind, left: mechanics.pickups.borrowTime, giveBack }
    this.closing = 0
    this.onTake?.(types[kind].color)
    return true
  }
  endBorrow() {
    this.borrowed?.giveBack()
    this.borrowed = null
  }
  // Gone without being used, so it zips shut.
  loseBorrow() {
    if (!this.borrowed) return
    this.lost = this.borrowed.kind
    this.endBorrow()
    this.closing = mechanics.pickups.borrowClose
  }
  spend() {
    if (!mechanics.storage.powersAreSpent) return
    if (this.borrowing) this.endBorrow()
    else this.stack.shift()
  }
  get fraction() {
    return Math.min(1, (this.charge || 0) / this.duration)
  }
  // How far through the charge stage one arrives. Stage two takes all of it.
  get stageOneAt() {
    if (!this.twoStage) return 1
    const { superJump, superDash } = mechanics
    const { stageOneTime, chargeTime } = this.armed === 'dash' ? superDash : superJump
    return stageOneTime / chargeTime
  }
  get chargeStage() {
    if (this.charge === null) return 0
    if (this.twoStage && this.fraction >= 1 - 1e-6) return 2
    return this.fraction >= this.stageOneAt - 1e-6 ? 1 : 0
  }
  // Where the aiming ghost stands. It leaves the runner and passes each stage's
  // distance as that stage arrives.
  get reach() {
    const { stageOneDistance, stageTwoDistance } = mechanics.superDash
    const { fraction, stageOneAt } = this
    return !this.twoStage || fraction < stageOneAt
      ? stageOneDistance * (fraction / stageOneAt)
      : T.MathUtils.mapLinear(fraction, stageOneAt, 1, stageOneDistance, stageTwoDistance)
  }
  // The furthest a dash can go from here, which is as far as it needs plotting.
  get longestDash() {
    const { stageOneDistance, stageTwoDistance } = mechanics.superDash
    return this.twoStage ? stageTwoDistance : stageOneDistance
  }
  get distance() {
    if (!this.armed) return 0
    const { superJump, superDash, superRun } = mechanics
    const full = this.chargeStage === 2
    if (this.armed === 'jump') return full ? superJump.stageTwoHeight : superJump.stageOneHeight
    if (this.armed === 'dash') return full ? superDash.stageTwoDistance : superDash.stageOneDistance
    return superRun.duration
  }
  place(kind, x, y, z, levelPad = null) {
    this.add({ kind, x, y: y + 1.55, z, pad: levelPad })
  }
  // The player must move into these, even when spawning on their launch deck.
  placeRun(x, y, z, refill = false, after = null) {
    this.add({ kind: 'surf', x, y: y + 1.95, z, refill, after })
  }
  add(item) {
    const orb = createOrb(item.kind, types[item.kind].color)
    this.world.add(orb.mesh)
    this.items.push({ ...item, orb, root: orb.mesh, cooldown: 0 })
  }
  // Touching a Super Run in the Playground while one is in use starts it again, so there's no
  // need for room to store it. Courses are timed around storing theirs.
  renews(kind) {
    return kind === 'surf' && !this.inLevel && this.running()
  }
  // The Playground turns away a power there's no room for. Courses always make room.
  turnsAway(kind) {
    if (this.renews(kind)) return false
    return (
      !this.inLevel &&
      (this.owns(kind) ? this.refuses(kind) : this.charge === null && !this.canBorrow)
    )
  }
  // Whether touching a pickup now would do anything.
  ready(item) {
    if (item.cooldown > 0 || (item.pad && item.claimed)) return false
    return !(item.after && !this.stack.includes(item.after)) && !this.turnsAway(item.kind)
  }
  // Course pads lend their power. Leftovers are cleared unless the pad adds to
  // a marked sequence.
  lend(item) {
    if (this.inLevel && !item.after && !(item.pad?.relay && !item.pad.firstPower))
      this.stack.length = 0
  }
  tick(dt, pos, ground, allowed) {
    this.flash = Math.max(0, this.flash - dt)
    this.closing = Math.max(0, this.closing - dt)
    // Charging a borrowed power stops the clock, which carries on if the charge is cancelled.
    if (this.charge !== null) this.charge = Math.min(this.duration, this.charge + dt)
    else if (this.borrowed && (this.borrowed.left -= dt) <= 0) this.loseBorrow()
    if (this.chargeStage !== this.stage) {
      this.stage = this.chargeStage
      if (this.stage) this.onStage?.(this.stage)
    }
    for (const item of this.items) {
      item.cooldown = Math.max(0, item.cooldown - dt)
      // Entering a pad grants one power. Waiting on it cannot fill the stack.
      if (item.pad && ground !== item.pad) {
        item.claimed = false
        continue
      }
      if (!allowed || this.charge !== null || item.cooldown > 0) continue
      const locked = !this.inLevel && !this.owns(item.kind)
      const renewed = this.renews(item.kind)
      if (locked && !this.canBorrow && !renewed) continue
      if (item.pad) {
        if (item.claimed) continue
        item.claimed = true
      } else if (
        Math.abs(pos.y + 1.55 - item.y) > (item.refill ? 3.2 : 1.7) ||
        Math.hypot(pos.x - item.x, pos.z - item.z) >
          (item.refill ? 3.8 : item.kind === 'surf' ? 2.15 : 1.55)
      ) {
        item.taken = false
        continue
      }
      // A collected pickup also waits until the player has moved off it.
      if (item.taken) continue
      // Some course pickups only count once an earlier one is stored.
      if (item.after && !this.stack.includes(item.after)) continue
      const { powerReturn, padReturn, borrowReturn } = mechanics.pickups
      if (this.refuel?.(item)) item.cooldown = Infinity
      else if (renewed) {
        this.renew()
        item.taken = !item.pad
        item.cooldown = locked ? borrowReturn : powerReturn
      } else if (locked)
        this.borrow(item.kind, () => {
          item.cooldown = borrowReturn
          item.claimed = false
        })
      else {
        this.lend(item)
        if (!this.store(item.kind)) continue
        item.taken = !item.pad
        item.cooldown = !this.inLevel ? powerReturn : item.pad ? padReturn : Infinity
      }
    }
  }
  draw(yaw, remaining = 0, span = 20, grade = 0, flowTime = 0, banked = 0, pos = null) {
    const now = performance.now(),
      time = now * 0.003
    this.frame = Math.min(0.1, (now - this.drawn) / 1000)
    this.drawn = now
    for (const p of this.items) {
      const distance = pos ? Math.hypot(pos.x - p.x, pos.y - p.y, pos.z - p.z) : 0
      const far = !this.inLevel && distance > viewRange
      p.open = this.ready(p)
      if (far) {
        p.root.visible = false
        continue
      }
      p.root.position.set(p.x, p.y + 0.18 * Math.sin(time + p.x), p.z)
      p.orb.show(p.open, p.cooldown === Infinity, now * 0.001, this.frame)
    }
    // A Flow Charge drains the bar smoothly. Points still flying in from a jump don't show yet.
    const size = mechanics.flow.gaugeSize,
      stored = flowTime
        ? (size * flowTime) / mechanics.flow.chargeTime
        : this.points - flowInFlight()
    drawFlowBar(stored, flowTime > 0, this.frame)
    const full = stored >= size && !flowTime
    meter.classList.toggle('full', full)
    meter.classList.toggle('flowing', flowTime > 0)
    $('flowKey').hidden = !full
    const charging = this.charge !== null,
      running = remaining > 0 && !charging && !banked,
      closing = this.closing > 0,
      brief = this.borrowed?.kind ?? (closing ? this.lost : null)
    const reading = {
      stage: this.chargeStage,
      stageOne: this.stageOneAt,
      label: ['Hold', 'I', 'II'][this.chargeStage],
      fill: this.charge / this.duration,
    }

    const slots = this.inLevel ? this.trialSlots : this.capacity,
      idle = !running && !charging && !banked,
      kind = running ? 'surf' : idle && brief ? brief : this.armed
    const active = charging
      ? this.armed
      : banked
        ? kind
        : this.flash
          ? this.last
          : running
            ? 'surf'
            : null
    $('aura').hidden = !active
    if (active) {
      $('aura').style.color = types[active].color
      $('aura').style.opacity = running
        ? 0.4
        : charging
          ? [0.3, 0.6, 0.95][this.chargeStage]
          : banked
            ? 0.6
            : this.flash * 1.72
    }
    // A run keeps its icon until it ends, but takes up no storage, so the case makes room for it.
    // It gives up first place only while a power charges or a jump is banked.
    const held = this.stack.map((kind) => ({ kind }))
    // A borrowed power shows for a moment after it's lost, unless its slot has gone to another.
    if (brief && held.length < Math.max(1, slots))
      held.splice(Number(banked > 0), 0, { kind: brief, brief: true })
    if (remaining > 0) held.splice(Number(charging || banked > 0), 0, { kind: 'surf', run: true })
    const nextAt = held.findIndex((power) => !power.run)
    const ready = $('ready')
    ready.hidden = !held.length && !slots
    ready.classList.toggle('charging', charging || banked > 0)
    ready.classList.toggle('banked', banked > 0)
    ready.classList.toggle('running', running)
    // With no storage to stay open for, the case goes with a lost power.
    const shutting = closing && !slots && !running && !banked
    ready.classList.toggle('borrowed', shutting || (!!this.borrowed && !running && !banked))
    ready.classList.toggle('lost', shutting)
    ready.style.setProperty('--close', mechanics.pickups.borrowClose + 's')
    if (this.borrowed) ready.style.setProperty('--pulse', pulse(this.borrowed.left).toFixed(3))
    if (ready.hidden) return
    // The newest is on the left and stands out. It's next, unless a run is under way.
    const icons = $('stack').children
    const shown = Math.max(1, slots, held.length)
    ready.style.setProperty('--slots', shown)
    for (let i = 0; i < icons.length; i++) {
      const power = held[i]
      icons[i].hidden = i >= shown
      icons[i].classList.toggle('borrowed', !!power?.brief && !closing)
      icons[i].classList.toggle('lost', !!power?.brief && closing && !shutting)
      drawSlot(icons[i], power?.kind, power?.run ? 'Running' : i === nextAt ? 'Next power' : '')
    }
    const color = types[kind]?.color ?? '#b5c8db'
    // A steep climb burns through a run faster, and turns it redder.
    const burn = Math.round(T.MathUtils.clamp(grade, 0, 1) * 20) / 20
    fillCase({
      color,
      live: running ? `hsl(${48 - 34 * burn} 100% ${56 - 6 * burn}%)` : color,
      ...(charging
        ? reading
        : banked
          ? {
              stage: 2,
              stageOne: this.stageOneAt,
              label: Math.ceil(banked) + ' s',
              fill: banked / mechanics.superJump.bankTime,
            }
          : { fill: running ? remaining / span : Number(!!brief) }),
    })
  }
}
