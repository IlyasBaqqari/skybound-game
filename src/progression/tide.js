import * as T from 'three'
import { createFlame, createTrail } from '../effects/energy.js'
import { kinds, particlePool } from '../effects/particles.js'
import { column } from '../effects/column.js'
import { cushion, enamel, runInk, runShell } from '../worlds/shared/tokens.js'
const $ = (id) => document.getElementById(id)
const { sin, cos, PI, hypot } = Math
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
const gold = 0xffd51a

// The puzzle and the floating pickup use the same front view and wake segments.
const token = { radius: 0.84, sides: 6, ring: 0.967, rim: 0.052, width: 0.37, height: 0.084 }
function forEachWake(draw) {
  for (let row = -1; row <= 1; row++)
    for (let col = -1; col <= 1; col++) draw(col * 0.298, row * 0.25, col === 0 ? 0.52 : -0.52)
}
function drawRunToken(c) {
  c.save()
  c.translate(403, 257)
  c.scale(159, -159)
  c.lineJoin = 'round'
  const rim = new Path2D(),
    face = new Path2D()
  rim.arc(0, 0, token.ring, 0, 2 * PI)
  for (let i = 0; i < token.sides; i++) {
    const angle = (2 * PI * i) / token.sides
    face.lineTo(token.radius * sin(angle), -token.radius * cos(angle))
  }
  face.closePath()
  function stroke(path, color, width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(path)
  }
  stroke(rim, '#16416e', token.rim * 3.55)
  stroke(rim, '#fffffb', token.rim * 2)
  const shine = c.createLinearGradient(-0.15, 0.79, 0.15, -0.76)
  for (const [stop, col] of [
    [0, '#fff698'],
    [0.25, '#ffdb1a'],
    [0.57, '#ffbc08'],
    [1, '#f8870b'],
  ])
    shine.addColorStop(stop, col)
  stroke(face, '#14335b', 0.11)
  c.fillStyle = shine
  c.fill(face)
  stroke(face, '#ffe964', 0.032)
  function wake(color, extra, offset) {
    c.fillStyle = color
    forEachWake((x, y, angle) => {
      c.save()
      c.translate(x, y + offset)
      c.rotate(angle)
      c.fillRect(
        -token.width / 2 - extra,
        -token.height / 2 - extra,
        token.width + 2 * extra,
        token.height + 2 * extra,
      )
      c.restore()
    })
  }
  wake('#bf5a0b', 0.018, -0.022)
  wake('#fffffb', 0, 0)
  c.restore()
}
function picture(index) {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 600
  const c = canvas.getContext('2d')
  const gradient = c.createLinearGradient(0, 0, 0, 600)
  for (const [p, col] of [
    [0, '#217adc'],
    [0.32, '#6fe6ff'],
    [0.54, '#ffe6a3'],
    [0.55, '#0084bb'],
    [0.78, '#14dbc4'],
    [1, '#ffe9a3'],
  ])
    gradient.addColorStop(p, col)
  c.fillStyle = gradient
  c.fillRect(0, 0, 800, 600)
  function shape(d, color) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function circle(x, y, r, color) {
    c.beginPath()
    c.arc(x, y, r, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  circle(404, 262, 203, '#fff9a361')
  circle(404, 262, 182, '#fff9b3')
  shape(
    'M0 319L107 239 141 256 198 207 282 319 395 334 580 300 640 233 692 226 749 139 800 138V345H0Z',
    '#268694',
  )
  shape('M0 310L112 288 188 315 306 330 115 344H0ZM475 334L658 286 733 236 800 223V333Z', '#106777')
  for (let i = 0; i < 78; i++) {
    c.fillStyle = i % 2 ? '#eefff7' : '#94f2da'
    c.fillRect((i * 387) % 810, 339 + ((i * 37) % 131), 8 + ((i * 7) % 59), 2 + (i % 2))
  }
  shape('M0 449 Q156 493 387 480 T800 428V600H0Z', '#fffbea')
  shape('M0 463 Q176 516 394 494 T800 446V600H0Z', '#ffce79')
  for (let i = 0; i < 47; i++) circle((i * 37) % 794, 506 + ((i * 19) % 91), (i % 4) + 2, '#f6aa58')
  for (const side of [0, 1]) {
    c.save()
    c.translate(side ? 800 : 0, side ? 87 : 0)
    if (side) c.scale(-0.78, 0.78)
    shape('M-20 548Q125 307 97 112Q145 308 32 552Z', '#6c3840')
    for (let i = 0; i < 8; i++) {
      c.save()
      c.translate(99, 121)
      c.rotate(i * 0.78 + 0.14)
      shape(
        'M-5 2Q57 -103 182 -5Q131 -18 113 -9L93 -28L101 -6L57 -4L38 -18L43 -5Z',
        i % 2 ? '#005b60' : '#169764',
      )
      c.restore()
    }
    for (let i = 0; i < 3; i++) circle(87 + i * 15, 129 + (i % 2) * 15, 13, '#e17831')
    c.restore()
  }
  if (index === 2) drawRunToken(c)
  else {
    const desert = index === 1
    const g = c.createLinearGradient(0, 0, 0, 600)
    g.addColorStop(0, desert ? '#431a84' : '#1d72db')
    g.addColorStop(0.62, desert ? '#ff925f' : '#93effc')
    g.addColorStop(1, desert ? '#b34747' : '#39ae91')
    c.fillStyle = g
    c.fillRect(0, 0, 800, 600)
    circle(412, 264, 205, desert ? '#ffe59b' : '#ceffff')
    if (desert) {
      shape('M0 201H108L136 332H212L257 395H562L662 302 685 176H758L780 269H800V605H0Z', '#a74444')
      shape('M0 296H87L126 425L275 407L476 486L682 367L751 332L777 239H800V605H0Z', '#702d50')
      shape('M0 367Q188 381 416 492T800 471V600H0Z', '#fc8445')
      shape('M0 524Q263 369 800 536V600H0Z', '#ffbe60')
    } else {
      shape('M0 330L183 87L380 390L675 163L800 335V600H0Z', '#4780ad')
      shape(
        'M96 201L183 87L274 227L186 183L164 214L148 184ZM584 233L675 163L753 270L673 218Z',
        '#f7ffff',
      )
      shape('M0 356Q500 577 800 301V600H0Z', '#1c99af')
      shape('M0 494Q410 533 800 398V600H0Z', '#0c5768')
      for (let j = 0; j < 20; j++) {
        const x = (j < 10 ? 0 : 564) + (j % 10) * 26,
          y = 276 + sin(j * 33) * 92
        shape('M' + x + ' ' + y + 'l-48 151h31l-63 140h156l-58 -140h31Z', '#116068')
      }
    }
    c.save()
    c.translate(400, 262)
    c.beginPath()
    for (let j = 0; j < 6; j++) c.lineTo(162 * cos((j * PI) / 3), 162 * sin((j * PI) / 3))
    c.closePath()
    c.fillStyle = desert ? '#9237ef' : '#0577f9'
    c.fill()
    c.lineWidth = 13
    c.strokeStyle = '#14274f'
    c.stroke()
    if (desert) c.rotate(PI / 2)
    for (const y of [-43, 40]) shape('M-86 ' + y + 'l86 -59 86 59v42l-86 -52 -86 52Z', '#fff')
    c.restore()
  }
  for (let j = 0; j < 8; j++) {
    c.save()
    c.translate(403 + 160 * cos((j * PI) / 4), 257 + 155 * sin((j * PI) / 4))
    shape('M0 -20 L4 -4 15 0 4 4 0 20 -4 4 -15 0 -4 -4Z', '#fff')
    c.restore()
  }
  return canvas
}
function tile(i, total) {
  const col = i % 4,
    row = Math.floor(i / 4),
    p = new Path2D()
  const h = total === 8 ? 300 : 200
  let x = col * 200,
    y = row * h
  p.moveTo(x, y)
  // Each internal edge is drawn twice, in opposite directions.
  for (const [u, v, bump] of [
    [1, 0, row ? 1 : 0],
    [0, 1, col < 3 ? -1 : 0],
    [-1, 0, row < total / 4 - 1 ? -1 : 0],
    [0, -1, col ? 1 : 0],
  ]) {
    const pt = (s, t = 0) => [x + u * s - v * bump * t, y + v * (s + (h - 200) / 2) + u * bump * t]
    if (bump) {
      p.lineTo(...pt(75))
      p.bezierCurveTo(...pt(96), ...pt(49, 52), ...pt(100, 52))
      p.bezierCurveTo(...pt(151, 52), ...pt(104), ...pt(125))
    }
    x += 200 * u
    y += h * v
    p.lineTo(x, y)
  }
  p.closePath()
  return p
}
function texture(n, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = n
  paint(c.getContext('2d'))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function sprite(t, color, size) {
  const s = new T.Sprite(
    new T.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false }),
  )
  s.scale.setScalar(size)
  return s
}
export function createTide(scene, pause, capacity, onComplete, dull, light, speedAura) {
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
    scan = 0
  const complete = (p = theme) => p.bits === (1 << p.total) - 1
  const dialog = $('puzzle'),
    mini = $('puzzleProgress'),
    button = $('puzzleButton')
  $('closePuzzle').onclick = () => dialog.close()

  $('puzzleDone').onclick = () => dialog.close()
  function drawPuzzle(id, last, celebrate, finished) {
    const { bits, total } = theme
    const canvas = $('picture'),
      c = canvas.getContext('2d')
    c.fillStyle = '#1f425e'
    c.fillRect(0, 0, 800, 600)
    const art = (theme.art ??= picture(id))
    const piece = $('lastTile'),
      overlay = piece.getContext('2d')
    overlay.clearRect(0, 0, 800, 600)
    for (let i = 0; i < total; i++) {
      const p = tile(i, total)
      const ctx = celebrate && i === last ? overlay : c
      if (bits & (1 << i)) {
        ctx.save()
        ctx.clip(p)
        ctx.drawImage(art, 0, 0)
        ctx.restore()
      }
      ctx.strokeStyle = finished ? '#ffffff55' : '#081c30aa'
      ctx.lineWidth = finished ? 1.5 : 5
      ctx.stroke(p)
    }
    return { canvas, piece }
  }
  function showHint(id, finished, celebrate) {
    const { bits } = theme
    const touch = matchMedia('(pointer:coarse),(max-width:650px)').matches
    const count = stats.filter(complete).length
    const key = touch ? 'Power' : 'Shift'
    const controls = [
      'Blue pickups now store a Super Jump. Hold ' +
        key +
        ' on solid ground until stage I, then let go.',
      'Purple pickups now store a Super Dash. Hold ' +
        key +
        ' to aim, on the ground or in the air.',
      'Yellow pickups now store a full run. Tap ' + key + ' to run for 20 seconds. Avoid walls.',
    ]
    $('puzzleHint').textContent = finished
      ? controls[id] + ' The oldest stored power always goes first.'
      : theme.sites.find((p, i) => !(bits & (1 << i))).hint
    $('puzzleTip').hidden = finished
    $('puzzlePrize').hidden = !finished
    if (finished) {
      const slots = capacity()
      const bonus = celebrate
        ? count === 1
          ? 'Power storage unlocked  ·  '
          : count === 3
            ? 'Extra slot  ·  '
            : ''
        : ''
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
        (730 + (j % 4) * 36) +
        'ms'
      sparks.append(spark)
    }
    dialog.showModal()
    dialog.scrollTop = 0
    $('puzzleDone').focus({ preventScroll: true })
  }
  function refresh(last = -1) {
    const { count: n, power, total, tint } = theme
    const id = stats.indexOf(theme),
      finished = complete(),
      celebrate = last >= 0 && finished
    const accent = '#' + tint.toString(16).padStart(6, '0')
    dialog.classList.toggle('celebrate', celebrate)
    dialog.style.setProperty('--prize', accent)
    dialog.querySelector('small').textContent =
      theme.place.toUpperCase() + (celebrate ? ' · PUZZLE COMPLETE' : '')
    for (const el of [button, mini.querySelector('b'), dialog.querySelector('small')])
      el.style.color = accent
    button.querySelector('span').textContent = n + '/' + total
    const { canvas, piece } = drawPuzzle(id, last, celebrate, finished)
    $('puzzleTitle').textContent = finished
      ? power + ' unlocked'
      : power + ' · ' + n + ' / ' + total
    showHint(id, finished, celebrate)
    if (last < 0) return
    clearTimeout(timer)
    if (celebrate) {
      onComplete?.(theme.kind)
      celebratePiece(piece, last, total)
      return
    }
    mini.querySelector('canvas').getContext('2d').drawImage(canvas, 0, 0, 200, 150)
    mini.querySelector('b').textContent = n + ' / ' + total + ' pieces'
    mini.hidden = false
    mini.animate(
      [
        { transform: 'translate(-50%,-22px)', opacity: 0 },
        { transform: 'translate(-50%,0)', opacity: 1 },
      ],
      { duration: 250 },
    )
    timer = setTimeout(() => (mini.hidden = true), 2350)
  }
  const glow = texture(64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'white')
    g.addColorStop(0.38, '#ffffff85')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  // An enamel medallion like the other powers, with a raised triple wake.
  const lemon = enamel(gold, 0.4),
    pearl = enamel(0xfffdf4, 0.45)
  pearl.userData.pale = true
  const trim = runInk(token, forEachWake)
  function runToken() {
    const root = new T.Group()
    root.add(new T.Mesh(runShell, lemon), new T.Mesh(trim, pearl))
    return root
  }
  const outline = new T.Shape()
  outline.moveTo(-0.62, -0.62)
  outline.lineTo(0.62, -0.62)
  outline.lineTo(0.62, -0.18)
  outline.bezierCurveTo(0.14, -0.41, 0.14, 0.41, 0.62, 0.18)
  outline.lineTo(0.62, 0.62)
  outline.lineTo(0.18, 0.62)
  outline.bezierCurveTo(0.41, 1.13, -0.41, 1.13, -0.18, 0.62)
  outline.lineTo(-0.62, 0.62)
  outline.lineTo(-0.62, 0.18)
  outline.bezierCurveTo(-1.12, 0.41, -1.12, -0.41, -0.62, -0.18)
  outline.closePath()
  // A cushioned piece in the world's colour, with a pale raised face.
  const piece = cushion(outline, 0.34, 0.1, 1, { curves: 14, layers: 4 })
  const inlay = cushion(outline, 0.4, 0.06, 1, { curves: 14 }).scale(0.76, 0.76, 1)
  inlay.translate(0, 0.015, 0)
  const tinted = enamel(gold, 0.4),
    face = enamel(0xfff0b4, 0.35)
  const items = Array.from({ length: 37 }, (_, i) => {
    const root = new T.Group(),
      puzzle = i < 12
    group.add(root)
    const icon = puzzle ? new T.Mesh(piece, tinted) : runToken()
    const halo = sprite(glow, gold, 3.2)
    root.add(halo, icon)
    let beam
    if (puzzle) {
      icon.add(new T.Mesh(inlay, face))
      beam = column(gold)
      root.add(beam)
    }
    return { root, icon, halo, beam, i, piece: puzzle, rest: 0 }
  })
  const fx = effects(scene, glow, light, speedAura)
  return {
    items,
    runToken,
    stats,
    has(kind) {
      return complete(stats.find((p) => p.kind === kind))
    },
    get unlocked() {
      return complete(stats[2])
    },
    get scan() {
      return scan
    },
    reveal() {
      scan = 10
    },
    show() {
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
    showPieces(show) {
      for (const o of items)
        if (o.piece) o.root.visible = show && o.i < theme.sites.length && !(theme.bits & (1 << o.i))
    },
    load(index, platforms, pieces, buoys) {
      group.visible = index >= 0
      button.hidden = index < 0
      mini.hidden = true
      scan = 0
      for (const o of items) o.root.visible = false
      if (index < 0) return
      theme = stats[index]
      theme.sites = pieces
      refresh()
      tinted.color.set(theme.tint)
      tinted.emissive.set(theme.tint)
      for (const o of items) if (o.piece) o.halo.material.color.set(theme.tint)
      for (const [i, p] of pieces.entries()) {
        const o = items[i]
        o.root.position.set(p.x, p.y + 1.5, p.z)
        o.root.visible = !(theme.bits & (1 << i))
        o.rest = 0
      }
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
      for (const [i, p] of [...shoals, ...buoys].entries()) {
        const item = items[i + 12]
        item.charger = !!p.wave
        item.root.position.set(p.x, p.y + 1.5, p.z)
        item.root.visible = true
        item.rest = 0
      }
    },
    step(dt, pos, onSea, running, canCollect, start) {
      playTime += dt
      scan = Math.max(0, scan - dt)
      fx.step(dt, pos, onSea, running)
      if (!group.visible) return
      for (const o of items) {
        if (o.rest > 0) {
          o.rest -= dt
          if (o.rest <= 0) o.root.visible = true
          continue
        }
        if (!canCollect || !o.root.visible) continue
        const v = o.root.position
        if (Math.abs(pos.y + 1 - v.y) > 1.86 || hypot(pos.x - v.x, pos.z - v.z) > 1.47) continue
        if (o.piece) {
          theme.bits |= 1 << o.i
          try {
            localStorage.setItem(theme.key, String(theme.bits))
          } catch {
            $('saveWarning').hidden = false
          }
          refresh(o.i)
        } else {
          if (running && !o.charger && !complete()) continue
          if (!start(8)) continue
          o.rest = o.charger ? 9 : 38
        }
        o.root.visible = false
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
      if (!group.visible) return
      for (const o of items) {
        if (!o.root.visible) continue
        const dist = pos.distanceTo(o.root.position)
        if (!o.piece) dull(o, dist)
        o.icon.position.y = 0.19 * sin(time * 2.7 + o.i)
        o.halo.material.opacity = 0.76 + 0.16 * sin(time * 3 + o.i)
        o.icon.rotation.y = yaw + (o.piece ? 0.42 : 0.89) * sin(time * 2 + o.i)
        if (o.beam) {
          const lit = scan > 0
          o.beam.material.color.set(lit ? 0x36ff70 : theme.tint)
          o.halo.material.color.set(lit ? 0x4dff80 : theme.tint)
          o.beam.material.opacity = lit
            ? 0.87 + 0.11 * sin(playTime * 8)
            : 0.34 *
              T.MathUtils.smoothstep(dist, 50, 100) *
              (1 - T.MathUtils.smoothstep(dist, 195, 435))
          o.beam.scale.x = o.beam.scale.z = lit ? 2.9 : 1.65
          o.beam.visible = lit || (dist > 50 && dist < 435)
        }
      }
    },
  }
}

// Pool trail and splash particles. Their ages follow simulation time so
// opening a menu cannot advance a run or an impact.
function effects(scene, glow, light, speedAura) {
  const halo = sprite(glow, 0xffc021, 4.4)
  scene.add(halo)
  halo.material.blending = T.AdditiveBlending
  const blaze = createFlame(scene, 2)
  blaze.dye(0xff9a12, 0xe02400)
  const streams = createTrail(scene, 4, 16)
  const heads = Array.from({ length: 4 }, () => new T.Vector3()),
    base = new T.Vector3(),
    wash = new T.Vector3()
  // Climbing drains a run faster, and its light burns from yellow to orange with the meter.
  const shades = {
    halo: [0xffc021, 0xff5a08],
    glow: [0xffc42e, 0xff6a14],
    pool: [0xffb81f, 0xff5206],
    heel: [0xffb81f, 0xff4a04],
    shoulder: [0xffd84a, 0xff7a1c],
    mote: [0xffc934, 0xff6410],
    spark: [0xfff0a8, 0xffb060],
  }
  const tones = {}
  for (const name in shades) {
    const [calm, hard] = shades[name].map((hex) => new T.Color(hex))
    shades[name] = [calm, hard]
    tones[name] = calm.clone()
  }
  const up = new T.Vector3(0, 1, 0),
    ahead = new T.Vector3(),
    across = new T.Vector3(),
    lean = new T.Euler(0, 0, 0, 'YXZ')
  let heat = 0,
    strain = 0,
    clock = 0
  const pool = particlePool(scene, 260)
  let particles = [],
    step = 0,
    trail = 0,
    side = 1,
    seeds = 0
  const prev = new T.Vector3(),
    dir = new T.Vector3(0, 0, -1),
    faced = dir.clone()
  const streamLook = {
    tints: [tones.heel, tones.shoulder],
    width: 0.07,
    life: 0.36,
    alpha: 0.5,
  }
  // Which way is uphill under the runner, and how steeply it rises.
  const slant = { heading: 0, rise: 0 }
  return {
    reset() {
      particles = []
      trail = step = heat = strain = 0
      blaze.mesh.visible = halo.visible = false
      streams.reset()
      speedAura(0)
    },
    step(dt, pos, wet, running) {
      for (const p of particles) p.age += dt
      while (particles.length && particles[0].age > 0.55) particles.shift()
      if (!running) {
        prev.copy(pos)
        return
      }
      const a = Math.atan2(pos.x - prev.x, pos.z - prev.z)
      if (Math.hypot(pos.x - prev.x, pos.z - prev.z) > 0.01) dir.set(sin(a), 0, cos(a))
      prev.copy(pos)
      if ((trail -= dt) <= 0) {
        trail = 0.022
        particles.push({
          age: 0,
          x: pos.x,
          y: pos.y + 0.18,
          z: pos.z,
          a,
          wet,
          seed: seeds++,
          tint: tones.pool.getHex(),
          uphill: slant.heading,
          rise: slant.rise,
        })
      }
      if (wet && (step -= dt) <= 0) {
        side *= -1
        step = 0.105
        particles.push({ ring: true, x: pos.x, y: pos.y, z: pos.z, a, age: 0 })
        for (let i = 0; i < 12; i++) {
          const angle = i * 2.4
          particles.push({
            age: 0,
            x: pos.x + side * 0.22 * cos(a),
            y: pos.y,
            z: pos.z - side * 0.22 * sin(a),
            dx: sin(angle) * 5.6 - 3 * sin(a),
            dz: cos(angle) * 5.6 - 3 * cos(a),
            vy: 2.8 + (i % 5),
          })
        }
      }
    },
    draw(time, pos, surf, burn, gone, effort, tip, heading) {
      // A sharp turn would drag each trail across to the other side.
      if (faced.dot(dir) < 0.3) streams.reset()
      faced.copy(dir)
      const dt = Math.min(0.1, Math.max(0, time - clock))
      clock = time
      const running = surf > 0
      // The last second of a run flickers as a warning.
      const weak = running && surf < 1.2 ? 0.62 + 0.3 * sin(time * 26) : 1
      heat = T.MathUtils.damp(heat, running ? weak : 0, running ? 10 : 5, dt)
      strain = T.MathUtils.damp(strain, running ? T.MathUtils.clamp(effort, 0, 1) : 0, 9, dt)
      for (const name in tones) tones[name].lerpColors(...shades[name], strain)
      // Everything is laid out along the runner's own body, which stands square to the hill.
      up.set(0, 1, 0).applyEuler(lean.set(tip.pitch, heading, tip.roll))
      ahead.copy(dir).addScaledVector(up, -dir.dot(up)).normalize()
      across.crossVectors(up, ahead)
      slant.heading = Math.atan2(-up.x, -up.z)
      slant.rise = Math.min(4, hypot(up.x, up.z) / Math.max(0.05, up.y))
      halo.visible = heat > 0.02 && !gone
      if (halo.visible) light(tones.glow.getHex(), 0.85 * heat, time)
      halo.position.copy(pos).add(up)
      halo.material.color.copy(tones.halo)
      halo.material.opacity = heat * (0.5 + 0.06 * sin(time * 10))
      // The aura streams up off the runner when they're slow and back when they're fast.
      wash
        .copy(ahead)
        .multiplyScalar(-1)
        .addScaledVector(up, 0.42 + 0.06 * sin(time * 5))
        .normalize()
      speedAura(dt, { level: heat, time, wash, effort: strain, running, gone })
      // Light peels off the heels and shoulders and hangs in the air behind.
      heads.forEach((head, i) => {
        const high = i > 1
        head
          .copy(pos)
          .addScaledVector(across, (i % 2 ? 1 : -1) * (high ? 0.42 : 0.2))
          .addScaledVector(ahead, -0.2)
          .addScaledVector(up, high ? 1.25 : 0.16 + 0.1 * Math.abs(sin(time * 13 + i * PI)))
      })
      streams.draw(dt, running ? heads : null, streamLook)
      pool.begin()
      if (heat > 0.02 && !gone) {
        pool.put(
          kinds.pool,
          pos.x,
          pos.y + 0.08,
          pos.z,
          2.7,
          tones.pool,
          0.55 * heat,
          0,
          0,
          1 / Math.hypot(1, slant.rise),
          slant.heading,
          slant.rise,
        )
        // Motes of light are left hanging in the slipstream.
        for (let i = 0; i < 18; i++) {
          const t = (time * (1.5 + (i % 4) * 0.22) + i * 0.618) % 1,
            a = i * 2.4 + Math.floor(time * 1.5 + i * 0.618) * 1.7,
            back = 0.4 + 5.4 * t,
            wide = 0.35 + 0.8 * t
          const x = sin(a) * wide,
            y = 0.85 + cos(a) * wide * 0.9 + 0.5 * t
          if (y < 0.05) continue
          pool.put(
            kinds.streak,
            pos.x - back * ahead.x + x * across.x + y * up.x,
            pos.y - back * ahead.y + x * across.y + y * up.y,
            pos.z - back * ahead.z + x * across.z + y * up.z,
            0.045 * (1 - t) * heat,
            i % 3 ? tones.mote : tones.spark,
            1,
            0,
            0,
            ahead.x * 0.22 + up.x * 0.03,
            ahead.y * 0.22 + up.y * 0.03,
            ahead.z * 0.22 + up.z * 0.03,
          )
        }
      }
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i],
          t = p.age,
          k = 1 - t / 0.55
        if (p.ring) {
          pool.put(
            kinds.ring,
            p.x,
            p.y + 0.066,
            p.z,
            0.3 + 5 * t,
            0xe2ffff,
            0.8,
            1 - k,
            i,
            1.4,
            p.a,
          )
        } else if (p.vy) {
          const rise = p.vy - 24 * t,
            y = p.y + t * (p.vy - 12 * t)
          if (y > p.y)
            pool.put(
              kinds.drop,
              p.x + p.dx * t,
              y,
              p.z + p.dz * t,
              0.1 * k,
              p.vy % 2 ? 0x9fecf7 : 0xf2ffff,
              0.95,
              0,
              0,
              p.dx * 0.03,
              rise * 0.03,
              p.dz * 0.03,
            )
        } else {
          // Footfalls leave light on the ground that sinks away.
          const seed = p.seed
          if (!p.wet && seed % 3 === 0)
            pool.put(
              kinds.pool,
              p.x,
              p.y - 0.1,
              p.z,
              1.05 * k,
              p.tint,
              0.32 * k,
              0,
              0,
              1 / Math.hypot(1, p.rise),
              p.uphill,
              p.rise,
            )
          if (p.wet)
            for (const s of [-1, 1]) {
              const offset = s * (0.22 + t * 4.5)
              pool.put(
                kinds.puff,
                p.x + offset * cos(p.a),
                p.y + 0.02,
                p.z - offset * sin(p.a),
                0.16 + 0.35 * t,
                0xe4ffff,
                0.9,
                1 - k,
                seed + s,
              )
            }
        }
      }
      if (burn === null) blaze.mesh.visible = false
      else {
        const t = burn,
          going = Math.max(0, Math.min(1, (2.04 - t) * 1.4)),
          flare = Math.exp(-t * 5)
        blaze.burn(dt, {
          base: base.set(pos.x, pos.y - 0.05, pos.z),
          axis: wash.set(0.05 * sin(t * 3), 1, 0.05 * cos(t * 2.3)),
          length: 2.7 + 1.9 * flare,
          radius: 0.95 + 0.9 * flare,
          front: 0.75,
          heat: 0.55 + 0.45 * flare,
          fade: going,
          speed: 3.4 + 4 * flare,
        })
        pool.put(
          kinds.pool,
          pos.x,
          pos.y + 0.08,
          pos.z,
          3.2 + 2 * flare,
          0xff6a10,
          0.8 * going,
          0,
          0,
          1,
        )
        pool.put(kinds.glow, pos.x, pos.y + 1, pos.z, 2.6 + 2 * flare, 0xff5200, 0.5 * going)
        if (t < 0.7) {
          const spread = t / 0.7
          pool.put(
            kinds.wave,
            pos.x,
            pos.y + 0.12,
            pos.z,
            1 + 5.4 * spread ** 0.6,
            0xffa22c,
            1,
            spread,
            1,
            1,
          )
        }
        // Smoke rolls up off the top of the fire.
        for (let i = 0; i < 16; i++) {
          const v = (i * 0.618 + t * 0.55) % 1,
            a = i * 2.4 + t * 0.6
          pool.put(
            kinds.puff,
            pos.x + (0.25 + 0.7 * v) * sin(a),
            pos.y + 2 + 2.9 * v,
            pos.z + (0.25 + 0.7 * v) * cos(a),
            0.32 + 0.75 * v,
            0x4d4348,
            Math.min(0.62, going) * Math.min(1, v * 5),
            v * 0.9,
            i,
          )
        }
        // Embers fly out and fall.
        for (let i = 0; i < 56; i++) {
          const a = i * 2.39996,
            r = 0.3 + t * (1.5 + ((i * 13) % 27) * 0.23)
          const lift = 5 + ((i * 17) % 37) * 0.29,
            h = t * (lift - 12 * t)
          if (h < 0) continue
          const out = (r - 0.3) / Math.max(0.05, t)
          pool.put(
            kinds.streak,
            pos.x + r * sin(a),
            pos.y + h,
            pos.z + r * cos(a),
            (0.05 + 0.014 * (i % 5)) * (1 - t * 0.45),
            [0xff5a14, 0xff9416, 0xffd04a][i % 3],
            1,
            0,
            a,
            out * sin(a) * 0.035,
            (lift - 24 * t) * 0.035,
            out * cos(a) * 0.035,
          )
        }
      }
      pool.end()
    },
  }
}
