import * as T from 'three'
import { dispose, role } from './assets.js'
import { colliders } from '../worlds/format/colliders.js'
import { powerOf } from '../worlds/format/format.js'
import { contains } from '../worlds/shared/areas.js'

export function playtest(game, $, layer, helpers, models, orbit, gizmo, notify, music, starting) {
  const {
    actor,
    session,
    platforms,
    collision,
    race,
    recovery,
    abilities,
    transition,
    resetInput,
    resume,
  } = game
  const { pos, player } = actor

  let active = false,
    checkpoint,
    initial,
    route = [],
    line,
    count = 0,
    elapsed = 0,
    ended = false,
    away = false,
    real = false,
    inside = false
  const collected = new Set()
  const worldProgress = new Set()
  let originals = [],
    placed = [],
    crates = 0,
    showFound = null,
    begun = null
  function resetCollectibles() {
    if (session.mode) {
      for (const r of game.rings) r.visible = true
      race.score = 0
    } else {
      for (const r of game.rings) r.visible = !worldProgress.has(r.ringId) && r.position.y > -9999
      race.score = worldProgress.size
    }
    game.update()
    document.querySelector('#score small').textContent = '/ ' + game.rings.length
  }
  function toggle(play) {
    active = play
    $('work').hidden = play
    $('testing').hidden = !play
    document.body.classList.toggle('editing', !play)
    helpers.visible = !play
    gizmo.enabled = orbit.enabled = !play
    resetInput()
  }
  function restart() {
    inside = false
    race.checkpoint = { ...checkpoint }
    // Retry runs a level again from its start. Respawning keeps the checkpoint.
    if (game.terrain.region.level) game.trials.attempt = null
    recovery.spawn()
    player.yaw = checkpoint.heading
    abilities.stack.length = 0
    const power = starting()
    if (power) abilities.store(power)
    resume()
    route = []
  }
  // A world file is already built by the game itself, so nothing is added here.
  // Open ground is a place to stand here, not a fall.
  const standing = (p) => {
    const { surface, fieldFloor } = game.terrain
    return session.mode && Math.abs(surface.height(p.x, p.z) - p.y) < 0.6
      ? { ...p, surface: fieldFloor }
      : p
  }
  function start(objects, point, heading, built = false) {
    if (active) return
    real = built
    away = built
    showFound = null
    if (!session.mode && !built) showFound = game.tide.hideFound()
    initial = standing({ ...point, heading })
    // Levels measure the course from its start, so move that for the test too.
    begun = race.start
    if (session.mode && !built) race.start = { ...race.start, ...initial }
    checkpoint = initial
    originals = game.rings.slice()
    if (built) {
      if (game.terrain.region.level) race.start = checkpoint = { ...initial, facing: true }
      return begin()
    }
    if (session.mode)
      game.rings.splice(0, game.rings.length, ...originals.filter((r) => r.position.y > -9999))
    for (const o of objects)
      if (o.kind === 'Collectible' && session.mode) {
        const m = models.get(o.id)
        const r = m.children[0].clone()
        r.position.set(o.x, o.y + 1.13 * o.h, o.z)
        r.scale.multiply(m.scale)
        m.visible = false
        layer.add(r)
        game.rings.push(r)
      }
    resetCollectibles()
    // Powers placed here work as they would in the game, so their flags can be tried out.
    const before = abilities.built.length
    for (const o of objects) {
      if (powerOf[o.kind]) {
        abilities.put(powerOf[o.kind], o)
        models.get(o.id).visible = false
      }
      if (o.solid) platforms.push(...colliders(o))
      if (o.kind === 'Flow bolt') {
        const m = models.get(o.id),
          bolt = m.children[0].clone()
        m.visible = false
        bolt.position.set(o.x, o.y + 1.15 * o.h, o.z)
        bolt.scale.multiply(m.scale)
        layer.add(bolt)
        game.bolts.push({ o: bolt, y: bolt.position.y, cooldown: 0, placed: true })
      }
    }
    placed = abilities.built.slice(before)
    abilities.settle()
    crates = game.finds.gear.length
    for (const o of objects)
      if (o.kind === 'Gear crate') {
        game.finds.add(o)
        models.get(o.id).visible = false
      }
    game.finds.place()
    collision.indexPlatforms()
    begin()
  }
  function begin() {
    collected.clear()
    count = elapsed = 0
    ended = false
    toggle(true)
    restart()
    music.play()
  }
  function exit() {
    if (!active) return
    music.stop()
    // Another world was opened from the developer tools, so none of this is left.
    if (!away) {
      race.start = begun
      showFound?.()
      abilities.remove(placed)
      abilities.settle(true)
      game.finds.trim(crates)
      game.finds.place()
      placed = []
      while (game.bolts.at(-1)?.placed) game.bolts.pop().o.removeFromParent()
      if (!session.mode) {
        for (const r of originals)
          if (!r.visible && r.position.y > -9999) worldProgress.add(r.ringId)
      }
      for (const r of game.rings) if (r.parent === layer) r.removeFromParent()
      game.rings.splice(0, game.rings.length, ...originals)
    }
    for (const el of document.querySelectorAll('dialog[open]')) el.close()
    for (let i = platforms.length - 1; i >= 0; i--) if (platforms[i].placed) platforms.splice(i, 1)
    collision.indexPlatforms()
    for (const child of layer.children) child.visible = true
    transition.pendingLevel = null
    transition.wipe = 0
    session.paused = true
    toggle(false)
    actor.avatar.runner.visible = false
    if (line) dispose(line)
    line = new T.Line(
      new T.BufferGeometry().setFromPoints(route),
      new T.LineBasicMaterial({ color: 0xff732b, depthTest: false }),
    )
    line.renderOrder = 100
    line.visible = $('trail').checked
    helpers.add(line)
    notify('Back in Studio · ' + count + ' collectibles')
  }
  // Feet and head, so a low ceiling of a box counts too.
  function outside(zones) {
    const head = { x: pos.x, y: pos.y + 1.7, z: pos.z }
    return zones.some((zone) => contains(zone, pos) || contains(zone, head))
  }
  function step(dt, objects, bounds = []) {
    if (!active) return false
    if (transition.pendingLevel !== null) {
      exit()
      return false
    }
    if (!session.paused && (!ended || real) && (!away || real)) {
      elapsed += dt
      // Only count it once the player has been in bounds, so a box over the
      // start or a checkpoint can't send them back for ever.
      if (!real && !transition.wipe && !player.crash) {
        const out = outside(bounds)
        if (out && inside) {
          game.notice('Out of bounds', 1.2)
          recovery.requestRespawn(true)
        }
        inside = !out
      }
      if (route.length < 8000 && (!route.length || route.at(-1).distanceToSquared(pos) > 0.22))
        route.push(pos.clone())
      for (const o of real ? [] : objects) {
        const kind = role(o),
          reach = o.kind === 'Platform' ? 4.5 : 0
        if (!kind) continue
        const swap = Math.abs(o.yaw % 180) === 90
        if (
          collected.has(o.id) ||
          Math.abs(pos.x - o.x) > (swap ? o.d : o.w) / 2 + 0.55 ||
          Math.abs(pos.z - o.z) > (swap ? o.w : o.d) / 2 + 0.55 ||
          pos.y > o.y + o.h + reach ||
          (reach && pos.y < o.y + o.h - 0.1) ||
          pos.y + 1.9 < o.y
        )
          continue
        if (kind === 'Checkpoint') {
          checkpoint = standing({ x: pos.x, y: pos.y, z: pos.z, heading: player.yaw })
          race.checkpoint = { ...checkpoint }
        } else if (kind === 'Finish' && session.mode) ended = true
        else continue
        collected.add(o.id)
      }
    }
    count = race.score
    let saved = checkpoint !== initial
    if (real && game.terrain.region.level) {
      saved = !!game.trials.attempt?.saved
      const { finished } = game.course,
        time = finished?.time ?? game.trials.attempt?.time
      ended = !!finished
      if (time !== undefined) elapsed = time
    }
    $('run').textContent =
      (ended ? 'Finish · ' : saved ? 'Checkpoint · ' : '') +
      elapsed.toFixed(1) +
      ' s · ' +
      count +
      (count === 1 ? ' collectible · ' : ' collectibles · ') +
      pos.y.toFixed(1) +
      ' m'
    return true
  }
  $('restart').onclick = () => {
    if (ended && !real) {
      checkpoint = initial
      collected.clear()
      count = elapsed = 0
      ended = false
      resetCollectibles()
    }
    restart()
  }
  $('trail').onchange = () => {
    if (line) line.visible = $('trail').checked
  }
  $('back').onclick = exit
  return {
    start,
    exit,
    step,
    // The developer tools are about to build another place over this scene.
    leave() {
      if (!active) return
      for (const child of [...layer.children]) child.visible = false
      away = true
      real = false
    },
    // Another place has been opened from the developer tools.
    get left() {
      return away && !real
    },
    get away() {
      return away
    },
    get active() {
      return active
    },
    // A new scene. Everything in it is there to collect, unless the developer tools
    // set up an earlier save.
    clear(simulated) {
      worldProgress.clear()
      if (!session.mode)
        for (const r of game.rings) {
          if (simulated && !r.visible) worldProgress.add(r.ringId)
          r.visible = true
        }
      if (line) dispose(line)
      line = null
    },
  }
}
