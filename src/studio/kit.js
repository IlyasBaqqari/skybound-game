import * as T from 'three'
import { Abilities } from '../player/abilities.js'
import { worlds } from '../worlds/shared/portal.js'
import { milestones } from '../progression/rewards.js'

export function createKit(game) {
  const { collections: c, session, terrain, tide } = game
  const templates = new Abilities(new T.Group())
  templates.place('jump', 0, 0, 0)
  templates.place('dash', 0, 0, 0)
  const powers = {
    Run: tide.runToken(),
    Jump: templates.items[0].root,
    Dash: templates.items[1].root,
  }
  const shapes = {
    Ring: [c.ringGeometry, c.gold],
    Coin: [c.coinGeometry, c.coinAreas[0].material],
    Slice: [c.sliceAreas[0].geometry, c.sliceAreas[0].material],
  }
  const built = new Map()
  let style = { shape: 'Original', tint: '#ffffff', size: 1 }
  const native = () => ['Ring', 'Coin', 'Slice'][terrain.region.worldIndex]
  function shape() {
    return session.mode ? 'Ring' : style.shape === 'Original' ? native() : style.shape
  }
  function material(m) {
    if (session.mode || style.tint === '#ffffff') return m
    if (!built.has(m)) {
      const next = m.clone()
      next.color.set(style.tint)
      next.emissive.set(style.tint)
      next.emissiveIntensity = 0.35
      built.set(m, next)
    }
    return built.get(m)
  }
  function model(kind) {
    if (kind === 'Collectible') {
      const [geo, mat] = shapes[shape()]
      const m = new T.Mesh(geo.clone(), material(mat).clone())
      m.scale.setScalar(session.mode ? 1 : style.size)
      return m
    }
    const obj = powers[kind].clone()
    obj.traverse((n) => {
      if (n.isMesh) {
        n.geometry = n.geometry.clone()
        n.material = n.material.clone()
      }
    })
    return obj
  }
  function sync(next, entries) {
    if (next.tint !== style.tint) {
      for (const m of built.values()) m.dispose()
      built.clear()
    }
    style = { ...next }
    for (const r of entries.values())
      if (r.ring) {
        const [geo, mat] =
          style.shape === 'Original' || session.mode ? [r.geometry, r.material] : shapes[shape()]
        r.root.geometry = geo
        r.root.material = material(mat)
        r.styleSize = session.mode ? 1 : style.size
        r.root.scale.copy(r.studioScale ?? new T.Vector3(1, 1, 1)).multiplyScalar(r.styleSize)
      }
  }
  function general($, draft) {
    const i = terrain.region.worldIndex,
      level = !!session.mode
    $('rules').hidden = level
    $('practice').hidden = !level
    $('worldTab').querySelector('span').textContent = level ? 'Level' : 'World'
    $('kind').textContent = level ? 'Timed level' : i === 2 ? 'Checkpoint world' : 'Standard world'
    $('spawn').textContent = level ? 'Play from level start' : 'Play from world start'
    const empty = Object.values(draft.edits).filter(
      (e) => e.kind === 'Collectible' && e.removed,
    ).length
    $('quota').textContent = level
      ? 'Course rings · Reset each run · No world rewards'
      : worlds[i].total -
        empty +
        ' / ' +
        worlds[i].total +
        ' collectibles · ' +
        terrain.region.limit * 2 +
        ' m across'
    if (!level) {
      $('tiers').replaceChildren()
      for (const step of milestones(i, [0, 5, 10][i], [5, 10, 19][i])) {
        const row = document.createElement('div')
        row.textContent = step.cost + ' · ' + step.name
        $('tiers').append(row)
      }
      $('shape').value = draft.style.shape
      $('tint').value = draft.style.tint
      $('size').value = draft.style.size
      $('nativeLabel').textContent = 'Original: ' + native()
    }
  }
  return { model, sync, general }
}
