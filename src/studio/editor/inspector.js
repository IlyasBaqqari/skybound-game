import * as T from 'three'
import { gameplay, positionAsset, solidKinds } from '../assets.js'
import { platformStyles, paints } from '../../worlds/format/styles.js'
import {
  crateName,
  flagsFor,
  markers,
  pickupFlags,
  pickupName,
  singles,
} from '../../worlds/format/format.js'

const clamp = T.MathUtils.clamp
const round = (n) => Math.round(n * 100) / 100

// What a saved group can hold.

// The panel for whatever is selected: its name, place, size and kind.
export function createInspector(studio) {
  const {
    $,
    change,
    current,
    dim,
    fixedSize,
    gizmo,
    hierarchy,
    isArea,
    isGroup,
    isLevel,
    kit,
    lands,
    lookFields,
    models,
    moveGroup,
    native,
    notify,
    number,
    outline,
    paintSwatches,
    props,
    randomSeed,
    redraw,
    renderer,
    select,
    session,
    showCollision,
    swatches,
    syncLand,
    upright,
  } = studio
  // Areas share the object handles, but live in their own list.
  function commitArea() {
    const { id, name, color, shape, points, x, y, z, w, h, d, yaw } = studio.sourceObject
    const zone = { id, name, color, shape, x, y, z, w, h, d, yaw }
    if (points) zone.points = points
    const zones = studio.areas.zones(),
      i = zones.findIndex((p) => p.id === id)
    if (i < 0) zones.push(zone)
    else zones[i] = zone
  }
  function commitSource() {
    if (!studio.sourceObject || isGroup()) return
    if (isArea()) return commitArea()
    studio.draft.edits[studio.sourceObject.id] = studio.sourceObject
    native.apply(studio.sourceObject)
    kit.general($, studio.draft)
  }
  function fields() {
    const o = current()
    // Land has a bar along the bottom instead of the panel.
    const land = studio.isLand()
    $('work').classList.toggle('selected', !!o && !land)
    $('right').hidden = !o || land
    studio.landBar(land)
    studio.landscape?.showBar()
    outline.visible = !!o && !isArea() && !land
    if (!o) return
    const area = isArea(),
      source = native.entries.get(o.id),
      style = o.kind === 'Platform' ? platformStyles[o.style] : null
    const group = isGroup()
    $('objectName').textContent = group
      ? 'Group'
      : area
        ? isLevel()
          ? 'Out of bounds'
          : 'Area'
        : style
          ? style.group
          : o.item
            ? crateName(o.item)
            : o.native
              ? source?.part
                ? 'Built in code'
                : 'Original piece'
              : gameplay.includes(o.kind) || markers[o.kind]
                ? pickupName(o.kind)
                : 'Placed piece'
    const show = (id, value) => ($(id).hidden = !value)
    show('areaDetails', area)
    show('platformConfig', style)
    show('oldLand', o.kind === 'Terrain')
    show('pitchField', !upright(o) && !fixedSize(o))
    show('rollField', !upright(o) && !fixedSize(o))
    show('ground', !area)
    const fixed = fixedSize(o),
      single = singles.includes(o.kind)
    show(
      'clone',
      area
        ? !studio.areas.isNative(o.id)
        : !o.native && !single && (session.mode || studio.draft.world || o.kind !== 'Collectible'),
    )
    show('dimensions', !fixed)
    show('sizeTitle', !fixed)
    $('sizeTitle').textContent = group && !land ? 'Spread (m)' : 'Size (m)'
    show('groupConfig', group)
    show('memberConfig', !group && o.group)
    // A part goes by its name in the code.
    $('rename').disabled = studio.selected === '*' || !!source?.part
    $('h').parentElement.hidden = group && !land
    if (group) groupFields()
    show('repeatField', o.kind === 'Prop')
    $('repeat').checked = !!o.repeat
    powerFields()
    show('gearField', o.kind === 'Gear crate')
    if (o.item) $('gearItem').value = o.item
    show('hintField', o.kind === 'Puzzle piece')
    $('pieceHint').value = o.hint ?? ''
    show('measure', !area && o.solid)
    show(
      'saveVariant',
      !area &&
        !source?.root &&
        !source?.part &&
        (o.native ||
          ['Platform', 'Prop', 'Replica', 'Terrain', 'Land'].includes(o.kind) ||
          (group && studio.bunch.list.every((item) => solidKinds.includes(item.o.kind)))),
    )
    show('customise', !area && !o.removed && source?.p && !source.stand)
    $('partOf').textContent = studio.draft.world ? studio.routes.describe(o.id) : ''
    show('revert', area ? studio.areas.isNative(o.id) && studio.areas.edited(o.id) : o.native)
    show('markField', source?.parts)
    show(
      'solidField',
      !area &&
        !group &&
        !o.native &&
        !style &&
        !fixed &&
        o.kind !== 'Terrain' &&
        o.kind !== 'Land' &&
        !gameplay.includes(o.kind),
    )
    const [first = o] = group ? studio.bunch.list.map((item) => item.o) : []
    lookFields(first, area || o.native || fixedSize(first) || gameplay.includes(first.kind))
    $('marksOn').checked = !o.hideMarks
    $('delete').disabled = !!o.removed
    if (area) {
      $('areaColor').value = o.color
      for (const b of $('areaColors').children) b.classList.toggle('on', b.title === o.color)
      const place = studio.areas.places.find((p) => p.id === o.id)
      show('areaLook', !isLevel())
      if (isLevel())
        $('areaInfo').textContent =
          'Entering it sends the player back to their last checkpoint. Drag the coloured faces with Extrude to reshape it.'
      else
        $('areaInfo').textContent =
          (place?.total ?? 0) +
          (place?.total === 1 ? ' collectible inside' : ' collectibles inside') +
          '. Drag the coloured faces with Extrude to reshape it.'
    } else outline.setFromObject(models.get(o.id))
    if (style) {
      $('ink').value = o.ink
      $('guides').value = o.guides
      paintSwatches(o, style)
      studio.plan.render()
    }
    $('rename').value = o.name
    for (const key of ['x', 'y', 'z', 'w', 'h', 'd', 'pitch', 'yaw', 'roll'])
      $(key).value = round(o[key] ?? 0)
    $('solid').checked = o.solid
    gizmo.setRotationSnap(T.MathUtils.degToRad(Number($('angle').value)) || null)
  }
  // The powers in hand that have this switch. A group shows it when that's all it holds.
  function powersWith(flag) {
    const all = studio.everyone()
    return all.every((o) => o && flagsFor(o.kind).includes(flag)) ? all : []
  }
  const flagOn = (o, flag) => o[flag] ?? native.entries.get(o.id)?.flags?.[flag] ?? false
  function powerFields() {
    for (const flag of pickupFlags) {
      const powers = powersWith(flag),
        on = powers.filter((o) => flagOn(o, flag)).length
      // Courses built into the game always lend every power, and the full charge.
      $(flag + 'Field').hidden = !powers.length || (flag !== 'essential' && !!session.mode)
      $(flag).checked = !!on && on === powers.length
      $(flag).indeterminate = !!on && on < powers.length
    }
    $('powerFlags').hidden = pickupFlags.every((flag) => $(flag + 'Field').hidden)
  }
  for (const flag of pickupFlags)
    $(flag).onchange = () => {
      const powers = powersWith(flag)
      if (!powers.length) return
      change()
      for (const o of powers) o[flag] = $(flag).checked
      commitSource()
      fields()
    }
  $('gearItem').onchange = () => {
    const o = current(),
      item = $('gearItem').value
    change()
    // Its name says what is inside, unless it has been given another.
    o.name = o.name.replace(crateName(o.item), crateName(item))
    o.item = item
    commitSource()
    fields()
    hierarchy()
  }
  function groupFields() {
    const kinds = new Set(studio.bunch.list.map(({ o }) => o.kind))
    $('groupInfo').textContent =
      studio.bunch.list.length +
      (studio.bunch.list.length === 1 ? ' piece. ' : ' pieces. ') +
      (studio.selected === '*'
        ? ''
        : 'Click any of them to edit just that one. Escape comes back to the group.')
    $('groupSizeField').hidden = [...kinds].every((kind) => fixedSize({ kind }))
    $('groupSize').value = 100
    const loose = studio.selected === '*'
    $('regroup').hidden = !loose
    $('ungroup').hidden = loose
    $('groupSizeOut').textContent = 'As placed'
  }
  let resizing = false
  $('groupSize').oninput = () => {
    if (!isGroup()) return
    if (!resizing) {
      change()
      dim()
    }
    resizing = true
    const by = $('groupSize').value / 100
    $('groupSizeOut').textContent = Math.round(by * 100) + '%'
    for (const { o, w, h, d } of studio.bunch.list) {
      if (fixedSize(o)) continue
      const most = o.kind === 'Terrain' ? 900 : 400
      Object.assign(o, {
        w: clamp(w * by, 0.1, most),
        h: clamp(h * by, 0.1, most),
        d: clamp(d * by, 0.1, most),
      })
      if (o.kind === 'Prop') props.move(o)
      else if (o.kind !== 'Terrain') positionAsset(models.get(o.id), o)
      if (o.kind === 'Land') studio.sketchLandPieces()
    }
  }
  $('groupSize').onchange = () => {
    if (resizing) redraw()
    resizing = false
  }
  $('groupShuffle').onclick = () => {
    if (!isGroup()) return
    change()
    for (const { o } of studio.bunch.list)
      if (o.kind === 'Terrain' || o.kind === 'Land') o.seed = randomSeed()
      else o.yaw = Math.random() * 360
    redraw()
  }
  // Pieces picked one by one become a group that stays.
  $('regroup').onclick = () => {
    if (studio.selected !== '*') return
    change()
    const group = studio.uid('group')
    for (const { o } of studio.bunch.list) o.group = group
    studio.selected = group
    redraw()
  }
  $('ungroup').onclick = () => {
    if (!isGroup()) return
    change()
    for (const { o } of studio.bunch.list) delete o.group
    studio.selected = null
    redraw()
    notify('Ungrouped. Each piece is on its own now')
  }
  $('wholeGroup').onclick = () => select(current()?.group)
  $('leaveGroup').onclick = () => {
    if (!current()?.group) return
    change()
    delete current().group
    redraw()
  }
  $('repeat').onchange = () => {
    const o = current()
    if (o?.kind !== 'Prop') return
    change()
    o.repeat = $('repeat').checked
    redraw()
  }
  swatches('areaColors', [...paints, '#a3ed22', '#ffffff'], -1, (color) => {
    $('areaColor').value = color
    $('areaColor').onchange()
  })
  $('areaColor').onchange = () => {
    if (!isArea()) return
    change()
    studio.sourceObject.color = $('areaColor').value
    commitSource()
    redraw()
  }
  $('deselect').onclick = () => select(null)
  $('angle').onchange = fields
  function updateModel(o) {
    if (isArea() || isGroup() || (o.kind === 'Collectible' && !session.mode)) {
      commitSource()
      redraw()
      return
    }
    commitSource()
    // Neighbours and water settle around a land shape once it has moved.
    if (o.kind === 'Land') {
      positionAsset(models.get(o.id), o)
      syncLand()
    } else if (o.kind === 'Terrain') {
      syncLand()
      for (const land of lands()) positionAsset(models.get(land.id), land)
    } else positionAsset(models.get(o.id), o)
    fields()
    showCollision()
    renderer.shadowMap.needsUpdate = true
  }
  function editPlatform(id, apply) {
    $(id).onchange = () => {
      const o = current()
      if (o?.kind !== 'Platform') return
      change()
      apply(o, $(id).value)
      redraw()
    }
  }
  editPlatform('guides', (o, value) => (o.guides = value))
  editPlatform('ink', (o, value) => (o.ink = value))
  $('saveVariant').onclick = () => {
    if (!isGroup()) return studio.variants.save(current())
    const { x, y, z } = current(),
      list = studio.bunch.list.map(({ o }) => o)
    studio.variants.save({
      kind: 'Group',
      name: studio.groups.titleOf(list),
      x: 0,
      y: 0,
      z: 0,
      w: 1,
      h: 1,
      d: 1,
      pieces: list.map(({ id, group, ...o }) => ({ ...o, x: o.x - x, y: o.y - y, z: o.z - z })),
    })
  }
  $('marksOn').onchange = () => {
    change()
    studio.sourceObject.hideMarks = !$('marksOn').checked
    commitSource()
  }
  $('pieceHint').onchange = () => {
    change()
    current().hint = $('pieceHint').value.trim()
  }
  for (const k of ['x', 'y', 'z', 'w', 'h', 'd', 'pitch', 'yaw', 'roll', 'solid', 'rename'])
    $(k).onchange = () => {
      const o = current()
      if (!o) return
      change()
      if (k === 'rename' && isGroup()) {
        const name = $(k).value.trim()
        if (name) studio.draft.groups = { ...studio.draft.groups, [studio.selected]: name }
        return redraw()
      }
      if (k === 'rename') o.name = $(k).value.trim() || o.kind
      else if (k === 'solid') o.solid = $(k).checked
      else if (fixedSize(o) && 'whd'.includes(k)) return
      else
        o[k] = 'whd'.includes(k)
          ? number(k, 0.1, isArea() || isGroup() ? 1200 : o.kind === 'Terrain' ? 900 : 400)
          : number(k, -1500, 1500)
      if (isGroup()) moveGroup()
      updateModel(o)
      hierarchy()
    }
  Object.assign(studio, { commitSource, fields, updateModel })
}
