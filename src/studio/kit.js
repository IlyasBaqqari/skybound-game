import * as T from 'three'
import { Abilities } from '../player/abilities.js'
import { worlds } from '../worlds/shared/portal.js'
import { milestones } from '../progression/rewards.js'
import { createBolts } from '../progression/bolts.js'

export function createKit(game) {
  const { collections: c, session, terrain, tide } = game
  const templates = new Abilities(new T.Group())
  templates.place('jump', 0, 0, 0)
  templates.place('dash', 0, 0, 0)
  const bolts = []
  createBolts({ world: new T.Group(), bolts }).lightning(0, 0, 0)
  const powers = {
    'Flow bolt': bolts[0].o,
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
  let pois = []
  function material(m, point) {
    const poi =
      !session.mode &&
      point &&
      pois.findLast((p) => (p.x - point.x) ** 2 + (p.z - point.z) ** 2 <= p.radius ** 2)
    if (poi && point.y > -9000) poi.count++
    const tint = poi?.color ?? style.tint
    if (session.mode || (!poi && tint === '#ffffff')) return m
    const key = m.uuid + tint
    if (!built.has(key)) {
      const next = m.clone()
      next.color.set(tint)
      next.emissive.set(tint)
      next.emissiveIntensity = 0.35
      built.set(key, next)
    }
    return built.get(key)
  }
  function model(kind, point) {
    if (kind === 'Collectible') {
      const [geo, mat] = shapes[shape()]
      const m = new T.Mesh(geo.clone(), material(mat, point?.id ? point : null).clone())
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
  function sync(next, entries, areas = []) {
    pois = areas
    for (const p of pois) p.count = 0
    if (next.tint !== style.tint || built.size > 100) {
      for (const m of built.values()) m.dispose()
      built.clear()
    }
    style = { ...next }
    for (const r of entries.values())
      if (r.ring) {
        const [geo, mat] =
          style.shape === 'Original' || session.mode ? [r.geometry, r.material] : shapes[shape()]
        r.root.geometry = geo
        r.root.material = material(mat, r.root.position)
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
      : (session.studioBlank
          ? draft.objects.filter((o) => o.kind === 'Collectible').length
          : worlds[i].total) -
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
