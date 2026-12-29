import * as T from 'three'
import { variant as piece } from '../../worlds/format/assets.js'
import { platformStyles } from '../../worlds/format/styles.js'
import { objectLimit } from '../../worlds/format/format.js'

const clamp = T.MathUtils.clamp

// What the buttons do to the selection: ground, copy, delete, restore and replace.
export function createActions(studio) {
  const {
    $,
    change,
    commitSource,
    copyOf,
    current,
    isArea,
    isGroup,
    names,
    native,
    notify,
    redraw,
    region,
    room,
    session,
    surface,
    uid,
    updateModel,
  } = studio
  // Swap an original for the matching style.
  function matchingStyle(kind) {
    const local = [
      {},
      { bridge: 'timber', rock: 'pillar', masonry: 'terrace', house: 'roof' },
      { bridge: 'pier', rock: 'coral', masonry: 'temple', house: 'beach' },
    ][region.worldIndex]
    const id = local[kind] ?? kind
    return platformStyles[id] ? id : 'deck'
  }
  $('customise').onclick = () => {
    const old = current(),
      p = native.entries.get(studio.selected)?.p
    if (!p || studio.draft.objects.length >= objectLimit) return
    change()
    const base = piece('Platform', matchingStyle(p.kind)),
      bottom = Math.min(p.y - 0.5, Math.max(old.y, surface.height(p.x, p.z) || old.y))
    studio.sourceObject.removed = true
    commitSource()
    const o = {
      ...base,
      id: uid(base.style),
      name: old.name,
      x: p.x,
      y: bottom,
      z: p.z,
      w: clamp(p.w, 0.1, 400),
      h: clamp(p.y - bottom, 0.5, 400),
      d: clamp(p.d, 0.1, 400),
      yaw: 0,
    }
    studio.draft.objects.push(o)
    studio.selected = o.id
    redraw()
  }
  // Land stands on the ground itself, and everything else on whatever is there.
  const under = ({ kind, x, z }) =>
    kind === 'Terrain' || kind === 'Land' ? surface.baseHeight(x, z) : surface.height(x, z)
  $('ground').onclick = () => {
    if (isGroup()) {
      change()
      for (const { o } of studio.bunch.list) {
        const y = under(o)
        if (Number.isFinite(y)) o.y = y
      }
      return redraw()
    }
    const o = current(),
      y = under(o)
    if (Number.isFinite(y)) {
      change()
      o.y = y
      updateModel(o)
    }
  }
  $('delete').onclick = () => {
    if (!current()) return
    if (studio.everyone().some((o) => studio.isLocked(o.id)))
      return notify('Unlock it in Scene first')
    change()
    if (isArea()) studio.areas.remove(studio.selected)
    else if (isGroup()) {
      const gone = new Set(studio.bunch.list.map(({ o }) => o.id))
      for (const route of studio.draft.routes ?? [])
        route.steps = route.steps.filter((step) => !gone.has(step.id))
      studio.draft.objects = studio.draft.objects.filter((o) => !gone.has(o.id))
    } else if (studio.sourceObject) {
      studio.sourceObject.removed = true
      commitSource()
    } else {
      // A route can't step on something that's gone.
      for (const route of studio.draft.routes ?? [])
        route.steps = route.steps.filter((step) => step.id !== studio.selected)
      studio.draft.objects = studio.draft.objects.filter((o) => o.id !== studio.selected)
    }
    studio.selected = null
    redraw()
  }
  $('revert').onclick = () => {
    if (!studio.sourceObject) return
    change()
    if (isArea()) studio.areas.revert(studio.selected)
    else delete studio.draft.edits[studio.selected]
    redraw()
  }
  $('clone').onclick = () => {
    if (isArea()) return studio.areas.copy(studio.selected)
    if (isGroup()) return cloneGroup()
    if (
      studio.sourceObject ||
      !current() ||
      studio.draft.objects.length >= objectLimit ||
      (!session.mode && current().kind === 'Collectible' && !room('Collectible'))
    )
      return notify('This world has no room for another')
    change()
    const o = { ...current(), id: uid(current().style ?? current().shape ?? current().kind) }
    if (o.arrows) o.arrows = o.arrows.map((a) => ({ ...a }))
    o.x += o.w + 1
    studio.draft.objects.push(o)
    studio.selected = o.id
    redraw()
  }
  function cloneGroup() {
    const list = studio.bunch.list.map((item) => item.o),
      rings = list.filter((o) => o.kind === 'Collectible').length
    if (
      studio.draft.objects.length + list.length > objectLimit ||
      (rings && !session.mode && rings > room('Collectible'))
    )
      return notify('This ' + (session.mode ? 'level' : 'world') + ' has no room for another group')
    change()
    const used = names(),
      // Those in groups stay in groups like them, and the rest stay on their own.
      groups = new Map(),
      groupOf = (id) => {
        if (id && !groups.has(id)) groups.set(id, uid('group', used))
        return groups.get(id)
      },
      copies = [],
      step = studio.bunch.from.w + 2
    for (const old of list) {
      const o = { ...copyOf(old), group: groupOf(old.group), x: old.x + step }
      if (!o.group) delete o.group
      o.id = uid(o.style ?? o.shape ?? o.kind, used)
      const from = surface.height(old.x, old.z),
        to = surface.height(o.x, o.z)
      if (o.kind !== 'Land' && Math.abs(old.y - from) < 0.4 && Number.isFinite(to)) o.y += to - from
      studio.draft.objects.push(o)
      copies.push(o.id)
    }
    if (studio.selected === '*') studio.picks = new Set(copies)
    else studio.selected = [...groups.values()][0]
    redraw()
  }
}
