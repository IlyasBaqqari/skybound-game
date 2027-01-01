import * as T from 'three'
import { flagsOf } from '../worlds/format/format.js'
import { surfTrail } from '../effects/surf-trail.js'
import { beacon, beaconParticles, beamStrength, drawBeacon } from '../effects/beacons.js'
import { particlePool } from '../effects/particles.js'
import { createOrb } from '../effects/orb.js'
import { createAura } from '../effects/aura.js'
import { createPieces, drawBoard, loadPicture } from './jigsaw.js'
import { createPieceFlight, times } from './piece-flight.js'
import { play } from '../effects/sound.js'
import { granted, worldProgress } from '../worlds/format/progress.js'
const $ = (id) => document.getElementById(id)
const { sin, hypot } = Math
const puzzles = [
  {
    kind: 'jump',
    power: 'Super Jump',
    place: 'Highland Park',
    total: 8,
    tint: 0x36afff,
    key: 'skybound-highland-jigsaw-v1',
  },
  {
    kind: 'dash',
    power: 'Super Dash',
    place: 'Saffron Rift',
    total: 8,
    tint: 0xc17aff,
    key: 'skybound-rift-jigsaw-v1',
  },
  {
    kind: 'surf',
    power: 'Super Run',
    place: 'Solara Isles',
    total: 12,
    tint: 0xffd51a,
    key: 'skybound-solara-jigsaw-v1',
  },
]
const { lerp } = T.MathUtils
const gold = 0xffd51a,
  white = new T.Color(0xffffff),
  // A Flow bolt lights every piece up for `scanTime`, and then they settle over `scanFade`.
  scanned = new T.Color(0x36ff70),
  scannedAura = new T.Color(0x4dff80),
  scanTime = 10,
  scanFade = 2
// Pieces float this far above the ground. Their beams fade out over `arrive` as the runner gets
// close. The rings and glints show up to `near`.
const float = 1.5,
  arrive = [50, 100],
  near = 90
// Milliseconds before the last piece drops into the whole picture. The styles match it.
const dropped = 730
// A puzzle that only completes a picture.
const plain = 0x5fe3c0
const kinds = puzzles.map((p) => p.kind)
// Which drawing suits each kind of world.
const scenes = { highland: 'jump', rift: 'dash', isles: 'surf' }

