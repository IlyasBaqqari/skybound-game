import * as T from 'three'
import { contains, covers, outline } from '../worlds/shared/areas.js'
import { dispose, positionAsset } from '../worlds/format/assets.js'

const colours = ['#ff8744', '#ff4877', '#04bd94', '#49a7ff', '#ac89ff', '#ffc53d', '#28ed91']

// Unit volumes, scaled and rotated exactly like any other object.
function volumeGeometry(zone) {
  if (zone.shape === 'circle') return new T.CylinderGeometry(0.5, 0.5, 1, 48).translate(0, 0.5, 0)
  if (zone.shape === 'polygon') {
    const shape = new T.Shape(zone.points.map(([u, v]) => new T.Vector2(u, -v)))
    return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2)
  }
  return new T.BoxGeometry().translate(0, 0.5, 0)
}
function label(text, color) {
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')
  ctx.font = '600 34px Barlow, sans-serif'
  canvas.width = Math.ceil(ctx.measureText(text).width) + 58
  canvas.height = 58
  ctx.font = '600 34px Barlow, sans-serif'
  ctx.fillStyle = '#101a26e8'
  ctx.roundRect(0, 0, canvas.width, 58, 14)
  ctx.fill()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(24, 29, 8, 0, 7)
  ctx.fill()
  ctx.fillStyle = 'white'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 42, 31)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, toneMapped: false }),
  )
  sprite.scale.set((canvas.width / 58) * 0.036, 0.036, 1)
  sprite.renderOrder = 210
  return sprite
}

