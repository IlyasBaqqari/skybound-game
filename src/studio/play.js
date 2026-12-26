import * as T from 'three'
import { sliceSlotCost } from '../player/abilities.js'
import { items as equipmentList } from '../player/equipment.js'
import { colliders, dispose, role } from '../worlds/format/assets.js'
import { contains } from '../worlds/shared/areas.js'

export function playtest(game, $, layer, helpers, models, orbit, gizmo, notify, music, onCollect) {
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
    owned = null,
    inside = false
  const collected = new Set()
  const worldProgress = new Set()
  let originals = [],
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
    document.querySelector('#score small').textContent =
      '/ ' +
      (session.studioBlank && !session.mode
        ? game.terrain.region.isles
          ? 500
          : 300
        : game.rings.length)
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
    const power = ['', 'jump', 'dash', 'surf'][$('power').selectedIndex]
    if (power) abilities.store(power)
    resume()
    route = []
  }
  // Playtests start with every power and item, unless the test save should decide.
  function lend(on) {
    if (on) {
      owned = { has: abilities.has, sliceCount: abilities.sliceCount }
      abilities.has = () => true
      abilities.sliceCount = () => sliceSlotCost
      for (const id of Object.keys(equipmentList)) game.equipment.find(id)
    } else if (owned) {
      Object.assign(abilities, owned)
      owned = null
    }
    if (!session.mode && !session.studioBlank && !away) game.spares.refresh()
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
    lend($('player').selectedIndex === 0)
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
    for (const o of objects) {
      if (o.solid) platforms.push(...colliders(o))
      if (o.kind === 'Flow bolt') {
        const m = models.get(o.id),
          bolt = m.children[0].clone()
        m.visible = false
        bolt.position.set(o.x, o.y + 1.15 * o.h, o.z)
        bolt.scale.multiply(m.scale)
        layer.add(bolt)
        game.bolts.push({ o: bolt, y: bolt.position.y, cooldown: 0, studio: true })
      }
    }
    collision.indexIsles()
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
    lend(false)
    // Another world was opened from the developer tools, so none of this is left.
    if (!away) {
      race.start = begun
      while (game.bolts.at(-1)?.studio) game.bolts.pop().o.removeFromParent()
      if (!session.mode) {
        for (const r of originals)
          if (!r.visible && r.position.y > -9999) worldProgress.add(r.ringId)
      }
      for (const r of game.rings) if (r.parent === layer) r.removeFromParent()
      game.rings.splice(0, game.rings.length, ...originals)
    }
    for (const el of document.querySelectorAll('dialog[open]')) el.close()
    for (let i = platforms.length - 1; i >= 0; i--) if (platforms[i].studio) platforms.splice(i, 1)
    collision.indexIsles()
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
          game.feedback('Out of bounds', 1.2)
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
        } else if (kind === 'Collectible' && session.studioBlank && !session.mode) {
          race.score++
          onCollect(o)
          game.update()
        } else if (kind === 'Finish' && session.mode) ended = true
        else if (['Jump', 'Dash', 'Run'].includes(kind))
          abilities.store(kind === 'Run' ? 'surf' : kind.toLowerCase())
        else continue
        collected.add(o.id)
        if (!['Checkpoint', 'Finish'].includes(kind)) models.get(o.id).visible = false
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
      for (const m of models.values()) if (!m.userData.courseRing) m.visible = true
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
    clear() {
      worldProgress.clear()
      if (!session.mode)
        for (const r of game.rings) {
          if (!r.visible) worldProgress.add(r.ringId)
          r.visible = true
        }
      if (line) dispose(line)
      line = null
    },
  }
}
