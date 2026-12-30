import * as T from 'three'
import progression from '../worlds/progression.json'
import { mechanics } from '../core/mechanics.js'
import { createBadges } from './badges.js'
import { createOrb } from '../effects/orb.js'
import { drawFlowBar } from '../ui/flow-bar.js'
import { flowInFlight } from '../ui/flow-text.js'

export const sliceSlotCost = progression.worlds.find((world) => world.id === 'solara-isles')
  .rewards['Extra power slot']
// The first puzzle solved opens a slot and enough slices add another, in either order.
export const slotsEarned = (solved, slices) => Number(solved >= 1) + Number(slices >= sliceSlotCost)
export const types = {
  jump: {
    name: 'Super Jump',
    color: '#3dbaff',
  },
  surf: { name: 'Super Run', color: '#ffda1f' },
  dash: { name: 'Super Dash', color: '#b875ff' },
}
export const mostSlots = slotsEarned(Object.keys(types).length, sliceSlotCost)
const $ = (id) => document.getElementById(id)
const meter = $('bank')
// Front faces of the pickups. Two chevrons or three angular wake stripes.
export const glyphs = {
  jump: 'M4.5 10.6 12 4.5l7.5 6.1M4.5 19.5l7.5-6.1 7.5 6.1',
  dash: 'M4.5 4.5l6.1 7.5-6.1 7.5M13.4 4.5l6.1 7.5-6.1 7.5',
  surf: 'M3 5l6 3.4 6-3.4 6 3.4M3 10.3l6 3.4 6-3.4 6 3.4M3 15.6l6 3.4 6-3.4 6 3.4',
}
export function powerIcon(kind) {
  return (
    '<svg class="actionMark" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    glyphs[kind] +
    '"/></svg>'
  )
}
function drawSlot(slot, power, next) {
  const key = power || 'empty'
  if (slot.dataset.power === key) return
  slot.dataset.power = key
  slot.style.setProperty('--tint', types[power]?.color || '#849cb6')
  slot.setAttribute('role', 'img')
  slot.setAttribute(
    'aria-label',
    power ? (next ? 'Next power, ' : '') + types[power].name : 'Empty slot',
  )
  slot.innerHTML = power ? powerIcon(power) : ''
}
// Playground pickups are only a few pixels tall beyond this many metres.
const viewRange = 180
export class Abilities {
  constructor(world) {
    this.world = world
    this.has = () => false
    this.sliceCount = () => 0
    this.banked = () => false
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
    this.auto = null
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
  get armed() {
    return this.auto?.kind ?? this.stack[0] ?? null
  }
  // What a power can do here: 0 when locked, or its badge level. Courses lend
  // level II, whatever has been earned.
  level(kind) {
    if (this.inLevel) return 2
    return this.owns(kind) ? this.badges.level(kind) : 0
  }
  // Two charge stages from level II. Marked launch pads also lend the second one,
  // because their landings are that far away.
  get twoStage() {
    return !!this.auto || this.lent || this.level(this.armed) > 1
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
  // The newest power goes to the front, to be used first. One already charging or banked keeps
  // its place until it's fired.
  store(kind) {
    if (this.refuses(kind)) return false
    const inUse = (this.charge !== null && !this.auto) || this.banked()
    this.stack.splice(inUse ? 1 : 0, 0, kind)
    return true
  }
  spend() {
    if (mechanics.storage.powersAreSpent) this.stack.shift()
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
    if (this.auto) return this.auto.amount * this.fraction
    const { stageOneDistance, stageTwoDistance } = mechanics.superDash
    const { fraction, stageOneAt } = this
    return !this.twoStage || fraction < stageOneAt
      ? stageOneDistance * (fraction / stageOneAt)
      : T.MathUtils.mapLinear(fraction, stageOneAt, 1, stageOneDistance, stageTwoDistance)
  }
  // The furthest a dash can go from here, which is as far as it needs plotting.
  get longestDash() {
    const { stageOneDistance, stageTwoDistance } = mechanics.superDash
    return this.auto?.amount ?? (this.twoStage ? stageTwoDistance : stageOneDistance)
  }
  get distance() {
    if (!this.armed) return 0
    if (this.auto) return this.auto.amount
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
  // The Playground turns away a power there's no room for. Courses always make room.
  turnsAway(kind) {
    return !this.inLevel && this.owns(kind) && this.refuses(kind)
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
    if (this.charge !== null) this.charge = Math.min(this.duration, this.charge + dt)
    if (this.chargeStage !== this.stage) {
      this.stage = this.chargeStage
      if (this.stage) this.onStage?.(this.stage)
    }
    for (const item of this.items) {
      item.cooldown = Math.max(0, item.cooldown - dt)
      // Entering a pad grants one power. Waiting on it cannot fill the stack.
      if (item.receive && ground) {
        item.receive = false
        if (ground === item.pad) {
          item.claimed = true
          continue
        }
      }
      if (item.pad && ground !== item.pad) {
        item.claimed = false
        continue
      }
      if (!allowed || this.charge !== null || item.cooldown > 0) continue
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
      const { powerReturn, padReturn } = mechanics.pickups
      if (this.trial?.(item)) {
        item.cooldown = item.refill ? Infinity : item.pad ? padReturn : powerReturn
      } else {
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
    const full = stored >= size && !flowTime,
      running = remaining > 0 && this.charge === null && !banked,
      kind = running ? 'surf' : this.armed
    meter.classList.toggle('full', full)
    meter.classList.toggle('flowing', flowTime > 0)
    $('flowKey').hidden = !full
    const slots = this.inLevel ? this.trialSlots : this.capacity
    $('ready').hidden = !kind && !slots
    $('ready').classList.toggle('charging', this.charge !== null || banked > 0)
    $('ready').classList.toggle('banked', banked > 0)
    const active =
      this.charge !== null || banked ? kind : this.flash ? this.last : running ? 'surf' : null
    $('aura').hidden = !active
    $('ready').classList.toggle('stored', !!kind && !running && !banked && this.charge === null)
    if (active) {
      $('aura').style.color = types[active].color
      $('aura').style.opacity = running
        ? 0.4
        : this.charge !== null
          ? [0.3, 0.6, 0.95][this.chargeStage]
          : banked
            ? 0.6
            : this.flash * 1.72
    }
    if (kind || slots) {
      const info = types[kind] || { color: '#b5c8db' }
      meter.style.setProperty('--ability', info.color)
      $('ready').style.setProperty('--next', types[this.stack[0]]?.color || info.color)
      // A steep climb burns through a run faster, and turns it redder.
      const burn = Math.round(T.MathUtils.clamp(grade, 0, 1) * 20) / 20
      $('ready').style.setProperty(
        '--live',
        running ? `hsl(${48 - 34 * burn} 100% ${56 - 6 * burn}%)` : info.color,
      )
      $('ready').classList.toggle('running', running)

      // The newest is on the left. It's next and stands out.
      const icons = $('stack').children
      const shown = Math.max(1, slots, this.stack.length)
      $('ready').style.setProperty('--slots', shown)
      for (let i = 0; i < icons.length; i++) {
        const stored = this.stack[i]
        icons[i].hidden = i >= shown
        drawSlot(icons[i], stored, i === 0)
      }
      const pending = this.charge === null
      $('ready').style.setProperty('--stage-one', this.stageOneAt * 100 + '%')
      $('ready').dataset.stage = banked ? 2 : pending ? '' : this.chargeStage
      const label = banked
        ? Math.ceil(banked) + ' s'
        : pending
          ? ''
          : ['Hold', 'I', 'II'][this.chargeStage]
      // The last reading stays while the case closes over it.
      if (label) $('chargeStage').textContent = label
      const fill = running
        ? remaining / span
        : banked
          ? banked / mechanics.superJump.bankTime
          : pending
            ? 0
            : this.charge / this.duration
      $('charge').firstChild.style.transform = `translateX(${(fill - 1) * 100}%)`
    }
  }
}
