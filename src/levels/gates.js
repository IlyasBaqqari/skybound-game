import { celebrate, victorySeconds } from '../effects/finish.js'
import { finish, best, courseInfo } from './campaign.js'
import { toast } from '../ui/hud.js'
import { hideFlow } from '../ui/flow-text.js'
import { play } from '../effects/sound.js'
import * as T from 'three'
import { contains } from '../worlds/shared/areas.js'

export function createGates({
  race,
  route,
  pos,
  session,
  player,
  collision,
  powerState,
  update,
  checkpoints,
  gateAfter,
  collectRings,
  effects,
  $,
  journey,
  closet,
  gateCount,
  recovery,
  suit,
  takeRing,
  transition,
  notice,
}) {
  const { inside } = collision
  const { requestRespawn } = recovery

  // Route order determines which gate is active. Only geometry determines
  // whether the player is in it, even during a dash, vault or flight.

  function gateAt(order = race.nextGate) {
    return route.find((p) => p.order === order)
  }

  function withinDeck(p) {
    const dx = Math.max(0, Math.abs(pos.x - p.x) - p.w / 2)
    const dz = Math.max(0, Math.abs(pos.z - p.z) - p.d / 2)
    return (
      Math.hypot(dx, dz) <= (p.aerial ? 4 : p.kind === 'check' || p.kind === 'finish' ? 2.4 : 1.75)
    )
  }

  function nearDeck(p) {
    // Allow a sprint jump to clear the lintel. Never pick up a gate from below.
    return pos.y >= p.y - 1.25 && pos.y <= p.y + 4.75 && withinDeck(p)
  }

  function gateLanding(from) {
    if (!session.mode || player.vy > 0) return null
    // The proximity trigger may have already fired just above this deck.
    for (const order of [race.nextGate, race.nextGate - 4]) {
      const p = gateAt(order)
      // A gate below a departing wingsuit is no longer a landing candidate.
      if (order < race.nextGate && p?.takeoff && player.flight) continue
      if (
        !p ||
        p.kind === 'finish' ||
        p.pool ||
        p.wave ||
        p.hoop ||
        from < p.y ||
        pos.y > p.y ||
        inside(p) ||
        !withinDeck(p)
      )
        continue
      pos.x = T.MathUtils.clamp(pos.x, p.x - p.w / 2 + 0.38, p.x + p.w / 2 - 0.38)
      pos.z = T.MathUtils.clamp(pos.z, p.z - p.d / 2 + 0.38, p.z + p.d / 2 - 0.38)
      return p
    }
    return null
  }

  function standsOn(p) {
    return (
      player.ground === p &&
      !player.climb &&
      !powerState.hover &&
      !powerState.dash &&
      !player.flight &&
      Math.abs(pos.y - p.y) <= 0.05 &&
      Math.abs(pos.x - p.x) <= p.w / 2 &&
      Math.abs(pos.z - p.z) <= p.d / 2
    )
  }
  // Every finish line, in the game's levels and in those built from a file.
  function cheer(record) {
    collectRings()
    effects.victoryLeft = victorySeconds
    hideFlow()
    celebrate()
    play('finish')
    if (record) play('best', { delay: 1.2 })
  }

  function win() {
    race.won = true
    toast('')
    $('status').textContent = 'Finished'
    // Saved before the record changes, so the results can compare against it.
    race.previousBest = best(session.mode)
    cheer(race.previousBest > race.elapsed)
    const firstClear = !race.previousBest
    finish(session.mode, race.elapsed)
    if (!journey.ready && session.mode === journey.last) journey.record(race.score)
    closet.levelReward(courseInfo(session.mode), firstClear)
  }

  function reachGate(p) {
    if (!p || p !== gateAt() || race.won) return
    if (p.kind === 'finish') {
      // Foot contact, not the expanded gate box or a flight over the deck.
      if (p.pool) {
        if (!player.swimming || Math.hypot(pos.x - p.x, pos.z - p.z) > p.poolRadius) return
      } else if (!standsOn(p)) return
    }
    race.nextGate = gateAfter(race.nextGate)
    if (p.kind === 'check') {
      race.checkpoint = p
      race.passed++
      play('checkpoint')
      update()
      toast((p.hoop ? 'Air checkpoint ' : 'Checkpoint ') + race.passed + ' / ' + checkpoints())
    } else if (p.kind === 'finish') {
      win()
    } else {
      play('gate')
      toast('Gate ' + p.order / 4 + ' / ' + gateCount())
    }
  }

  // Platforms that Studio has placed as gates. A checkpoint counts whenever it's reached, and
  // a finish once every gate before the level's own finish has been.
  function checkAdded() {
    for (const o of race.added) {
      if (o.reached || !over(o)) continue
      if (o.style === 'finish') {
        const p = gateAt()
        if ((p && p.kind !== 'finish') || player.ground?.id !== o.id || !standsOn(player.ground))
          continue
        race.nextGate = Infinity
        return win()
      }
      o.reached = true
      const { x, y, z } = pos
      race.checkpoint = { x, y, z, heading: player.yaw, order: race.nextGate - 4 }
      race.passed++
      play('checkpoint')
      update()
      toast('Checkpoint ' + race.passed + ' / ' + checkpoints())
    }
  }
  function over({ x, y, z, w, h, d, yaw }) {
    const a = T.MathUtils.degToRad(yaw),
      dx = pos.x - x,
      dz = pos.z - z
    return (
      Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) <= w / 2 + 0.55 &&
      Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) <= d / 2 + 0.55 &&
      pos.y >= y + h - 0.1 &&
      pos.y <= y + h + 4.5
    )
  }
  // Only once the player has been in bounds, so an area over a checkpoint can't send them
  // back for ever.
  let within = false
  function checkBounds() {
    if (transition.wipe || player.crash) {
      within = false
      return
    }
    const head = { x: pos.x, y: pos.y + 1.7, z: pos.z },
      out = race.bounds.some((zone) => contains(zone, pos) || contains(zone, head))
    if (out && within) {
      notice('Out of bounds', 1.2)
      requestRespawn(true)
    }
    within = !out
  }

  function checkProgress() {
    if (race.won) return
    if (race.bounds.length) checkBounds()
    if (race.added.length) checkAdded()
    const p = gateAt()
    if (!p || race.won) return
    const turn = p.airLine?.[p.airIndex]
    if (turn && player.flight) {
      if (nearHoop(turn)) p.airIndex++
      else if ((pos.x - turn.x) * turn.nx + (pos.z - turn.z) * turn.nz > 3) {
        requestRespawn(true)
      }
      return
    }
    if (p.kind === 'finish') {
      reachGate(p)
      return
    }
    if (p.hoop) {
      if (nearHoop(p)) reachGate(p)
      return
    }
    if ((!p.wave || powerState.surfTime > 0) && (player.ground === p || nearDeck(p))) reachGate(p)
  }

  function nearHoop(p) {
    // The wingsuit remains deployed while the parachute opens.
    if (
      player.flight !== 'glide' &&
      !(player.flight === 'chute' && suit.visible) &&
      player.flight !== 'land'
    )
      return false
    const dx = pos.x - p.x,
      dz = pos.z - p.z
    if (Math.abs(dx * p.nx + dz * p.nz) > 1.5) return false
    const side = dx * p.nz - dz * p.nx,
      vertical = pos.y + 1 - p.y
    if (
      Math.hypot(side, vertical > 0 ? Math.max(0, vertical - 2.75) : vertical) >
      p.radius + (session.mode === 27 || session.mode === 28 ? 2 : 1)
    )
      return false
    if (p.bonus) takeRing(p.bonus)
    return true
  }
  return { gateAt, withinDeck, nearDeck, standsOn, cheer, gateLanding, reachGate, checkProgress }
}
