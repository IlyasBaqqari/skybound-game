import * as T from 'three'
import { granted, worldProgress } from '../worlds/format/progress.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
const plain = 0x5fe3c0
const kinds = puzzles.map((p) => p.kind)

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
// The scene comes from the world, and the badge in front from the power.
function picture(index, kind) {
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
  if (index !== 2) {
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
  }
  if (kind === 'surf') drawRunToken(c)
  else if (kind) {
    const dash = kind === 'dash'
    c.save()
    c.translate(400, 262)
    c.beginPath()
    for (let j = 0; j < 6; j++) c.lineTo(162 * cos((j * PI) / 3), 162 * sin((j * PI) / 3))
    c.closePath()
    c.fillStyle = dash ? '#9237ef' : '#0577f9'
    c.fill()
    c.lineWidth = 13
    c.strokeStyle = '#14274f'
    c.stroke()
    if (dash) c.rotate(PI / 2)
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
  const h = 2400 / total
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
export function createTide(scene, pause, capacity, onComplete, dull) {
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
    const art = (theme.art ??= picture(theme.scene ?? id, theme.kind))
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
      ? theme.kind
        ? controls[kinds.indexOf(theme.kind)] + ' The oldest stored power always goes first.'
        : 'Every piece of this puzzle has been found.'
      : theme.sites.find((p, i) => !(bits & (1 << i))).hint || 'Look for the tall beams of light.'
    $('puzzleTip').hidden = finished
    $('puzzlePrize').hidden = !finished || !theme.kind
    if (finished && theme.kind) {
      const slots = capacity()
      const bonus =
        celebrate && !theme.progress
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
      ? power + (theme.kind ? ' unlocked' : ' complete')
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
  // A bevelled hexagonal token with a raised triple wake on both faces.
  const disc = new T.CylinderGeometry(token.radius, token.radius, 0.31, token.sides)
  const band = new T.TorusGeometry(token.ring, token.rim, 8, 48)
  const stripe = new T.BoxGeometry(token.width, token.height, 0.066)
  const lemon = new T.MeshStandardMaterial({
    color: gold,
    metalness: 0.4,
    roughness: 0.2,
    emissive: 0xffa100,
    emissiveIntensity: 0.47,
  })
  const pearl = new T.MeshBasicMaterial({ color: 0xfffffb })
  // The rim and both wakes share a material, so they draw as one mesh.
  const waves = [band]
  for (const side of [-1, 1])
    forEachWake((x, y, angle) =>
      waves.push(
        stripe
          .clone()
          .rotateZ(angle)
          .translate(x, y, 0.18 * side),
      ),
    )
  const trim = mergeGeometries(waves)
  function runToken() {
    const root = new T.Group()
    const coin = new T.Mesh(disc, lemon)
    coin.rotation.x = PI / 2
    root.add(coin, new T.Mesh(trim, pearl))
    return root
  }
  // Open, vertical columns in world space. Keep occlusion from terrain,
  // while fading the shaft independently of the world's atmospheric fog.
  const shaft = new T.CylinderGeometry(0.5, 0.5, 43, 24, 1, true)
  function column() {
    const mat = new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      color: gold,
      side: T.DoubleSide,
    })
    mat.forceSinglePass = true
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 columnUV;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\ncolumnUV=uv;')
      shader.fragmentShader =
        'varying vec2 columnUV;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
 #include <color_fragment>
 float h=columnUV.y;
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 float fade=1.-smoothstep(.24,1.,h);
 if(noise>.25+.64*fade)discard;
 diffuseColor.a*=fade*(.41+.24*pow(abs(sin(columnUV.x*25.13274)),12.));
 `,
        )
    }
    const beam = new T.Mesh(shaft, mat)
    beam.position.y = 21.5
    beam.renderOrder = 2
    return beam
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
  const geo = new T.ExtrudeGeometry(outline, {
    depth: 0.21,
    bevelSegments: 2,
    bevelSize: 0.04,
    bevelThickness: 0.04,
  })
  const brass = new T.MeshStandardMaterial({
    color: gold,
    emissive: 0xff8500,
    emissiveIntensity: 0.64,
    roughness: 0.26,
  })
  const face = new T.MeshBasicMaterial({ color: 0xfff2a7 })
  const plate = new T.ShapeGeometry(outline)
  const items = Array.from({ length: 37 }, (_, i) => {
    const root = new T.Group(),
      piece = i < 12
    group.add(root)
    const icon = piece ? new T.Mesh(geo, brass) : runToken()
    const halo = sprite(glow, gold, 3.7)
    root.add(halo, icon)
    let beam
    if (piece) {
      const inset = new T.Mesh(plate, face)
      inset.scale.setScalar(0.84)
      inset.position.z = 0.26
      icon.add(inset)
      beam = column()
      root.add(beam)
    }
    return { root, icon, halo, beam, i, piece, rest: 0 }
  })
  const fx = effects(scene, glow)
  function begin(next, pieces) {
    theme = next
    theme.sites = pieces
    refresh()
    brass.color.set(theme.tint)
    brass.emissive.set(theme.tint)
    for (const o of items) if (o.piece) o.halo.material.color.set(theme.tint)
    for (const [i, p] of pieces.entries()) {
      const o = items[i]
      o.root.position.set(p.x, p.y + 1.5, p.z)
      o.root.visible = !(theme.bits & (1 << i))
      o.rest = 0
    }
  }
  return {
    items,
    runToken,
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
        if (o.piece)
          o.root.visible = show && o.i < theme.sites?.length && !(theme.bits & (1 << o.i))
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
          scene: ['highland', 'rift', 'isles'].indexOf(world.climate),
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
      scan = 0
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
          if (theme.progress) {
            theme.progress.pieces.add(theme.sites[o.i].id)
            theme.progress.save()
          } else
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
    draw(time, pos, yaw, surf, burn) {
      fx.draw(playTime, pos, surf, burn)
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
function effects(scene, glow) {
  const halo = sprite(glow, gold, 3.75)
  const flame = sprite(glow, 0xff5300, 6.2)
  scene.add(halo, flame)
  halo.material.blending = flame.material.blending = T.AdditiveBlending
  const pool = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 240)
  pool.frustumCulled = false
  const ring = new T.Mesh(
    new T.TorusGeometry(1, 0.069, 6, 48),
    new T.MeshBasicMaterial({ color: 0xffac26, transparent: true, depthWrite: false }),
  )
  ring.rotation.x = -PI / 2
  scene.add(pool, ring)
  const ripples = new T.InstancedMesh(
    new T.RingGeometry(0.885, 1, 32),
    new T.MeshBasicMaterial({
      color: 0xcdffff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
    10,
  )
  ripples.frustumCulled = false
  scene.add(ripples)
  const crest = new T.Object3D()
  const scratch = new T.Object3D(),
    color = new T.Color()
  let particles = [],
    step = 0,
    trail = 0,
    count = 0,
    side = 1
  const prev = new T.Vector3()
  function display(x, y, z, w, h, d, tint, angle = 0) {
    if (count >= 240) return
    scratch.position.set(x, y, z)
    scratch.scale.set(w, h, d)
    scratch.rotation.set(0, angle, 0)
    scratch.updateMatrix()
    pool.setMatrixAt(count, scratch.matrix)
    pool.setColorAt(count++, color.set(tint))
  }
  return {
    reset() {
      particles = []
      trail = step = 0
    },
    step(dt, pos, wet, running) {
      for (const p of particles) p.age += dt
      while (particles.length && particles[0].age > 0.55) particles.shift()
      if (!running) {
        prev.copy(pos)
        return
      }
      const a = Math.atan2(pos.x - prev.x, pos.z - prev.z)
      prev.copy(pos)
      if ((trail -= dt) <= 0) {
        trail = 0.016
        particles.push({ age: 0, x: pos.x, y: pos.y + 0.18, z: pos.z, a, wet })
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
    draw(time, pos, surf, burn) {
      count = 0
      halo.visible = surf > 0
      let n = 0
      halo.position.copy(pos)
      halo.position.y += 1
      halo.material.opacity = 0.81 + 0.11 * sin(time * 10)
      for (const p of particles) {
        const t = p.age,
          k = 1 - t / 0.55
        if (p.ring) {
          const radius = 0.23 + 4.9 * t
          crest.rotation.set(-PI / 2, p.a, 0, 'YXZ')
          crest.scale.set(radius, 1.48 * radius, 1)
          crest.position.set(p.x, p.y + 0.066, p.z)
          crest.updateMatrix()
          ripples.setMatrixAt(n++, crest.matrix)
        } else if (p.vy) {
          const y = p.y + t * (p.vy - 12 * t)
          if (y > p.y)
            display(
              p.x + p.dx * t,
              y,
              p.z + p.dz * t,
              0.115 * k,
              0.32 * k,
              0.115 * k,
              p.vy % 2 ? 0xb2ffff : 0xffffff,
            )
        } else {
          display(
            p.x,
            p.y + 0.32 * t,
            p.z,
            0.38 * k,
            0.16 * k,
            0.76 * k,
            t < 0.13 ? 0xffffb3 : 0xffd02a,
            p.a,
          )
          if (p.wet)
            for (const s of [-1, 1]) {
              const offset = s * (0.22 + t * 4.5)
              display(
                p.x + offset * cos(p.a),
                p.y - 0.046,
                p.z - offset * sin(p.a),
                0.205 * k,
                0.184 * k,
                1.28 * k,
                0xabfffa,
                p.a - s * 0.22,
              )
            }
        }
      }
      ripples.count = n
      ripples.visible = n > 0
      if (n) ripples.instanceMatrix.needsUpdate = true
      ring.visible = flame.visible = burn !== null
      if (burn !== null) {
        const t = burn
        flame.position.copy(pos)
        flame.position.y += 0.65
        flame.material.opacity = Math.max(0, Math.min(0.87, 2 - t))
        ring.position.copy(pos)
        ring.position.y += 0.15
        ring.scale.setScalar(1 + 5 * t)
        ring.material.opacity = Math.max(0, 1 - 1.01 * t)
        for (let i = 0; i < 86; i++) {
          const a = i * 2.39996,
            r = 0.3 + t * (1.5 + ((i * 13) % 27) * 0.23)
          const h = t * (5 + ((i * 17) % 37) * 0.29 - 12 * t)
          if (h < 0) continue
          const w = (0.09 + 0.065 * (i % 5)) * (1 - t * 0.55)
          display(
            pos.x + r * sin(a),
            pos.y + h,
            pos.z + r * cos(a),
            w,
            w * 2.1,
            w,
            [0xff4200, 0xff9416, 0xffe550][i % 3],
          )
        }
        for (let i = 0; i < 48; i++) {
          const a = i * 2.4 + t,
            r = ((i % 6) + 2) * 0.118,
            v = (i * 0.618 + t * 1.65) % 1
          const k = Math.min(1, (2.04 - t) * 1.7) * (1 - v)
          display(
            pos.x + r * sin(a),
            pos.y + 0.18 + v * (1.6 + (i % 4) * 0.38),
            pos.z + r * cos(a),
            0.29 * k,
            0.79 * k,
            0.29 * k,
            v > 0.57 ? 0xff4406 : i % 2 ? 0xffae1a : 0xffef72,
          )
        }
      }
      pool.count = count
      pool.visible = count > 0
      if (count) {
        pool.instanceMatrix.needsUpdate = true
        pool.instanceColor.needsUpdate = true
      }
    },
  }
}