export function createTide(
  scene,
  pause,
  capacity,
  onComplete,
  turnsAway,
  waits,
  light,
  speedAura,
  collect,
  view,
) {
  const group = new T.Group()
  scene.add(group)
  const stats = puzzles.map((p) => {
    let bits = 0
    try {
      bits = Number(localStorage.getItem(p.key)) & ((1 << p.total) - 1)
    } catch {}
    return {
      ...p,
      bits,
      get count() {
        return this.bits.toString(2).split('1').length - 1
      },
    }
  })
  let theme = stats[0],
    timer,
    playTime = 0,
    // Seconds of a Flow bolt's light left. It carries on below zero while the light fades.
    scan = -scanFade,
    // The last piece, until the picture opens for it.
    finale = null
  const complete = (p = theme) => p.bits === (1 << p.total) - 1
  const dialog = $('puzzle'),
    mini = $('puzzleProgress'),
    button = $('puzzleButton')
  $('closePuzzle').onclick = () => dialog.close()

  $('puzzleDone').onclick = () => dialog.close()
  function showHint(finished, celebrate) {
    const { bits, kind, sites } = theme
    const touch = matchMedia('(pointer:coarse),(max-width:650px)').matches
    const count = stats.filter(complete).length
    const key = touch ? 'Power' : 'Shift'
    const controls = [
      'Blue orbs now store a Super Jump. Hold ' +
        key +
        ' on solid ground until stage I, then let go.',
      'Purple orbs now store a Super Dash. Hold ' + key + ' to aim, on the ground or in the air.',
      'Yellow orbs now store a full run. Tap ' + key + ' to run for 20 seconds. Avoid walls.',
    ]
    $('puzzleHint').textContent = finished
      ? kind
        ? controls[kinds.indexOf(kind)] + ' The newest stored power always goes first.'
        : 'Every piece of this puzzle has been found.'
      : sites.find((p, i) => !(bits & (1 << i))).hint || 'Look for the tall beams of light.'
    $('puzzleTip').hidden = finished
    $('puzzlePrize').hidden = !finished || !kind
    if (finished && kind) {
      const slots = capacity()
      const bonus =
        !celebrate || theme.progress ? '' : count === 1 ? 'Power storage unlocked  ·  ' : ''
      $('puzzlePrize').textContent = bonus + slots + ' power slot' + (slots === 1 ? '' : 's')
    }
  }
  function celebratePiece(piece, last, total) {
    mini.hidden = true
    pause()
    piece.style.transformOrigin =
      ((last % 4) + 0.5) * 25 + '% ' + ((Math.floor(last / 4) + 0.5) * 400) / total + '%'
    piece.style.setProperty('--entry', (last % 4 < 2 ? -18 : 18) + '%')
    const sparks = $('sparks')
    sparks.replaceChildren()
    for (let j = 0; j < 32; j++) {
      const spark = document.createElement('i')
      const a = j * 2.4,
        r = 105 + (j % 7) * 19
      spark.style.cssText =
        '--x:' +
        Math.cos(a) * r +
        'px;--y:' +
        Math.sin(a) * r +
        'px;animation-delay:' +
        (dropped + (j % 4) * 36) +
        'ms'
      sparks.append(spark)
    }
    dialog.showModal()
    dialog.scrollTop = 0
    $('puzzleDone').focus({ preventScroll: true })
    smoothOver(performance.now() + 1000)
    play('piece_place', { delay: dropped / 1000 })
    play('puzzle_done', { delay: dropped / 1000 + 0.25 })
  }
  // Once the last piece has landed, the cuts melt away and leave the whole picture.
  function smoothOver(start) {
    const { bits, total, picture } = theme
    const melt = (now) => {
      if (!dialog.open) return
      const seams = Math.min(1, 1 - (now - start) / 700)
      if (seams < 1)
        drawBoard($('picture'), $('lastTile'), picture, { bits, total, seams: Math.max(0, seams) })
      if (seams > 0) requestAnimationFrame(melt)
    }
    requestAnimationFrame(melt)
  }
  function refresh(last = -1) {
    const { count: n, power, total, tint } = theme
    const finished = complete(),
      celebrate = last >= 0 && finished
    const accent = '#' + tint.toString(16).padStart(6, '0')
    dialog.classList.toggle('celebrate', celebrate)
    dialog.classList.toggle('whole', finished)
    dialog.style.setProperty('--prize', accent)
    mini.style.setProperty('--prize', accent)
    button.style.setProperty('--tint', accent)
    button.querySelector('span').textContent = n
    button.querySelector('small').textContent = '/ ' + total
    const board = $('picture'),
      piece = $('lastTile')
    drawBoard(board, piece, theme.picture, {
      bits: theme.bits,
      total,
      lifted: celebrate ? last : -1,
      seams: finished && !celebrate ? 0 : 1,
    })
    $('puzzleTitle').textContent = finished ? power : theme.place
    dialog.querySelector('small').textContent = finished
      ? 'Puzzle complete'
      : n + ' / ' + total + ' pieces'
    showHint(finished, celebrate)
    if (last < 0) return
    clearTimeout(timer)
    celebratePiece(piece, last, total)
  }
  // The small board, as it was before the piece on its way or with that piece in place.
  function drawMini(without = 0) {
    const { bits, total, picture, count } = theme,
      board = mini.querySelector('canvas'),
      n = without ? count - 1 : count
    if (without) drawBoard($('picture'), $('lastTile'), picture, { bits: bits ^ without, total })
    board.getContext('2d').drawImage($('picture'), 0, 0, board.width, board.height)
    if (without) drawBoard($('picture'), $('lastTile'), picture, { bits, total })
    mini.querySelector('b').textContent = n + ' / ' + total + ' pieces'
    button.querySelector('span').textContent = n
  }
  function openMini() {
    clearTimeout(timer)
    for (const a of mini.getAnimations()) a.cancel()
    mini.hidden = false
    mini.animate(
      [
        { transform: 'translate(-50%,-22px)', opacity: 0 },
        { transform: 'translate(-50%,0)', opacity: 1 },
      ],
      { duration: 250 },
    )
  }
  function closeMini() {
    mini.animate(
      { transform: ['translate(-50%,0)', 'translate(-50%,-14px)'], opacity: [1, 0] },
      { duration: 450, easing: 'ease-in' },
    ).onfinish = () => (mini.hidden = true)
  }
  function land() {
    drawMini()
    play('piece_place')
    clearTimeout(timer)
    timer = setTimeout(closeMini, times.rest * 1000)
  }
  // Saved as soon as it's touched. Everything after that is for show.
  function pickUp(o, pos) {
    const { x, y, z } = o.root.position,
      bit = 1 << o.i
    flight.settle()
    theme.bits |= bit
    keep(o.i)
    play('piece')
    o.root.visible = false
    collect?.({ x, y, z }, theme.tint)
    const { picture, total } = theme,
      colour = '#' + tone.set(theme.tint).getHexString(),
      trip = { time: playTime, at: o.root.position, pos, picture, colour, i: o.i, total }
    refresh()
    button.querySelector('span').textContent = theme.count - 1
    if (!complete()) {
      flight.start({
        ...trip,
        open: () => {
          drawMini(bit)
          openMini()
        },
        land,
      })
      return
    }
    // The last one spins up too, and then the whole picture opens for it to drop into.
    onComplete?.(theme.kind)
    flight.start(trip)
    finale = { i: o.i, at: playTime + (flight.calm ? 0 : times.finale) }
  }
  function openFinale() {
    const { i } = finale
    finale = null
    refresh(i)
  }
  const jigsaw = createPieces(12)
  const items = Array.from({ length: 37 }, (_, i) => {
    const root = new T.Group(),
      puzzle = i < 12
    group.add(root)
    if (!puzzle) {
      const orb = createOrb('surf', gold)
      root.add(orb.mesh)
      return { root, icon: orb.mesh, orb, i, rest: 0 }
    }
    const icon = jigsaw.meshes[i],
      aura = createAura(),
      beam = beacon(gold)
    beam.position.y = -float
    // The light rides on the piece, so they rise and fall together.
    icon.add(aura.mesh)
    root.add(icon, beam)
    return { root, icon, aura, beam, i, piece: true, rest: 0 }
  })
  const flight = createPieceFlight({ group, model: jigsaw.meshes[0], mini, view })
  const motes = particlePool(group, 4 * beaconParticles + 6),
    glow = { ring: new T.Color(), glint: new T.Color() },
    tone = new T.Color(),
    auraTone = new T.Color(),
    foot = new T.Vector3()
  const fx = surfTrail(scene, light, speedAura)
  const ready = (o) => !o.held && o.rest <= 0 && !turnsAway('surf')
  let drawn = 0
  function keep(i) {
    if (theme.progress) {
      theme.progress.pieces.add(theme.sites[i].id)
      theme.progress.save()
      return
    }
    try {
      localStorage.setItem(theme.key, String(theme.bits))
    } catch {
      $('saveWarning').hidden = false
    }
  }
  function begin(next, pieces) {
    theme = next
    theme.sites = pieces
    // The picture is only drawn the first time a world is visited.
    if (!next.picture)
      loadPicture(next.scene ?? next.kind, next.kind, (picture) => {
        next.picture = picture
        if (next === theme) refresh()
      })
    refresh()
    jigsaw.paint(theme.tint)
    for (const [i, p] of pieces.entries()) {
      const o = items[i]
      o.root.position.set(p.x, p.y + float, p.z)
      o.root.visible = !(theme.bits & (1 << i))
      o.rest = 0
    }
  }
  return {
    items,
    stats,
    has(kind) {
      return complete(stats.find((p) => p.kind === kind)) || granted(kind)
    },
    get unlocked() {
      return complete(stats[2])
    },
    // The puzzle in the open world, when it has one.
    get current() {
      return button.hidden ? null : theme
    },
    get scan() {
      return Math.max(0, scan)
    },
    reveal() {
      scan = scanTime
    },
    show() {
      if (finale) return openFinale()
      refresh()
      mini.hidden = true
      dialog.showModal()
    },
    reset() {
      for (const p of stats) {
        p.bits = 0
        try {
          localStorage.removeItem(p.key)
        } catch {}
      }
    },
    clearTrail: fx.reset,
    // Studio edits every piece, so it shows the ones already found too, and every yellow orb.
    showPieces(show, found = false) {
      for (const o of items)
        if (!o.piece) found && o.orb.show(true, false, 0, 1)
        else
          o.root.visible =
            show && o.i < theme.sites?.length && (found || !(theme.bits & (1 << o.i)))
    },
    // Take those away again for a playtest. Returns how to put them back.
    hideFound() {
      const found = items.filter((o) => o.piece && o.root.visible && theme.bits & (1 << o.i))
      for (const o of found) o.root.visible = false
      return () => {
        for (const o of found) o.root.visible = true
        for (const o of items) o.orb?.show(true, false, 0, 1)
      }
    },
    // A world file's puzzle. Pieces are saved by id, so their order can change.
    loadWorld(world, { name, reward }, pieces) {
      this.load(-1)
      if (!pieces.length) return
      const progress = worldProgress(world),
        power = puzzles.find((p) => p.kind === reward)
      begin(
        {
          kind: reward,
          power: power?.power ?? (name || 'Puzzle'),
          place: world.name,
          total: pieces.length,
          tint: power?.tint ?? plain,
          scene: scenes[world.climate],
          progress,
          bits: pieces.reduce((bits, p, i) => bits | (progress.pieces.has(p.id) ? 1 << i : 0), 0),
          get count() {
            return this.bits.toString(2).split('1').length - 1
          },
        },
        pieces,
      )
      group.visible = true
      button.hidden = false
    },
    load(index, platforms, pieces, buoys) {
      group.visible = index >= 0
      button.hidden = index < 0
      mini.hidden = true
      flight.stop()
      finale = null
      scan = -scanFade
      for (const o of items) o.root.visible = false
      if (index < 0) return
      begin(stats[index], pieces)
      if (index !== 2) return
      const shoals = [1, 4, 8, 10, 12, 15, 17, 21, 25, 27, 31, 34].map((id) => {
        const lane = platforms.filter((p) => p.lane === id)
        const pad = lane.find((p) => !p.launch && p.y < 7.7) || lane[0]
        // Stay off the racing line. Players can step aside to take a water shortcut.
        const next = lane[lane.indexOf(pad) + 1] || lane.at(-2)
        const dx = next.x - pad.x,
          dz = next.z - pad.z
        const offset = (pad.w / 2 - 0.72) / hypot(dx, dz)
        return { x: pad.x - dz * offset, y: pad.y, z: pad.z + dx * offset }
      })
      // The flag courses and ramps can't be finished without theirs. The shoals are a shortcut.
      for (const [i, p] of [...shoals, ...buoys].entries()) {
        const item = items[i + 12]
        Object.assign(item, flagsOf({ essential: i >= shoals.length }))
        item.root.position.set(p.x, p.y + 1.5, p.z)
        item.root.visible = true
        item.rest = 0
        item.held = false
      }
    },
    step(dt, pos, onSea, running, canCollect, collectRun) {
      playTime += dt
      scan = Math.max(-scanFade, scan - dt)
      fx.step(dt, pos, onSea, running)
      if (!group.visible) return
      if (finale && playTime >= finale.at) openFinale()
      for (const o of items) {
        if (o.rest > 0) {
          o.rest -= dt
          continue
        }
        if (!canCollect || !o.root.visible || waits(o)) continue
        const v = o.root.position
        if (Math.abs(pos.y + 1 - v.y) > 1.86 || hypot(pos.x - v.x, pos.z - v.z) > 1.47) continue
        if (o.piece) {
          pickUp(o, pos)
        } else if (ready(o)) collectRun(o)
      }
    },
    // Play stops for a crash, but whatever was left in the air goes on and fades.
    drift(dt, pos) {
      playTime += dt
      fx.step(dt, pos, false, false)
    },
    // `effort` is how hard a run is climbing, `tip` how the runner leans to stand on the hill
    // and `heading` which way they face.
    draw(time, pos, yaw, surf, burn, gone, effort, tip, heading) {
      fx.draw(playTime, pos, surf, burn, gone, effort, tip, heading)
      const frame = Math.min(0.1, time - drawn)
      drawn = time
      if (!group.visible) return
      const lit = T.MathUtils.smoothstep(scan, -scanFade, 0)
      tone.set(theme.tint).lerp(scanned, lit)
      auraTone.set(theme.tint).lerp(scannedAura, lit)
      for (const [name, pale] of [
        ['ring', 0.3],
        ['glint', 0.45],
      ])
        glow[name].copy(tone).lerp(white, pale)
      motes.begin()
      for (const o of items) {
        if (!o.root.visible) continue
        o.icon.position.y = 0.19 * sin(time * 2.7 + o.i)
        if (o.orb) {
          if (waits(o)) o.orb.mesh.visible = false
          else o.orb.show(ready(o), false, time, frame)
          continue
        }
        const dist = pos.distanceTo(o.root.position)
        o.icon.rotation.y = yaw + 0.42 * sin(time * 2 + o.i)
        o.beam.material.color.copy(tone)
        o.aura.show(auraTone, time)
        o.beam.material.opacity = lerp(
          beamStrength(dist) * T.MathUtils.smoothstep(dist, ...arrive),
          0.87 + 0.11 * sin(playTime * 8),
          lit,
        )
        o.beam.scale.x = o.beam.scale.z = lerp(1.9, 2.9, lit)
        o.beam.visible = o.beam.material.opacity > 0
        if (dist > near) continue
        foot.copy(o.root.position).y -= float
        drawBeacon(motes, foot, time, glow, 1 - T.MathUtils.smoothstep(dist, near - 30, near))
      }
      flight.draw(playTime, pos, motes, glow.glint)
      motes.end()
    },
  }
}
