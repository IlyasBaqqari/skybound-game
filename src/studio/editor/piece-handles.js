import * as T from 'three'
import {
  bottomLimits,
  bottomOf,
  isHeight,
  isHollow,
  heightOf,
  isRaised,
  mostPoints,
  pieceModel,
  pieceSpots,
  pieceTurn,
  pointAt,
  risenGround,
} from '../../worlds/format/land-pieces.js'
import { positionAsset } from '../../worlds/format/assets.js'
import { angles } from '../../worlds/shared/pieces.js'

const { clamp } = T.MathUtils
const MOST = 400

// Dots on a land piece itself. Three colours set its size, one leans it over, and one sets how
// far the ground it brings up runs out. White ones are points on the land,
// which can be pulled any way, and the land near them follows. Faint ones are good places to
// pull from, and become points once they are dragged.
export function createPieceHandles(studio) {
  const { $, camera, change, current, fields, helpers, invalidate, models, snap } = studio
  const holder = document.createElement('div')
  holder.id = 'pieceHandles'
  // Under the panels, so a dot never covers a button.
  $('viewport').after(holder)
  const metres = (n) => Math.round(n * 10) / 10 + ' m'

  // ---- Where things are on screen
  const at = new T.Vector3(),
    pixel = new T.Vector2(),
    ray = new T.Raycaster(),
    plane = new T.Plane()
  function project(p) {
    at.copy(p).project(camera)
    return pixel.set(((1 + at.x) * innerWidth) / 2, ((1 - at.y) * innerHeight) / 2).clone()
  }
  const behind = (p) => at.copy(p).project(camera).z > 1
  const world = (o, [x, y, z]) => new T.Vector3(x, y, z).applyMatrix4(pieceTurn(o)).add(o)
  const local = (o, p) => p.clone().sub(o).applyMatrix4(pieceTurn(o).transpose()).toArray()
  // How many pixels one metre is along a direction, and which way it goes on screen.
  function along(p, way) {
    const step = Math.max(0.5, camera.position.distanceTo(p) / 60),
      d = project(p.clone().addScaledVector(way, step)).sub(project(p)).divideScalar(step)
    // Looking straight along it, up and down still work.
    return d.length() < 0.6 ? d.set(0, -4) : d
  }
  // Where the pointer is on a plane through a point: upright and facing you, or level when
  // looking down or holding Shift.
  function under(e, p, flat) {
    ray.setFromCamera(
      pixel.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2),
      camera,
    )
    const way = camera.getWorldDirection(new T.Vector3())
    if (flat) way.set(0, 1, 0)
    else way.setY(0).normalize()
    return ray.ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(way, p), new T.Vector3())
  }
  const step = (n) => (snap() ? Math.round(n / snap()) * snap() : n)

  // ---- One dot, and dragging it
  let drag = null
  function dot(name, color, take) {
    const b = document.createElement('button')
    b.className = 'pieceHandle'
    b.style.setProperty('--face', color)
    b.setAttribute('aria-label', name)
    b.dataset.name = name
    holder.append(b)
    b.onpointerdown = (e) => {
      if (e.button !== 0 || !current()) return
      b.setPointerCapture(e.pointerId)
      drag = { b, x: e.clientX, y: e.clientY, moved: false }
      b.pulled = false
    }
    b.onpointermove = (e) => {
      if (drag?.b !== b || !b.hasPointerCapture(e.pointerId)) return
      if (!drag.moved) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 3) return
        change()
        drag.pull = take(drag, e)
        drag.moved = b.pulled = true
        studio.dragging = true
      }
      const o = current()
      if (!o || !drag.pull) return
      b.dataset.name = drag.pull(o, e)
      positionAsset(models.get(o.id), o)
      studio.sketchLandPieces()
      fields()
      invalidate()
    }
    b.onlostpointercapture = () => {
      const { moved } = drag ?? {}
      drag = null
      studio.dragging = false
      if (moved && current()) studio.updateModel(current())
    }
    return b
  }

  // ---- Its size
  const leans = ({ shape }) => isHeight(shape) && shape !== 'island',
    tip = (o) => [leans(o) ? (o.leanX ?? 0) : 0, o.h, leans(o) ? (o.leanZ ?? 0) : 0]
  const side = (axis, sign) => {
    const dim = axis ? 'd' : 'w'
    return {
      name: axis ? 'Depth' : 'Width',
      says: axis ? ' deep' : ' wide',
      color: axis ? '#75beff' : '#ff786e',
      dim,
      least: 2,
      twice: 2,
      at: (o) => [
        axis ? 0 : (sign * o.w) / 2,
        ['island', 'pool'].includes(o.shape) ? o.h : isHeight(o.shape) ? 0 : o.h / 2,
        axis ? (sign * o.d) / 2 : 0,
      ],
      way: axis ? [0, 0, sign] : [sign, 0, 0],
    }
  }
  const sizes = [
    {
      name: 'Height',
      says: ' tall',
      color: '#91ec85',
      dim: 'h',
      least: 1,
      twice: 1,
      // Clear of the point at the top.
      above: 30,
      at: (o) => (o.shape === 'pool' ? [0, 0, 0] : tip(o)),
      way: [0, 1, 0],
    },
    side(0, 1),
    side(0, -1),
    side(1, 1),
    side(1, -1),
  ]
  for (const s of sizes) {
    s.b = dot(s.name, s.color, (start) => {
      const o = current(),
        from = o[s.dim],
        turn = pieceTurn(o),
        way = new T.Vector3(...s.way).applyMatrix4(turn),
        rim = o.y + o.h,
        deep = s.dim === 'h' && o.shape === 'pool',
        dir = along(world(o, s.at(o)), deep ? way.negate() : way)
      return (o, e) => {
        const by = ((e.clientX - start.x) * dir.x + (e.clientY - start.y) * dir.y) / dir.lengthSq()
        o[s.dim] = clamp(from + step(by * s.twice), s.least, MOST)
        // A basin is dug deeper from its rim.
        if (deep) o.y = rim - o.h
        return metres(o[s.dim]) + (deep ? ' deep' : s.says)
      }
    })
    s.b.dataset.handle = s.name.toLowerCase()
  }

  // Its top moves over, and the rest leans after it.
  const lean = dot('Lean', '#d6a6ff', (start, e) => {
    const o = current(),
      from = [o.leanX ?? 0, o.leanZ ?? 0],
      turn = pieceTurn(o).transpose(),
      p = world(o, tip(o)),
      flat = camera.getWorldDirection(new T.Vector3()).y < -0.8,
      first = under(e, p, flat)
    return (o, now) => {
      const to = under(now, p, flat)
      if (!to || !first) return 'Lean'
      const by = to.sub(first).setY(0).applyMatrix4(turn),
        most = Math.max(o.w, o.d) / 2
      o.leanX = clamp(from[0] + step(by.x), -most, most)
      o.leanZ = clamp(from[1] + step(by.z), -most, most)
      return 'Leans ' + metres(Math.hypot(o.leanX, o.leanZ))
    }
  })
  lean.dataset.handle = 'lean'
  // Where the ground it brings up runs out, towards one corner.
  const CORNER = 0.75,
    ground = (x, z) => studio.surface.baseHeight(x, z)
  const toe = dot('Slopes', '#ffd76b', (start) => {
    const o = current(),
      risen = risenGround(o, ground),
      { out, at: spot } = risen.toe(CORNER),
      p = new T.Vector3(spot[0], ground(...spot), spot[1]),
      dir = along(p, new T.Vector3(spot[0] - o.x, 0, spot[1] - o.z).normalize())
    return (o, e) => {
      const by = ((e.clientX - start.x) * dir.x + (e.clientY - start.y) * dir.y) / dir.lengthSq(),
        flare = risen.flareFor(CORNER, Math.max(0.5, out + by))
      if (flare !== null) o.flare = clamp(flare, 0, 1)
      return metres(risenGround(o, ground).toe(CORNER).out) + ' out'
    }
  })
  toe.dataset.handle = 'slopes'

  // ---- Its bottom
  // While that is being shaped, only its own dots show. The view goes under anything that has
  // to be seen from below, and comes back afterwards.
  let below = null
  const shaping = () => !!below && below.id === current()?.id
  const deepest = (o) => {
    const { from, deep, x, z } = bottomOf(o)
    return [x, from - deep, z]
  }
  // Part way up its side, where pulling makes it flatter.
  const flank = (o) => {
      const { from, deep, flat, x, z } = bottomOf(o),
        out = T.MathUtils.lerp(0.34, 0.46, flat)
      return [out * o.w + x * 0.6, from - deep * T.MathUtils.lerp(0.45, 0.7, flat), z * 0.6]
    },
    hasBottom = (o) => o?.kind === 'Land' && studio.volume.bottomed(o)
  // Where a spot on the bottom has ended up, weathering and all.
  const onBottom = (o, spot) => {
    const p = world(o, spot),
      y = isHeight(o.shape) ? studio.volume.pieceTop(o, p.x, p.z, true) : null
    return y === null ? p : p.setY(y)
  }
  function shapeBottom(on) {
    const o = current()
    if (on === shaping()) return
    if (on && !hasBottom(o))
      return studio.notify('Its bottom is in the ground. Choose Apart to shape it.')
    if (on) {
      picked = null
      below = { id: o.id }
      if (!carved(o)) {
        below.back = [camera.position.clone(), studio.orbit.target.clone()]
        lookUnder(o)
      }
    } else {
      const { back } = below
      below = null
      picked = null
      if (back) studio.glide(...back)
    }
    fields()
    invalidate()
  }
  const carved = (o) => isHollow(o.shape) || !!o.hollow
  const floorAt = ({ x, z }) => studio.surface.baseHeight(x, z) + 1.6
  // Nor does moving about take it there.
  function stayAbove() {
    if (!below?.above || studio.gliding) return
    const least = floorAt(camera.position)
    if (camera.position.y < least) camera.position.y = least
  }
  // From the same side, but low down and looking up at it. Never from under the ground.
  function lookUnder(o) {
    const { from, deep } = bottomOf(o),
      centre = world(o, [0, from - deep * 0.55, 0]),
      far = Math.max(o.w, o.d, deep, 8) * 1.7,
      way = camera.position.clone().sub(centre).setY(0)
    if (way.lengthSq() < 1) way.set(0, 0, 1)
    way.normalize()
    const eye = centre.clone().addScaledVector(way, far * 0.86)
    eye.y = centre.y - far * 0.5
    below.above = centre.y > floorAt(centre)
    if (below.above) eye.y = Math.max(eye.y, floorAt(eye))
    studio.glide(eye, centre)
  }
  // Its lowest part, up and down. Islands and basins are measured from the rim, so theirs
  // sets how tall they are.
  const byRim = ({ shape }) => shape === 'island' || shape === 'pool',
    saysDeep = (o) => metres(bottomOf(o).deep) + ' deep'
  const deepDot = dot('Bottom', '#91ec85', (start) => {
    const o = current(),
      { deep } = bottomOf(o),
      rim = o.y + o.h,
      dir = along(world(o, deepest(o)), new T.Vector3(0, -1, 0).applyMatrix4(pieceTurn(o))),
      pools = o.liquid ? studio.basins.sharing(o) : null,
      stands = pools && surfaceOf(o).y
    return (o, e) => {
      const by = ((e.clientX - start.x) * dir.x + (e.clientY - start.y) * dir.y) / dir.lengthSq(),
        [least, most] = bottomLimits.deep,
        now = clamp(deep + step(by), least, most)
      if (byRim(o)) {
        o.h = now
        o.y = rim - now
      } else o.deep = Math.round(now * 100) / 100
      // What it holds stays where it stood.
      if (pools) studio.basins.pour(pools, stands)
      return saysDeep(o)
    }
  })
  deepDot.dataset.handle = 'bottom'
  deepDot.addEventListener('click', (e) => {
    if (!deepDot.pulled) shapeBottom(true)
    e.stopPropagation()
  })
  const tipDot = dot('Lean', '#d6a6ff', (start, e) => {
    const o = current(),
      from = [o.tipX ?? 0, o.tipZ ?? 0],
      turn = pieceTurn(o).transpose(),
      p = onBottom(o, deepest(o)),
      flat = Math.abs(camera.getWorldDirection(new T.Vector3()).y) > 0.8,
      first = under(e, p, flat)
    return (o, now) => {
      const to = under(now, p, flat)
      if (!to || !first) return 'Lean'
      const by = to.sub(first).setY(0).applyMatrix4(turn),
        most = Math.max(o.w, o.d) / 2
      o.tipX = clamp(from[0] + step(by.x), -most, most)
      o.tipZ = clamp(from[1] + step(by.z), -most, most)
      return 'Leans ' + metres(Math.hypot(o.tipX, o.tipZ))
    }
  })
  tipDot.dataset.handle = 'bottom-lean'
  const saysFlat = (o) => {
    const { flat } = bottomOf(o)
    return flat < 0.02 ? 'Pointed' : flat > 0.98 ? 'Flat' : Math.round(flat * 100) + '% flat'
  }
  const flatDot = dot('Shape', '#ffb36b', (start) => {
    const o = current(),
      { flat } = bottomOf(o),
      out = new T.Vector3(1, 0, 0).applyMatrix4(pieceTurn(o)),
      dir = along(world(o, flank(o)), out)
    return (o, e) => {
      const by = ((e.clientX - start.x) * dir.x + (e.clientY - start.y) * dir.y) / dir.lengthSq()
      o.flat = Math.round(clamp(flat + by / (o.w * 0.3), 0, 1) * 100) / 100
      return saysFlat(o)
    }
  })
  flatDot.dataset.handle = 'bottom-shape'

  // How high the liquid in a hollow stands. It shows where that is now, which can be lower
  // than was asked for when the hollow is full to the brim.
  const surfaceOf = (o) => {
      const p = new T.Vector3(0, o.h / 2, 0).applyMatrix4(pieceTurn(o)).add(o)
      return p.setY(studio.basins.filling(o)?.level ?? heightOf(o, o.level))
    },
    saysLevel = (o) => {
      const { state, level, brim } = studio.basins.filling(o) ?? {}
      if (state === 'dry') return 'Nothing holds it in'
      return brim
        ? 'Full to the brim'
        : metres((level ?? heightOf(o, o.level)) - heightOf(o, 0)) + ' of ' + o.liquid.toLowerCase()
    }
  const level = dot('Level', '#5fe3ff', (start) => {
    const o = current(),
      p = surfaceOf(o),
      pools = studio.basins.sharing(o),
      dir = along(p, new T.Vector3(0, 1, 0))
    return (o, e) => {
      const by = ((e.clientX - start.x) * dir.x + (e.clientY - start.y) * dir.y) / dir.lengthSq()
      studio.basins.pour(pools, p.y + step(by))
      return saysLevel(o)
    }
  })
  level.dataset.handle = 'level'

  // ---- Its points
  // Which ones belong to its bottom.
  const isLow = (o, y) => {
    if (o.shape === 'island') return y < o.h * 0.7
    return isHeight(o.shape) ? y < 0 : y < (o.shape === 'pool' ? 0.3 : 0.32) * o.h
  }
  const pointDots = [],
    placed = ({ w, h, d }, [u, v, t, du, dv, dt]) => [(u + du) * w, (v + dv) * h, (t + dt) * d]
  let picked = null
  const chosen = () => (picked && picked.id === current()?.id ? picked.i : -1)
  function choose(i) {
    picked = i < 0 ? null : { id: current().id, i }
    fields()
    invalidate()
  }
  // Dots for heights sit on the land as it ended up, gullies and all.
  function onLand(o, spot, low) {
    const p = world(o, spot)
    if (!isHeight(o.shape)) return p
    const y = studio.volume.pieceTop(o, p.x, p.z, low)
    return y === null ? p : p.setY(y)
  }
  // The spots worth offering, away from points that are there already.
  let spotKey = '',
    spotList = []
  function spots(o) {
    const key = JSON.stringify([
      o.id,
      o.shape,
      o.w,
      o.h,
      o.d,
      o.sharp,
      o.seed,
      o.points,
      o.joined,
      o.deep,
      o.flat,
      o.tipX,
      o.tipZ,
    ])
    if (key !== spotKey && !drag) {
      spotKey = key
      const taken = (o.points ?? []).map((p) => placed(o, p)),
        clear = ((o.w + o.d) / 2) * 0.17
      spotList =
        (o.points?.length ?? 0) >= mostPoints
          ? []
          : pieceSpots(o).filter(([x, y, z]) =>
              taken.every(
                ([a, b, c]) =>
                  Math.hypot(x - a, isHeight(o.shape) ? (y - b) * 0.2 : y - b, z - c) > clear,
              ),
            )
    }
    return spotList
  }
  function dotAt(n) {
    if (pointDots[n]) return pointDots[n]
    const one = { i: -1, spot: null, p: new T.Vector3() }
    one.b = dot('Point', '#ffffff', (start, e) => {
      const o = current()
      if (one.i < 0) add(o, one.spot)
      const i = one.i,
        from = [...o.points[i]],
        turn = pieceTurn(o).transpose(),
        p = one.p.clone()
      let flat = null,
        first = null,
        done = new T.Vector3()
      const moved = new T.Vector3()
      return (o, now) => {
        const level = now.shiftKey || camera.getWorldDirection(at).y < -0.8
        if (level !== flat) {
          // Changing plane goes on from where it is.
          done = moved.clone()
          flat = level
          first = under(flat === null ? e : now, p.clone().add(done), flat)
        }
        const to = under(now, p.clone().add(done), flat)
        if (!to || !first) return ''
        moved.copy(done).add(to.sub(first))
        const by = new T.Vector3(step(moved.x), step(moved.y), step(moved.z)).applyMatrix4(turn),
          point = [...from]
        ;[o.w, o.h, o.d].forEach((size, k) => {
          point[k + 3] = clamp(from[k + 3] + by.getComponent(k) / size, -1.5, 1.5)
        })
        o.points = o.points.map((q, k) => (k === i ? point : q))
        return metres(moved.length())
      }
    })
    one.b.addEventListener('click', () => one.i >= 0 && choose(one.i))
    // Twice on a point takes it away. Twice on a faint dot makes it a point.
    one.b.ondblclick = () => {
      if (one.i >= 0) return remove(one.i)
      const o = current()
      if (!o || !one.spot || (o.points?.length ?? 0) >= mostPoints) return
      change()
      add(o, one.spot)
      studio.updateModel(o)
      choose(one.i)
    }
    // A new one takes over the dot that was dragged, so the drag goes on.
    function add(o, spot) {
      o.points = [...(o.points ?? []), pointAt(o, spot)]
      one.i = o.points.length - 1
      picked = { id: o.id, i: one.i }
    }
    pointDots.push(one)
    return one
  }
  function remove(i) {
    const o = current()
    change()
    o.points = o.points.filter((_, k) => k !== i)
    if (!o.points.length) delete o.points
    picked = null
    studio.updateModel(o)
  }
  // Put a point on the land where it was double-clicked.
  function addPoint(hit) {
    const o = current()
    if (o?.kind !== 'Land' || (o.points?.length ?? 0) >= mostPoints) return false
    if (studio.volume.pieceAt(hit)?.id !== o.id) return false
    change()
    o.points = [...(o.points ?? []), pointAt(o, local(o, hit))]
    studio.updateModel(o)
    choose(o.points.length - 1)
    return true
  }

  // A hollow is hidden by the land around it, so show where it is while it is selected.
  const ghost = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshBasicMaterial({
      color: 0xff9a4d,
      transparent: true,
      opacity: 0.16,
      depthTest: false,
      depthWrite: false,
    }),
  )
  ghost.renderOrder = 110
  ghost.raycast = () => {}
  helpers.add(ghost)
  let shown = ''
  const place = (b, p, above = 0) => {
    b.hidden = behind(p)
    if (b.hidden) return
    const { x, y } = project(p)
    b.style.left = x + 'px'
    b.style.top = y - above + 'px'
  }
  studio.drawPieceHandles = () => {
    const o = current(),
      on =
        o?.kind === 'Land' &&
        !studio.brush &&
        !studio.isLocked(o.id) &&
        !['extrude', 'rotate'].includes(studio.mode)
    holder.hidden = !studio.isLand() || !!studio.brush
    if (!holder.hidden) studio.drawLandforms()
    for (const b of holder.querySelectorAll('.pieceHandle')) if (!on) b.hidden = true
    ghost.visible = o?.kind === 'Land' && (isHollow(o.shape) || !!o.hollow)
    if (ghost.visible) {
      const key = JSON.stringify([
        o.shape,
        o.w,
        o.h,
        o.d,
        o.sharp,
        o.points,
        o.deep,
        o.flat,
        o.tipX,
        o.tipZ,
      ])
      if (key !== shown) {
        ghost.geometry.dispose()
        ghost.geometry = pieceModel(o)
        shown = key
      }
      ghost.position.copy(o)
      ghost.rotation.copy(angles(o))
    }
    if (!on) return
    const under = shaping(),
      bottom = hasBottom(o)
    if (under) stayAbove()
    // Choosing something else is the end of it.
    if (below && !(under && bottom)) below = null
    // A basin's own dot for how deep it is does the same.
    if (bottom && (under || o.shape !== 'pool')) {
      place(deepDot, onBottom(o, deepest(o)), -30)
      if (drag?.b !== deepDot) deepDot.dataset.name = under ? saysDeep(o) : 'Bottom'
    } else deepDot.hidden = true
    if (under) {
      place(tipDot, onBottom(o, deepest(o)), -58)
      place(flatDot, onBottom(o, flank(o)))
      if (drag?.b !== tipDot) tipDot.dataset.name = 'Lean'
      if (drag?.b !== flatDot) flatDot.dataset.name = saysFlat(o)
    } else tipDot.hidden = flatDot.hidden = true
    for (const s of sizes) {
      if (under) {
        s.b.hidden = true
        continue
      }
      const deep = s.dim === 'h' && o.shape === 'pool'
      place(s.b, world(o, s.at(o)), deep ? -s.above : s.above)
      if (drag?.b !== s.b) s.b.dataset.name = metres(o[s.dim]) + (deep ? ' deep' : s.says)
    }
    if (leans(o) && !under) place(lean, world(o, tip(o)), 58)
    else lean.hidden = true
    if (drag?.b !== lean) lean.dataset.name = 'Lean'
    if (o.liquid) {
      place(level, surfaceOf(o))
      level.dataset.name = saysLevel(o)
      level.style.setProperty('--face', o.liquid === 'Lava' ? '#ff9a3d' : '#5fe3ff')
    } else level.hidden = true
    const end = !under && isRaised(o) && risenGround(o, ground).toe(CORNER)
    if (end && (end.out > 1 || drag?.b === toe))
      place(toe, new T.Vector3(end.at[0], ground(...end.at), end.at[1]))
    else toe.hidden = true
    if (drag?.b !== toe) toe.dataset.name = 'Slopes'
    const points = o.points ?? [],
      offered = spots(o)
    // The dot being dragged stays the one it was.
    const list = [
      ...points.map((point, i) => ({ i, spot: placed(o, point), low: isLow(o, point[1] * o.h) })),
      ...(drag ? [] : offered.map((spot) => ({ i: -1, spot, low: isLow(o, spot[1]) }))),
    ].filter(({ i, low }) => low === under || (drag && i === chosen()))
    const held = drag && pointDots.find((one) => one.b === drag.b),
      free = pointDots.filter((one) => one !== held)
    let n = 0
    for (const { i, spot, low } of list) {
      const one = held && held.i === i ? held : (free[n++] ?? dotAt(pointDots.length))
      one.i = i
      one.spot = spot
      one.p.copy(onLand(o, spot, isHeight(o.shape) && low))
      place(one.b, one.p)
      one.b.classList.toggle('offer', i < 0)
      one.b.classList.toggle('chosen', i >= 0 && i === chosen())
      one.b.dataset.name = i < 0 ? 'Drag to add a point' : 'Point'
    }
    for (const one of free.slice(n)) if (!(drag && one === held)) one.b.hidden = true
  }
  Object.assign(studio, {
    addPoint,
    hasBottom,
    shapeBottom,
    shapingBottom: shaping,
    pointChosen: chosen,
    dropPoint: () => chosen() >= 0 && choose(-1),
    removePoint: () => chosen() >= 0 && remove(chosen()),
  })
}
