import * as T from 'three'

const paints = {
  Gravel: ['#887461', '#d4be9c'],
  Road: ['#d4bc91', '#535f6c'],
  Dirt: ['#986b46', '#de9d55'],
  Stone: ['#645f5a', '#aba8a4'],
  Sand: ['#b4783e', '#f2cc80'],
  Trail: ['#795b42', '#bea677'],
}
export function pathEditor(game, $, draft, change, focus, notify, arm) {
  const {
    paving,
    terrain: { surface, region },
  } = game
  const ctx = paving.image.getContext('2d')
  const guide = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x83ffe0, depthTest: false }),
  )
  guide.renderOrder = 300
  guide.visible = false
  game.display.scene.add(guide)
  let lastMesh, lastPaths
  let originals = [],
    active,
    mode = 'draw',
    drag = null
  const all = () => [
    ...originals.filter((o) => !draft().paths.some((p) => p.id === o.id)),
    ...draft().paths.filter((p) => !p.hidden),
  ]
  function paint() {
    const paths = JSON.stringify(draft().paths)
    if (lastMesh === game.landscapeSource.mesh && paths === lastPaths) {
      list()
      return
    }
    lastMesh = game.landscapeSource.mesh
    lastPaths = paths
    originals = []
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, 3072, 3072)
    const changed = new Set(draft().paths.map((o) => o.id))
    // Record the game's actual polylines. Suppress every paint pass of an
    // overridden path while leaving paving, plazas and unrelated paths intact.
    let points = [],
      record
    const trace = new Proxy(ctx, {
      get(t, k) {
        if (k === 'beginPath')
          return () => {
            points = []
            record = null
            t.beginPath()
          }
        if (k === 'lineTo' || k === 'moveTo')
          return (x, z) => {
            points.push({ x, z })
            t[k](x, z)
          }
        if (k === 'stroke')
          return () => {
            if (points.length >= 2) {
              if (!record) {
                const n = originals.length
                record = {
                  id: 'original-' + n,
                  name: 'Path ' + (n + 1),
                  points,
                  width: t.lineWidth,
                  style: t.lineWidth > 7 ? 'Road' : 'Trail',
                }
                originals.push(record)
              }
              if (changed.has(record.id)) return
            }
            t.stroke()
          }
        const value = t[k]
        return typeof value === 'function' ? value.bind(t) : value
      },
      set(t, k, v) {
        t[k] = v
        return true
      },
    })
    if (!game.session.studioBlank) game.roads(trace)
    const scale = 3072 / (region.isles ? 1080 : 800)
    ctx.setTransform(scale, 0, 0, scale, 1536, 1536)
    ctx.lineJoin = ctx.lineCap = 'round'
    for (const p of draft().paths) {
      if (p.hidden || p.points.length < 2) continue
      ctx.beginPath()
      for (const pt of p.points) ctx.lineTo(pt.x, pt.z)
      const [edge, base] = paints[p.style] ?? paints.Trail
      for (const [width, color, dash] of [
        [p.width, edge, []],
        [p.width * 0.86, base, []],
        ...(p.style === 'Road'
          ? [[0.2, '#ffedb0', [3, 4]]]
          : p.style === 'Gravel'
            ? [[p.width * 0.42, '#bdab94', [0.18, 1.7]]]
            : []),
      ]) {
        ctx.lineWidth = width
        ctx.strokeStyle = color
        ctx.setLineDash(dash)
        ctx.stroke()
      }
    }
    ctx.restore()
    paving.needsUpdate = true
    list()
  }
  function list() {
    const options = all()
    $('pathList').replaceChildren(
      new Option('New path', ''),
      ...options.map((o) => new Option(o.name + ' · ' + o.style, o.id)),
    )
    $('pathList').value = options.some((o) => o.id === active) ? active : ''
    $('pathDelete').disabled = $('pathFocus').disabled = !$('pathList').value
  }
  const current = () => all().find((o) => o.id === active)
  function display(p) {
    guide.visible = !!p
    if (!p) return
    guide.geometry.dispose()
    guide.geometry = new T.BufferGeometry().setFromPoints(
      p.points.map((v) => new T.Vector3(v.x, surface.height(v.x, v.z) + 0.24, v.z)),
    )
  }
  function choose(p) {
    active = p?.id
    list()
    display(p)
    if (p) {
      $('pathWidth').value = p.width
      $('pathStyle').value = p.style
      $('pathName').value = p.name
    }
    $('pathValue').textContent = $('pathWidth').value + ' m'
  }
  function setMode(next) {
    mode = next
    for (const id of ['draw', 'edit', 'pick']) $('path' + id).classList.toggle('on', id === mode)
    $('hint').textContent =
      mode === 'draw'
        ? 'Drag across the ground to draw a path'
        : mode === 'edit'
          ? 'Drag a section of the highlighted path to reshape it'
          : 'Click near a path to select it'
  }
  function store(p) {
    const paths = draft().paths
    const idx = paths.findIndex((o) => o.id === p.id)
    if (idx < 0 && paths.length >= 500) return notify('Path limit reached')
    if (idx < 0) paths.push(p)
    else paths[idx] = p
    active = p.hidden ? null : p.id
    paint()
    choose(current())
  }
  function down(point) {
    if (!point) return
    if (mode === 'draw') {
      if (draft().paths.length >= 500) return notify('Path limit reached')
      drag = {
        item: {
          id: crypto.randomUUID(),
          name: $('pathName').value.trim() || 'Path ' + (all().length + 1),
          style: $('pathStyle').value,
          width: +$('pathWidth').value,
          points: [{ x: point.x, z: point.z }],
        },
      }
      return
    }
    let best = null,
      min = Infinity
    for (const p of mode === 'edit' && current() ? [current()] : all()) {
      for (let i = 1; i < p.points.length; i++) {
        const a = p.points[i - 1],
          b = p.points[i],
          dx = b.x - a.x,
          dz = b.z - a.z
        const t = T.MathUtils.clamp(
          ((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx * dx + dz * dz || 1),
          0,
          1,
        )
        const d = Math.hypot(point.x - a.x - dx * t, point.z - a.z - dz * t)
        if (d < min) {
          min = d
          best = { p, i, t }
        }
      }
    }
    if (!best || min > Math.max(8, best.p.width)) return notify('Click closer to a path')
    choose(best.p)
    if (mode === 'pick') {
      setMode('edit')
      return
    }
    const item = structuredClone(best.p)
    let i = best.i
    if (best.t < 0.15) i--
    else if (best.t < 0.85 && item.points.length < 2000)
      item.points.splice(i, 0, { x: point.x, z: point.z })
    drag = { item, i, anchor: point.clone(), source: structuredClone(item.points) }
  }
  function move(p) {
    if (!drag || !p) return
    const { item, i, anchor, source } = drag
    if (i === undefined) {
      const last = item.points.at(-1)
      if (item.points.length < 2000 && Math.hypot(last.x - p.x, last.z - p.z) > 0.45)
        item.points.push({ x: p.x, z: p.z })
    } else {
      for (let n = 0; n < item.points.length; n++) {
        const w = Math.max(
          0,
          1 -
            Math.hypot(source[n].x - anchor.x, source[n].z - anchor.z) /
              Math.max(8, item.width * 2),
        )
        item.points[n] = {
          x: source[n].x + (p.x - anchor.x) * w,
          z: source[n].z + (p.z - anchor.z) * w,
        }
      }
      item.points[i] = { x: p.x, z: p.z }
    }
    display(item)
  }
  function up() {
    if (drag?.item.points.length > 1) {
      change()
      store(drag.item)
      setMode('edit')
    }
    drag = null
  }
  $('pathList').onchange = () => {
    choose(all().find((o) => o.id === $('pathList').value))
    setMode(active ? 'edit' : 'draw')
  }
  $('pathWidth').oninput = () => ($('pathValue').textContent = $('pathWidth').value + ' m')
  for (const key of ['pathWidth', 'pathName', 'pathStyle'])
    $(key).onchange = () => {
      const p = current()
      if (!p) return
      change()
      store({
        ...p,
        width: +$('pathWidth').value,
        style: $('pathStyle').value,
        name: $('pathName').value.trim() || p.name,
      })
    }
  $('pathDelete').onclick = () => {
    const p = current()
    if (!p) return
    change()
    store({ ...p, hidden: true })
    setMode('draw')
  }
  $('pathFocus').onclick = () => {
    const p = current()?.points
    if (p) {
      const at = p[Math.floor(p.length / 2)]
      focus({ ...at, y: surface.height(at.x, at.z) }, 30)
    }
  }
  for (const id of ['draw', 'edit', 'pick'])
    $('path' + id).onclick = () => {
      if (id === 'draw') {
        choose(null)
        $('pathName').value = ''
      }
      setMode(id)
    }
  return {
    open() {
      arm('Paths')
      choose(null)
      setMode('draw')
    },
    paint,
    lines: () => all().map((p) => p.points),
    down,
    move,
    up,
    stop() {
      guide.visible = false
      drag = null
      active = null
    },
  }
}
