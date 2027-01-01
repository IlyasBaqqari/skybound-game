import * as T from 'three'
import { flagsOf } from '../worlds/format/format.js'
import progression from '../worlds/progression.json'
import { mechanics } from '../core/mechanics.js'
import { createBadges } from './badges.js'
import { createOrb } from '../effects/orb.js'
import { beats, drawSlot, fillCase, leaving, pulse } from '../ui/power-case.js'
import { types } from './powers.js'
import { drawFlowBar } from '../ui/flow-bar.js'
import { flowInFlight } from '../ui/flow-text.js'
import { play } from '../effects/sound.js'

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
    // Every pickup in the order it was built, and the ones that are in the world for now.
    this.built = []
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
    this.remove(this.built)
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
  get armed() {
    return this.stack[0] ?? null
  }
  // What a power can do here. It's level I until its badge says otherwise, and courses lend
  // level II, whatever has been earned.
  level(kind) {
    if (this.inLevel) return 2
    return this.owns(kind) ? this.badges.level(kind) : 1
  }
  // Two charge stages from level II. A pickup with `fullCharge` also lends the second one.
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
  // There's always one slot's worth of room, for borrowing a power before there's any storage.
  get room() {
    return Math.max(1, this.slots)
  }
  // How many powers at the front can't be moved, as one is charging or banked.
  get inUse() {
    return Number(this.charge !== null || this.banked())
  }
  // The Playground holds one of each power, or two of any at badge level III. When it's full the
  // oldest makes way, so only a power in use can keep others out. Courses are timed around what
  // they hand out, so they keep what they hold.
  refuses(kind) {
    if (this.inLevel) return this.stack.length >= this.slots
    const held = this.stack.filter((other) => other === kind).length
    return held >= (this.level(kind) > 2 ? 2 : 1) || this.inUse >= this.room
  }
  // The newest power goes to the front, to be used first, and moves the others along. One already
  // charging or banked keeps its place until it's fired. A borrowed one never moves along. It goes.
  store(kind, sound = 'power_pickup') {
    if (this.refuses(kind)) return false
    if (this.borrowed) this.endBorrow()
    if (this.stack.length >= this.room) this.stack.pop()
    this.stack.splice(this.inUse, 0, kind)
    this.onTake?.(types[kind].color)
    play(sound)
    return true
  }
  // Before its badge is earned, a power is stored like any other, but only for a few seconds and
  // until the next one's taken. `giveBack` lets its pickup return.
  borrow(kind, giveBack) {
    if (!this.store(kind, 'borrow_take')) return false
    this.borrowed = { kind, left: mechanics.pickups.borrowTime, giveBack }
    this.closing = 0
    return true
  }
  endBorrow() {
    const { kind, giveBack } = this.borrowed
    const at = this.stack.indexOf(kind)
    if (at >= 0) this.stack.splice(at, 1)
    this.borrowed = null
    giveBack()
  }
  // Gone without being used. The case stays lit in its colour while it zips shut.
  loseBorrow() {
    if (!this.borrowed) return
    this.lost = this.borrowed.kind
    this.endBorrow()
    this.closing = mechanics.pickups.borrowClose
  }
  spend() {
    if (!mechanics.storage.powersAreSpent) return
    if (this.borrowed?.kind === this.armed) this.endBorrow()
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
  // Every pickup can carry three flags, which Studio can change:
  // - `essential`: the way on needs it, so it always comes back quickly. The rest take their time
  //   once their badge is earned.
  // - `fullCharge`: it lends the second charge stage to anyone charging beside it, because the
  //   landing is that far away. Super Run has no stages, so it makes no difference there.
  // - `needsBadge`: it only appears once its badge is earned.
  // With a `pad`, standing anywhere on that platform takes the power.
  place(kind, x, y, z, { pad = null, ...flags } = {}) {
    this.add({ kind, x, y: y + 1.55, z, pad, ...flagsOf(flags) })
  }
  // A marked deck whose next landing can only be reached with this power, at full charge.
  placeLaunch(kind, pad) {
    this.place(kind, pad.x, pad.y, pad.z, { pad, essential: true, fullCharge: true })
  }
  // The player must move into these, even when spawning on their launch deck. A `refill` tops up
  // a run in progress, and `after` is a power that has to be stored first.
  placeRun(x, y, z, { refill = false, after = null, ...flags } = {}) {
    const given = { ...flagsOf(flags), fullCharge: false }
    this.add({ kind: 'surf', x, y: y + 1.95, z, refill, after, ...given })
  }
  // One made in Studio, with whichever flags it has.
  put(kind, o) {
    if (kind === 'surf') this.placeRun(o.x, o.y, o.z, o)
    else this.place(kind, o.x, o.y, o.z, o)
  }
  add(item) {
    const orb = createOrb(item.kind, types[item.kind].color)
    this.world.add(orb.mesh)
    const added = { ...item, orb, root: orb.mesh, cooldown: 0 }
    this.built.push(added)
    this.items.push(added)
  }
  remove(list) {
    for (const { root } of list) root.removeFromParent()
    this.built = this.built.filter((item) => !list.includes(item))
    this.items = this.items.filter((item) => !list.includes(item))
  }
  // Courses lend their powers, so nothing waits there.
  waits({ kind = 'surf', needsBadge }) {
    return !!needsBadge && !this.inLevel && !this.owns(kind)
  }
  // Keep the pickups that wait for a badge out of the world until it's earned. It runs when a
  // world is built and when a puzzle is finished. Studio wants `all` of them while editing.
  settle(all = false) {
    this.items = this.built.filter((item) => all || !this.waits(item))
    for (const item of this.built) {
      item.root.visible = this.items.includes(item)
      if (all) item.orb.show(true, false, 0, 1)
    }
  }
  // Seconds until a pickup taken in a world comes back.
  returnTime({ kind = 'surf', essential }) {
    const { powerReturn, quickReturn } = mechanics.pickups
    return essential || !this.owns(kind) ? quickReturn : powerReturn
  }
  // Whether a charge started here is lent its second stage by a pickup.
  lends(ground, pos) {
    return this.items.some((item) => {
      if (!item.fullCharge || item.kind !== this.armed) return false
      if (item.pad) return item.pad === ground
      const level = item.y - 1.55
      if (Math.abs(pos.y - level) > 1.7) return false
      if (Math.hypot(pos.x - item.x, pos.z - item.z) <= mechanics.pickups.lendReach) return true
      return (
        Math.abs(ground.y - level) < 0.6 &&
        Math.abs(item.x - ground.x) <= ground.w / 2 &&
        Math.abs(item.z - ground.z) <= ground.d / 2
      )
    })
  }
  // Touching a Super Run in the Playground while one is in use starts it again, so there's no
  // need for room to store it. Courses are timed around storing theirs.
  renews(kind) {
    return kind === 'surf' && !this.inLevel && this.running()
  }
  // Courses always make room.
  turnsAway(kind) {
    if (this.renews(kind)) return false
    return !this.inLevel && this.refuses(kind)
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
    if (this.charge !== null) this.charge = Math.min(this.duration, this.charge + dt)
    // Charging a borrowed power stops its clock, which carries on if the charge is cancelled.
    if (this.borrowed && this.charge === null) {
      const before = Math.floor(beats(this.borrowed.left))
      this.borrowed.left -= dt
      const { left } = this.borrowed
      if (left <= 0) {
        this.loseBorrow()
        play('borrow_lost')
      } else if (Math.floor(beats(left)) > before) {
        // Each pulse of the case is heard too, and they get more urgent.
        const gone = 1 - left / mechanics.pickups.borrowTime
        play('borrow_beat', { gain: 0.6 + 0.4 * gone, rate: 1 + 0.12 * gone })
      }
    }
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
      if (locked && this.refuses(item.kind) && !renewed) continue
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
      if (this.refuel?.(item)) item.cooldown = Infinity
      else if (renewed) {
        this.renew()
        item.taken = !item.pad
        item.cooldown = this.returnTime(item)
      } else if (locked)
        this.borrow(item.kind, () => {
          item.cooldown = this.returnTime(item)
          item.claimed = false
        })
      else {
        this.lend(item)
        if (!this.store(item.kind)) continue
        item.taken = !item.pad
        if (!this.inLevel) item.cooldown = this.returnTime(item)
        else item.cooldown = item.essential ? mechanics.pickups.courseReturn : Infinity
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
      lost = this.closing > 0 ? this.lost : null
    const reading = {
      stage: this.chargeStage,
      stageOne: this.stageOneAt,
      label: ['Hold', 'I', 'II'][this.chargeStage],
      fill: this.charge / this.duration,
    }

    const slots = this.inLevel ? this.trialSlots : this.capacity,
      idle = !running && !charging && !banked,
      // A borrowed power lights up the case, and it fades out just after it's lost.
      borrowed = !!this.borrowed && !running && !banked,
      brief = idle ? (borrowed ? this.armed : lost) : null,
      kind = running ? 'surf' : (brief ?? this.armed)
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
    const held = this.stack.map((kind) => ({ kind, brief: kind === this.borrowed?.kind }))
    // With no storage to stay open for, the case zips shut with a lost power still in it.
    const shutting = !!lost && !slots && idle && !held.length
    if (shutting) held.push({ kind: lost })
    if (remaining > 0) held.splice(Number(charging || banked > 0), 0, { kind: 'surf', run: true })
    const nextAt = held.findIndex((power) => !power.run)
    const ready = $('ready')
    ready.hidden = !held.length && !slots
    ready.classList.toggle('charging', charging || banked > 0)
    ready.classList.toggle('banked', banked > 0)
    ready.classList.toggle('running', running)
    ready.classList.toggle('borrowed', shutting || borrowed)
    ready.classList.toggle('lost', shutting)
    if (this.borrowed) ready.style.setProperty('--pulse', pulse(this.borrowed.left).toFixed(3))
    ready.style.setProperty('--close', mechanics.pickups.borrowClose + 's')
    ready.style.setProperty('--swap', mechanics.pickups.swapTime + 's')
    // The newest is on the left and stands out. It's next, unless a run is under way.
    const icons = $('stack').children
    const shown = ready.hidden ? 0 : Math.max(1, slots, held.length)
    ready.style.setProperty('--slots', shown)
    // Nothing grows into a slot until every power on the move has left its old one.
    const change = ready.hidden ? 'cut' : leaving(icons, held) ? 'wait' : ''
    for (let i = 0; i < icons.length; i++) {
      const power = held[i]
      icons[i].hidden = i >= shown
      const role = power?.run ? 'Running' : i === nextAt ? 'Next power' : ''
      drawSlot(icons[i], power?.kind, role, change)
      icons[i].classList.toggle('borrowed', !!power?.brief)
    }
    if (ready.hidden) return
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
