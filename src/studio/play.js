import * as T from 'three'
import { collider, dispose } from './catalog.js'

export function playtest(game, $, layer, helpers, models, orbit, gizmo, notify) {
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
    ended = false
  const collected = new Set()
  const music = $('audio')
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
    race.checkpoint = { ...checkpoint }
    recovery.spawn()
    player.yaw = checkpoint.heading
    abilities.stack.length = 0
    const power = ['', 'jump', 'dash', 'surf'][$('power').selectedIndex]
    if (power) abilities.store(power)
    resume()
    route = []
  }
  function start(objects, point, heading) {
    if (active) return
    initial = { ...point, heading }
    checkpoint = initial
    for (const o of objects) if (o.solid) platforms.push(collider(o))
    collision.indexIsles()
    collected.clear()
    count = elapsed = 0
    ended = false
    toggle(true)
    restart()
    if (music.hasAttribute('src')) {
      music.currentTime = 0
      music.play().catch(() => notify('Music playback unavailable. Try a different audio format.'))
    }
  }
  function exit() {
    if (!active) return
    music.pause()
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
    notify('Back in Studio · ' + count + ' tokens collected')
  }
  function step(dt, objects) {
    if (!active) return false
    if (transition.pendingLevel !== null) {
      exit()
      return false
    }
    if (!session.paused && !ended) {
      elapsed += dt
      if (route.length < 8000 && (!route.length || route.at(-1).distanceToSquared(pos) > 0.22))
        route.push(pos.clone())
      for (const o of objects) {
        const swap = Math.abs(o.yaw % 180) === 90
        if (
          collected.has(o.id) ||
          Math.abs(pos.x - o.x) > (swap ? o.d : o.w) / 2 + 0.55 ||
          Math.abs(pos.z - o.z) > (swap ? o.w : o.d) / 2 + 0.55 ||
          pos.y > o.y + o.h ||
          pos.y + 1.9 < o.y
        )
          continue
        if (o.kind === 'Checkpoint') {
          checkpoint = { x: pos.x, y: pos.y, z: pos.z, heading: player.yaw }
          race.checkpoint = { ...checkpoint }
        } else if (o.kind === 'Finish') ended = true
        else if (o.kind === 'Token') count++
        else if (['Jump', 'Dash', 'Run'].includes(o.kind))
          abilities.store(o.kind === 'Run' ? 'surf' : o.kind.toLowerCase())
        else continue
        collected.add(o.id)
        if (!['Checkpoint', 'Finish'].includes(o.kind)) models.get(o.id).visible = false
      }
    }
    $('run').textContent =
      (ended ? 'Finish · ' : checkpoint !== initial ? 'Checkpoint · ' : '') +
      elapsed.toFixed(1) +
      ' s · ' +
      count +
      ' tokens · ' +
      pos.y.toFixed(1) +
      ' m'
    return true
  }
  $('restart').onclick = () => {
    if (ended) {
      checkpoint = initial
      collected.clear()
      count = elapsed = 0
      ended = false
      for (const m of models.values()) m.visible = true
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
    get active() {
      return active
    },
    clear() {
      if (line) dispose(line)
      line = null
    },
  }
}
