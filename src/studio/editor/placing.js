import * as T from 'three'
import { play } from '../../effects/sound.js'
import { catalog, gameplay, solidKinds } from '../assets.js'
import { crateName, objectLimit, pickupName, singles } from '../../worlds/format/format.js'
import { isHollow } from '../../worlds/format/land-pieces.js'
import { items } from '../../player/equipment.js'
import { scatterSpots } from '../groups.js'
import { trainingRoute } from '../routes.js'

const clamp = T.MathUtils.clamp
const vec = (v) => ({ x: v.x, y: v.y, z: v.z })
// How far above where you click land goes. Islands hang in the air, rocks are sunk in a little,
// and hollows are centred on the spot, so that they open where you clicked. A basin has its
// rim there.
const restOf = ({ shape, h }) =>
  shape === 'island'
    ? 22
    : shape === 'pool'
      ? -h
      : isHollow(shape)
        ? -0.45 * h
        : shape === 'ball'
          ? -0.12 * h
          : 0

// Places new pieces, one at a time or scattered as a group.
export function createPlacing(studio) {
  const {
    $,
    camera,
    change,
    fixedSize,
    mask,
    names,
    notify,
    number,
    orbit,
    randomSeed,
    redraw,
    region,
    room,
    select,
    session,
    snap,
    surface,
    terrain,
    uid,
  } = studio
  function chooseVariant(o, kind) {
    select(null)
    studio.variant = o
    studio.asset = kind
    $('hint').textContent = 'Place ' + o.name + ' · Shift-click to repeat'
  }
  function chooseGameplay(kind) {
    const prior = studio.sourceObject
    select(null)
    studio.asset = kind
    $('hint').textContent =
      'Place ' +
      (kind === pickupName(kind) ? kind.toLowerCase() : pickupName(kind)) +
      ' · Shift-click to repeat · Esc to cancel'
    if (kind === 'Collectible' && !studio.draft.world && !session.mode) {
      studio.relocate =
        prior?.kind === 'Collectible'
          ? prior
          : Object.values(studio.draft.edits).find((o) => o.removed && o.kind === 'Collectible')
      $('hint').textContent = studio.relocate
        ? 'Click to place this collectible'
        : 'This world is full. Click a collectible to move it.'
    }
  }
  $('course').onclick = () => {
    studio.cast(innerWidth / 2, innerHeight / 2)
    const p = studio.hit()
    if (!p) return notify('Aim at terrain or a structure first')
    const dir = camera.getWorldDirection(new T.Vector3())
    const yaw = Math.round(Math.atan2(dir.x, dir.z) / (Math.PI / 2)) * (Math.PI / 2)
    p.y += 9
    const pieces = trainingRoute(p, yaw, number('gap', 0, 18), number('rise', -4, 4))
    if (
      pieces.some((o) => Math.max(Math.abs(o.x), Math.abs(o.z)) > region.limit - 3) ||
      studio.draft.objects.length + pieces.length > objectLimit
    )
      return notify('Not enough space for the route')
    change()
    studio.draft.objects.push(...pieces)
    studio.selected = pieces[0].id
    redraw()
    orbit.target.copy(p)
    camera.position.copy(p).add(new T.Vector3(-Math.sin(yaw) * 14, 9, -Math.cos(yaw) * 14))
    orbit.update()
    notify('Practice route ready · Play here starts on deck 1')
  }
  // Scatter places many at once. Props are cheap to draw, the rest less so.
  const scattered = [...solidKinds, 'Replica', ...gameplay]
  const scatterMost = (kind) =>
    kind === 'Prop'
      ? 2000
      : kind === 'Terrain' || kind === 'Land'
        ? 40
        : kind === 'Replica'
          ? 100
          : 300
  let many = false
  const spreading = () =>
    many &&
    scattered.includes(studio.asset) &&
    !(studio.asset === 'Collectible' && !studio.draft.world && !session.mode)
  const spread = () => ({
    count: Math.round(number('scatter', 2, 2000)),
    radius: number('radius', 1, 450),
    apart: number('apart', 0, 60),
    vary: number('vary', 0, 80) / 100,
    turn: $('scatterTurn').checked,
    dry: $('scatterDry').checked,
  })
  function snapped({ x, z }) {
    const step = snap()
    return step ? { x: Math.round(x / step) * step, z: Math.round(z / step) * step } : { x, z }
  }
  function setMany(value) {
    many = value
    $('placeOne').classList.toggle('on', !many)
    $('placeMany').classList.toggle('on', many)
    $('scatterMore').hidden = !many
    mask.hide()
    scatterText()
  }
  function scatterText() {
    const { count, radius, apart, vary } = spread()
    $('scatterRange').value = Math.round((100 * Math.log(count / 2)) / Math.log(1000))
    $('radiusOut').textContent = radius + ' m'
    $('apartOut').textContent = apart ? apart + ' m' : 'Any'
    $('varyOut').textContent = vary ? '± ' + Math.round(vary * 100) + '%' : 'None'
    $('scatterNote').textContent =
      'Pick an asset, then click the ground. It lands as one group. Up to 2,000 props, 300 platforms or pickups, or 40 land pieces at once.'
  }
  $('placeOne').onclick = () => setMany(false)
  $('placeMany').onclick = () => setMany(true)
  // Fine steps for a few copies, big ones for a forest.
  $('scatterRange').oninput = () => {
    $('scatter').value = Math.round(2 * 1000 ** ($('scatterRange').value / 100))
    scatterText()
  }
  for (const id of ['scatter', 'radius', 'apart', 'vary']) $(id).oninput = scatterText
  $('scatter').onchange = () => ($('scatter').value = spread().count)
  setMany(false)
  function placed() {
    play('equip')
    redraw()
  }
  // A saved group, put down as it was saved.
  function placeGroup(point, repeat) {
    const saved = studio.variant
    if (studio.draft.objects.length + saved.pieces.length > objectLimit)
      return notify('No room for more of these here')
    change()
    const used = names(),
      group = uid('group', used)
    for (const one of saved.pieces) {
      const o = { ...structuredClone(one), group }
      o.x += point.x
      o.y += point.y
      o.z += point.z
      o.id = uid(o.style ?? o.shape ?? o.kind, used)
      studio.draft.objects.push(o)
    }
    // A ready-made one has a name of its own.
    if (saved.called) studio.draft.groups = { ...studio.draft.groups, [group]: saved.called }
    studio.selected = group
    placed()
    if (repeat) chooseVariant(saved, 'Group')
  }
  // What a new crate gives until you choose: something the world doesn't have yet.
  function nextGear() {
    const all = Object.keys(items),
      given = studio.everything().map((o) => o.item)
    return all.find((item) => !given.includes(item)) ?? all[0]
  }
  function place(point, repeat) {
    if (studio.asset === 'Group') return placeGroup(point, repeat)
    if (studio.asset === 'Out of bounds') return studio.areas.drop(point)
    if (studio.asset === 'Collectible' && !studio.draft.world && !session.mode) {
      if (!studio.relocate) return
      change()
      studio.selected = studio.relocate.id
      studio.draft.edits[studio.selected] = {
        ...studio.relocate,
        ...vec(point),
        y: point.y + 0.58,
        removed: false,
      }
      placed()
      return
    }
    // A world has one of each of these, so placing it again moves it.
    const single =
      singles.includes(studio.asset) && studio.draft.objects.find((o) => o.kind === studio.asset)
    if (single) {
      change()
      Object.assign(single, vec(point))
      studio.selected = single.id
      placed()
      return
    }
    const kind = studio.asset,
      def = studio.variant ?? catalog[kind],
      wanted = spreading() ? spread() : { count: 1, vary: 0 },
      free = Math.min(room(kind), objectLimit - studio.draft.objects.length),
      count = Math.min(free, scatterMost(kind), wanted.count)
    if (count < 1) return notify('No room for more of these here')
    const wet = (x, z) => terrain.water.waterAt(x, z) > surface.height(x, z) + 0.1
    const spots =
      count > 1
        ? scatterSpots(
            {
              ...wanted,
              count,
              snap: snap(),
              allowed: (x, z) =>
                Math.max(Math.abs(x), Math.abs(z)) <= region.limit && !(wanted.dry && wet(x, z)),
            },
            point,
          )
        : [snapped(point)]
    if (!spots.length) return notify('Nothing fits there. Try more spread, or allow water')
    change()
    const used = names(),
      group = spots.length > 1 ? uid('group', used) : undefined,
      title = def.name ?? pickupName(kind)
    let same = studio.draft.world
      ? 0
      : studio.draft.objects.filter((o) => o.name.startsWith(title)).length
    spots.forEach(({ x, z }, i) => {
      const on = surface.height(x, z),
        size = fixedSize({ kind }) ? 1 : 1 + wanted.vary * (Math.random() * 2 - 1),
        most = kind === 'Terrain' ? 900 : 400
      const o = {
        ...def,
        ...(def.arrows && { arrows: def.arrows.map((a) => ({ ...a })) }),
        x,
        // The first lands exactly where you clicked, such as on a deck.
        y: i || !Number.isFinite(point.y) ? on : point.y,
        z,
        w: clamp(def.w * size, 0.1, most),
        h: clamp(def.h * size, 0.1, most),
        d: clamp(def.d * size, 0.1, most),
        kind,
        group,
        name: studio.draft.world ? title : title + ' ' + ++same,
        id: uid(def.style ?? def.shape ?? kind, used),
        yaw: 0,
      }
      // Collision boxes stay level with the map, so solid pieces take quarter turns.
      if (group && wanted.turn)
        o.yaw = def.solid ? Math.floor(Math.random() * 4) * 90 : Math.round(Math.random() * 72) * 5
      if (group === undefined) delete o.group
      if (kind === 'Gear crate') {
        o.item = nextGear()
        o.name = crateName(o.item)
      }
      if (kind === 'Terrain' || kind === 'Land') {
        if (group) o.seed = randomSeed()
        else o.seed ??= randomSeed()
      }
      if (kind === 'Land') o.y += restOf(o)
      studio.draft.objects.push(o)
      studio.selected = group ?? o.id
    })
    if (group)
      notify(
        spots.length < wanted.count
          ? 'Placed ' +
              spots.length +
              ' of ' +
              wanted.count +
              (spots.length < count
                ? '. More spread or less space between them fits the rest'
                : '. That is the most at once here')
          : 'Placed ' + spots.length + ' as one group',
      )
    placed()
    if (repeat) {
      if (def !== catalog[kind]) chooseVariant(def, kind)
      else chooseGameplay(kind)
    }
  }
  Object.assign(studio, { chooseVariant, chooseGameplay, spreading, spread, scatterText, place })
}
