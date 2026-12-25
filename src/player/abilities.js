import * as T from 'three'
import { mechanics } from '../core/mechanics.js'

export const sliceSlotCost = 450
export const types = {
  jump: {
    name: 'Super Jump',
    color: '#3dbaff',
  },
  surf: { name: 'Super Run', color: '#ffda1f' },
  dash: { name: 'Super Dash', color: '#b875ff' },
}
const $ = (id) => document.getElementById(id)
const meter = $('bank')
// Front faces of the pickups. Two chevrons or three angular wake stripes.
const glyphs = {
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
const cells = $('cells').children
const dullShell = new T.MeshBasicMaterial({ color: '#646e79' })
const dullInk = new T.MeshBasicMaterial({ color: '#aeb7c2' })
export class Abilities {
  constructor(world) {
    this.world = world
    this.has = () => false
    this.sliceCount = () => 0
    this.items = []
    this.reset()
  }
  reset(level = 0) {
    this.inLevel = !!level
    // Storage in the advanced trials is sized to the longest transfer.
    this.trialSlots = level === 26 ? 3 : [24, 25, 13].includes(level) ? 2 : 0
    this.stage = 0
    this.auto = null
    this.flash = 0
    this.points = 0
    this.flowing = false
    this.stack = []
    this.charge = null
    for (const item of this.items) {
      item.root.removeFromParent()
      if (item.shared) continue
      item.root.traverse((o) => {
        if (o.isMesh) o.geometry.dispose()
      })
      item.shell.dispose()
      item.ink.dispose()
    }
    this.items.length = 0
  }
  link(n) {
    const { chainStart, chainNext } = mechanics.flow
    if (n >= 3) this.gain(n === 3 ? chainStart : chainNext)
  }
  get solved() {
    return Number(this.has('jump')) + Number(this.has('dash')) + Number(this.has('surf'))
  }
  // Playground powers normally wait for their puzzle.
  owns(kind) {
    return !mechanics.storage.needsPuzzle || this.has(kind)
  }
  get capacity() {
    // Storage milestones add together even if the slice reward comes first.
    const solved = this.solved
    const earned =
      Number(solved >= 1) + Number(solved >= 3) + Number(this.sliceCount() >= sliceSlotCost)
    const free = !earned && !mechanics.storage.needsPuzzle ? 1 : 0
    return Math.min(mechanics.storage.maxSlots, earned + free + mechanics.storage.extraSlots)
  }
  get armed() {
    return this.auto?.kind ?? this.stack[0] ?? null
  }
  get duration() {
    if (this.armed === 'jump') return mechanics.superJump.chargeTime
    if (this.armed === 'dash') return mechanics.superDash.chargeTime
    return 1
  }
  // Points banked while Flow Charge runs would start the next one early.
  gain(n) {
    if (this.flowing) return
    this.points = Math.min(mechanics.flow.gaugeSize, this.points + n)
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
  // Full storage turns pickups away. The Playground holds one of each power.
  // Pickups that would be turned away go grey as the player gets close.
  refuses(kind) {
    return (!this.inLevel && this.stack.includes(kind)) || this.stack.length >= this.slots
  }
  store(kind) {
    if (this.refuses(kind)) return false
    this.stack.push(kind)
    return true
  }
  // The oldest power always goes first.
  spend() {
    if (mechanics.storage.powersAreSpent) this.stack.shift()
  }
  get fraction() {
    return Math.min(1, (this.charge || 0) / this.duration)
  }
  // How far through the charge stage one arrives. Stage two takes all of it.
  get stageOneAt() {
    const { superJump, superDash } = mechanics
    const { stageOneTime, chargeTime } = this.armed === 'dash' ? superDash : superJump
    return stageOneTime / chargeTime
  }
  get chargeStage() {
    if (this.charge === null) return 0
    return this.fraction >= 1 - 1e-6 ? 2 : this.fraction >= this.stageOneAt - 1e-6 ? 1 : 0
  }
  // Where the aiming ghost stands. It leaves the runner and passes each stage's
  // distance as that stage arrives.
  get reach() {
    if (this.auto) return this.auto.amount * this.fraction
    const { stageOneDistance, stageTwoDistance } = mechanics.superDash
    const { fraction, stageOneAt } = this
    return fraction < stageOneAt
      ? stageOneDistance * (fraction / stageOneAt)
      : T.MathUtils.mapLinear(fraction, stageOneAt, 1, stageOneDistance, stageTwoDistance)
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
    const root = new T.Group()
    const shell = new T.MeshBasicMaterial({ color: types[kind].color })
    const ink = new T.MeshBasicMaterial({ color: 0xffffff })
    const shape = (geo, material, px = 0, py = 0, pz = 0) => {
      const part = new T.Mesh(geo, material)
      part.position.set(px, py, pz)
      root.add(part)
      return part
    }
    shape(new T.CylinderGeometry(0.78, 0.78, 0.19, 6), shell).rotation.x = Math.PI / 2
    shape(new T.TorusGeometry(0.93, 0.046, 6, 32), ink)
    for (const offset of [-0.19, 0.19])
      for (const side of [-1, 1]) {
        const up = kind === 'jump'
        const stripe = shape(
          new T.BoxGeometry(0.54, 0.13, 0.08),
          ink,
          up ? side * 0.2 : offset,
          up ? offset : side * 0.2,
          0.13,
        )
        stripe.rotation.z = up ? -side * 0.68 : -side * 0.89
      }
    this.world.add(root)
    this.items.push({ kind, x, y: y + 1.55, z, root, shell, ink, pad: levelPad, cooldown: 0 })
  }
  // These share the Solara token mesh and materials. The player must
  // move into the pickup, even when spawning on its launch deck.
  placeRun(x, y, z, root, refill = false) {
    this.world.add(root)
    this.items.push({ kind: 'surf', x, y: y + 1.95, z, root, shared: true, refill, cooldown: 0 })
  }
  // Super Run tokens share their materials, so swap them rather than recolour.
  fade(item, grey) {
    if (!!item.grey === grey) return
    item.grey = grey
    item.root.traverse((part) => {
      if (!part.isMesh) return
      part.userData.lit ??= part.material
      part.material = !grey ? part.userData.lit : part.userData.lit.metalness ? dullShell : dullInk
    })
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
      item.spare =
        !this.inLevel &&
        this.owns(item.kind) &&
        this.refuses(item.kind) &&
        Math.hypot(pos.x - item.x, pos.y - item.y, pos.z - item.z) < 14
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
      )
        continue
      // Some course pickups only count once an earlier one is stored.
      if (item.after && !this.stack.includes(item.after)) continue
      if (this.trial?.(item)) {
        item.cooldown = item.refill ? Infinity : item.pad ? 2 : 26
      } else {
        this.lend(item)
        if (!this.store(item.kind)) continue
        item.cooldown = item.pad ? 2 : this.inLevel ? Infinity : 30
      }
    }
  }
  draw(yaw, chain = 0, remaining = 0, span = 20, grade = 0, flowTime = 0) {
    const time = performance.now() * 0.003
    for (const p of this.items) {
      const inactive = p.cooldown > 0 || p.spare || (p.after && !this.stack.includes(p.after))
      p.root.visible = !(p.pad || this.inLevel) || !(p.cooldown > 0 || p.claimed)
      p.root.position.set(p.x, p.y + (inactive ? 0 : 0.18 * Math.sin(time + p.x)), p.z)
      p.root.rotation.y = yaw
      if (p.shared) {
        p.root.rotation.y += 0.55 * Math.sin(time * 0.8)
        this.fade(p, inactive)
        continue
      }
      p.shell.color.set(inactive ? '#646e79' : types[p.kind].color)
      p.ink.color.set(inactive ? '#aeb7c2' : 'white')
    }
    const full = this.full && !flowTime,
      running = remaining > 0 && this.charge === null,
      kind = running ? 'surf' : this.armed
    meter.classList.toggle('full', full)
    meter.classList.toggle('flowing', flowTime > 0)
    $('flowKey').hidden = !full
    const slots = this.inLevel ? this.trialSlots : this.capacity
    $('ready').hidden = !kind && !slots
    $('ready').classList.toggle('charging', this.charge !== null)
    const active = this.charge !== null ? kind : this.flash ? this.last : running ? 'surf' : null
    $('aura').hidden = !active
    $('ready').classList.toggle('stored', !!kind && !running && this.charge === null)
    if (active) {
      $('aura').style.color = types[active].color
      $('aura').style.opacity = running
        ? 0.4
        : this.charge !== null
          ? [0.3, 0.6, 0.95][this.chargeStage]
          : this.flash * 1.72
    }
    const size = mechanics.flow.gaugeSize
    $('amount').textContent = flowTime
      ? flowTime.toFixed(1) + ' s'
      : Math.round(this.points * 10) / 10 + '/' + size
    const pending = !flowTime && chain < 3 ? chain : 0
    // One block for each point the gauge holds.
    while (cells.length < size) $('cells').append(document.createElement('i'))
    while (cells.length > size) cells[size].remove()
    const filled = flowTime
        ? Math.ceil((size * flowTime) / mechanics.flow.chargeTime)
        : Math.round(this.points),
      reaching = Math.round(this.points + pending)
    for (let i = 0; i < size; i++) {
      cells[i].classList.toggle('on', i < filled)
      cells[i].classList.toggle('pending', i >= filled && i < reaching)
    }
    if (kind || slots) {
      const info = types[kind] || { color: '#b5c8db' }
      meter.style.setProperty('--ability', info.color)
      $('ready').style.setProperty('--next', types[this.stack[0]]?.color || info.color)
      const burn = T.MathUtils.clamp(grade, 0, 1)
      $('charge').style.background = running
        ? 'hsl(' + (49 - 33 * burn) + ' 100% ' + (56 - 12 * burn) + '%)'
        : ''
      $('charge').style.boxShadow = running ? '0 0 ' + (3 + 7 * burn) + 'px currentColor' : ''
      $('ready').classList.toggle('running', running)

      // Collection order from the left. The oldest is next and stands out.
      const icons = $('stack').children
      for (let i = 0; i < icons.length; i++) {
        const stored = this.stack[i]
        icons[i].hidden = !stored && i >= slots
        drawSlot(icons[i], stored, i === 0)
      }
      const pending = this.charge === null
      $('ready').style.setProperty('--stage-one', this.stageOneAt * 100 + '%')
      $('ready').dataset.stage = pending ? '' : this.chargeStage
      $('chargeStage').textContent = pending ? '' : ['Hold', 'I', 'II'][this.chargeStage]
      $('charge').style.transform =
        'scaleX(' + (running ? remaining / span : pending ? 0 : this.charge / this.duration) + ')'
    }
  }
}