export function createAreas(game, helpers, tools) {
  const { navigation, session, rings, terrain } = game
  const { surface, region } = terrain
  const { $, getDraft, change, select, notify, topView } = tools
  const volumes = new T.Group(),
    sketch = new T.Group()
  volumes.visible = false
  helpers.add(volumes, sketch)
  let native = [],
    places = [],
    rest,
    drawing = null,
    start = null,
    trace = []

  // Levels have no named places. The same tools draw their out of bounds boxes.
  const bounds = () => !!session.mode || getDraft().world?.type === 'level'
  const zones = () => (bounds() ? getDraft().oob : getDraft().pois)
  function setZones(value) {
    if (bounds()) getDraft().oob = value
    else getDraft().pois = value
  }
  // The world's own areas, replaced by any edited copy, then the new ones.
  function list() {
    const pois = zones()
    return [
      ...native.map((zone) => pois.find((p) => p.id === zone.id) ?? zone).filter((z) => !z.removed),
      ...pois.filter((p) => !p.id.startsWith('area:')),
    ]
  }
  const get = (id) => list().find((zone) => zone.id === id)
  const isNative = (id) => id?.startsWith('area:')
  const edited = (id) => zones().some((p) => p.id === id)
  function capture() {
    const blank = session.studioBlank || bounds()
    native = blank ? [] : navigation.zones.map((z) => ({ ...z }))
    places = []
    cancel()
  }
  // Start editing an original area without changing the shared world data.
  function own(id) {
    const pois = zones()
    let zone = pois.find((p) => p.id === id)
    if (!zone) {
      zone = structuredClone(native.find((z) => z.id === id))
      pois.push(zone)
    }
    return zone
  }
  const samePlace = (a, b) =>
    a.shape === b.shape && ['x', 'y', 'z', 'w', 'h', 'd', 'yaw'].every((k) => a[k] === b[k])

  function rebuildPlaces() {
    if (bounds()) {
      rest = undefined
      places = list().map((zone) => ({ ...zone, zone, native: false, total: 0 }))
      return
    }
    const base = session.studioBlank ? [] : navigation.placeList()
    const { style } = getDraft()
    const unplaced = base.find((a) => !a.radius)
    rest = {
      ...(unplaced ?? { name: 'Open ground' }),
      color: unplaced?.color ?? (style.tint === '#ffffff' ? '#ffbb00' : style.tint),
      coin: region.token === 'coin',
      slice: region.token === 'slice',
      index: base.indexOf(unplaced),
      total: 0,
      found: 0,
    }
    places = list().map((zone) => {
      const index = isNative(zone.id) ? +zone.id.slice(5) : -1,
        source = native.find((z) => z.id === zone.id)
      return {
        ...base[index],
        coin: region.token === 'coin',
        slice: region.token === 'slice',
        id: zone.id,
        name: zone.name,
        color: zone.color,
        x: zone.x,
        z: zone.z,
        zone,
        index,
        total: 0,
        found: 0,
        native: !!source,
        moved: !source || !samePlace(zone, source),
        tinted: !source || zone.color !== source.color,
      }
    })
  }
  // New areas claim whatever is inside them. Original areas keep the
  // collectibles the game assigned until they are moved, resized or removed.
  function placeFor(point, index = -1) {
    if (bounds()) return rest
    const drawn = places.findLast((p) => !p.native && contains(p.zone, point))
    if (drawn) return drawn
    const moved = places.findLast((p) => p.native && p.moved && contains(p.zone, point))
    if (moved) return moved
    const own = index >= 0 && places.find((p) => p.native && p.index === index && !p.moved)
    return own || rest
  }
  function sync() {
    rebuildPlaces()
    if (bounds()) {
      renderList()
      drawVolumes()
      return places
    }
    const base = navigation.placeList()
    for (const r of rings) {
      r.sourceArea ??= r.area
      if (r.position.y < -9000) continue
      r.area = placeFor(r.position, base.indexOf(r.sourceArea))
      r.area.total++
    }
    for (const o of getDraft().objects) if (o.kind === 'Collectible') placeFor(o).total++
    renderList()
    drawVolumes()
    return places
  }
  function drawVolumes() {
    while (volumes.children.length) dispose(volumes.children[0])
    if (!volumes.visible) return
    for (const p of places) {
      const root = new T.Group()
      root.userData.id = p.id
      const geometry = volumeGeometry(p.zone)
      const fill = new T.Mesh(
        geometry,
        new T.MeshBasicMaterial({
          color: p.color,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      )
      const edges = new T.LineSegments(
        new T.EdgesGeometry(geometry, 30),
        new T.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.7 }),
      )
      root.add(fill, edges)
      positionAsset(root, p.zone)
      const tag = label(p.name, p.color)
      tag.position.set(p.zone.x, p.zone.y + p.zone.h, p.zone.z)
      const wrap = new T.Group()
      wrap.add(root, tag)
      wrap.userData.id = p.id
      volumes.add(wrap)
    }
    highlight(tools.selected())
  }
  function highlight(id) {
    for (const wrap of volumes.children) {
      const on = wrap.userData.id === id,
        [fill, edges] = wrap.children[0].children
      fill.material.opacity = on ? 0.24 : 0.1
      edges.material.opacity = on ? 1 : 0.6
    }
  }
  function show(value) {
    if (volumes.visible === value) return
    volumes.visible = value
    drawVolumes()
  }
  // Keep the visible volume with the handles while it is dragged.
  function follow(zone) {
    const wrap = volumes.children.find((w) => w.userData.id === zone.id)
    if (!wrap) return
    positionAsset(wrap.children[0], zone)
    wrap.children[1].position.set(zone.x, zone.y + zone.h, zone.z)
  }
  function pick(ray) {
    if (!volumes.visible) return
    // Overlaps are common. Prefer the smallest area under the pointer.
    const hits = ray.intersectObject(volumes, true).filter((h) => h.object.isMesh)
    const ids = new Set(hits.map((h) => h.object.parent.userData.id))
    return [...ids]
      .map(get)
      .filter(Boolean)
      .sort((a, b) => a.w * a.d * a.h - b.w * b.d * b.h)[0]?.id
  }
  function renderList() {
    const root = $('areaList')
    root.replaceChildren()
    for (const p of [...places].sort((a, b) => a.native - b.native)) {
      const b = document.createElement('button'),
        dot = document.createElement('i'),
        name = document.createElement('span'),
        count = document.createElement('small')
      b.className = 'areaRow'
      dot.style.background = p.color
      name.textContent = p.name
      if (!bounds()) {
        count.textContent = p.total
        b.title = p.total + (p.total === 1 ? ' collectible' : ' collectibles')
      }
      b.classList.toggle('on', p.id === tools.selected())
      b.append(dot, name, count)
      b.onclick = () => {
        select(p.id)
        tools.focus(
          { x: p.x, y: surface.height(p.x, p.z) || p.zone.y, z: p.z },
          Math.max(p.zone.w, p.zone.d, 20) * 1.1,
        )
      }
      root.append(b)
    }
    const gone = native.filter((z) => zones().some((p) => p.id === z.id && p.removed))
    for (const z of gone) {
      const b = document.createElement('button')
      b.className = 'areaRow gone'
      b.textContent = 'Restore ' + z.name
      b.onclick = () => {
        change()
        setZones(zones().filter((p) => p.id !== z.id))
        tools.redraw()
      }
      root.append(b)
    }
    if (bounds()) $('areaRest').textContent = places.length ? '' : 'None yet.'
    else $('areaRest').textContent = rest.total + ' outside every area · ' + rest.name
  }

  function arm(shape) {
    select(null)
    drawing = shape
    start = null
    for (const k of ['box', 'circle', 'polygon']) $('area-' + k).classList.toggle('on', k === shape)
    topView()
    $('hint').textContent = {
      box: 'Drag corner to corner to draw the area',
      circle: 'Drag outwards from the centre',
      polygon: 'Drag around the outline, then let go',
    }[shape]
  }
  function cancel() {
    drawing = start = null
    trace = []
    while (sketch.children.length) dispose(sketch.children[0])
    for (const k of ['box', 'circle', 'polygon']) $('area-' + k).classList.remove('on')
  }
  function draft(point) {
    if (drawing === 'circle') {
      const r = Math.max(2, Math.hypot(point.x - start.x, point.z - start.z))
      return { shape: 'circle', x: start.x, z: start.z, w: r * 2, d: r * 2, yaw: 0 }
    }
    const xs = drawing === 'box' ? [start.x, point.x] : trace.map((p) => p.x),
      zs = drawing === 'box' ? [start.z, point.z] : trace.map((p) => p.z)
    const x0 = Math.min(...xs),
      z0 = Math.min(...zs),
      w = Math.max(4, Math.max(...xs) - x0),
      d = Math.max(4, Math.max(...zs) - z0)
    const zone = { shape: drawing, x: x0 + w / 2, z: z0 + d / 2, w, d, yaw: 0 }
    if (drawing === 'polygon')
      zone.points = trace.map((p) => [(p.x - zone.x) / w, (p.z - zone.z) / d])
    return zone
  }
  function draw(zone) {
    while (sketch.children.length) dispose(sketch.children[0])
    const points = outline(zone)
    points.push(points[0])
    const line = new T.Line(
      new T.BufferGeometry().setFromPoints(
        points.map(({ x, z }) => new T.Vector3(x, (surface.height(x, z) || start.y) + 0.5, z)),
      ),
      new T.LineBasicMaterial({ color: nextColour(), depthTest: false }),
    )
    line.renderOrder = 200
    line.frustumCulled = false
    sketch.add(line)
  }
  const nextColour = () =>
    bounds() ? '#ff4d4d' : colours[zones().filter((p) => !isNative(p.id)).length % colours.length]
  function down(point) {
    if (!drawing || !point) return false
    if (zones().length >= 150) {
      notify('Area limit reached')
      return false
    }
    start = point.clone()
    trace = [start]
    return true
  }
  function move(point) {
    if (!start || !point) return
    if (drawing === 'polygon') {
      const last = trace.at(-1)
      if (Math.hypot(last.x - point.x, last.z - point.z) < 1.5 || trace.length >= 200) return
      trace.push(point.clone())
      if (trace.length < 3) return
    }
    draw(draft(point))
    $('hint').textContent = (({ w, d }) => Math.round(w) + ' × ' + Math.round(d) + ' m')(
      draft(point),
    )
  }
  function up(point) {
    if (!start) return
    const small =
      drawing === 'polygon'
        ? trace.length < 4
        : !point || Math.hypot(point.x - start.x, point.z - start.z) < 2
    if (small) {
      start = null
      return notify('Drag further to give the area a size')
    }
    const zone = draft(point ?? trace.at(-1))
    // Cover the ground inside the outline, with headroom for raised routes.
    let low = Infinity,
      high = -Infinity
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        const p = { x: zone.x + (i / 12 - 0.5) * zone.w, z: zone.z + (j / 12 - 0.5) * zone.d }
        const y = surface.height(p.x, p.z)
        if (!Number.isFinite(y) || !covers(zone, p)) continue
        low = Math.min(low, y)
        high = Math.max(high, y)
      }
    if (low === Infinity) low = high = start.y
    zone.y = Math.floor(low - 3)
    zone.h = Math.ceil(high + 25) - zone.y
    cancel()
    add(zone)
    $('rename').focus()
    $('rename').select()
  }
  function add(zone) {
    zone.id = tools.newId('Place')
    zone.color = nextColour()
    zone.name =
      (bounds() ? 'Out of bounds ' : 'Area ') + (zones().filter((p) => !isNative(p.id)).length + 1)
    change()
    zones().push(zone)
    tools.redraw()
    select(zone.id)
  }
  // A ready-made box, centred where you clicked.
  function drop(point) {
    if (zones().length >= 150) return notify('Area limit reached')
    add({ shape: 'box', x: point.x, y: point.y, z: point.z, w: 20, h: 12, d: 20, yaw: 0 })
  }
  // Catch falls anywhere under the lowest piece of a course.
  function below(low) {
    const across = region.limit * 2
    add({ shape: 'box', x: 0, y: low - 100, z: 0, w: across, h: 94, d: across, yaw: 0 })
  }
  function copy(id) {
    const { x, w, ...zone } = structuredClone(get(id))
    add({ ...zone, w, x: x + w + 2 })
  }
  function remove(id) {
    const pois = zones()
    if (isNative(id)) own(id).removed = true
    else
      pois.splice(
        pois.findIndex((p) => p.id === id),
        1,
      )
  }
  function revert(id) {
    setZones(zones().filter((p) => p.id !== id))
  }
  // Game code reports an original area. Translate it to the edited one.
  function resolve(area, point) {
    if (area?.zone && places.includes(area)) return area
    return placeFor(point, navigation.placeList().indexOf(area))
  }
  return {
    capture,
    sync,
    list,
    get,
    own,
    drop,
    below,
    copy,
    zones,
    edited,
    isNative,
    show,
    follow,
    pick,
    highlight,
    renderList,
    arm,
    cancel,
    down,
    move,
    up,
    remove,
    revert,
    placeFor,
    resolve,
    get armed() {
      return !!drawing
    },
    get visible() {
      return volumes.visible
    },
    get places() {
      return rest?.total || !places.length ? [...places, ...(rest ? [rest] : [])] : places
    },
    limit: () => region.limit,
  }
}
