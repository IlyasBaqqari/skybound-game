import * as T from 'three'
import { Abilities } from '../player/abilities.js'
import { worlds } from '../worlds/registry.js'
import { markers, rules, tokens } from '../worlds/format/format.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { milestones } from '../progression/rewards.js'
import { createBolts } from '../progression/bolts.js'
import { sliceGeometry } from '../worlds/solara-isles/isles.js'

export function createKit(game) {
  const { collections: c, session, terrain } = game
  const templates = new Abilities(new T.Group())
  templates.place('jump', 0, 0, 0)
  templates.place('dash', 0, 0, 0)
  templates.placeRun(0, 0, 0)
  const bolts = []
  createBolts({ world: new T.Group(), bolts }).lightning(0, 0, 0)
  const powers = {
    'Flow bolt': bolts[0].o,
    Run: templates.items[2].root,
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
  const native = () => tokens[terrain.region.token]
  function shape() {
    return session.mode ? 'Ring' : style.shape === 'Original' ? native() : style.shape
  }
  let placeFor = () => null
  const slices = new Map()
  const makeSlice = sliceGeometry()
  // Slices carry their colour in the mesh, so make one per colour.
  function slice(color) {
    if (!slices.has(color)) slices.set(color, makeSlice(color))
    return slices.get(color)
  }
  // An area's own colour wins, then the world tint, then the original.
  function look(area, geometry, material) {
    if (session.mode) return [geometry, material]
    const tint = area?.tinted
      ? area.color
      : style.tint !== '#ffffff'
        ? style.tint
        : area && !area.material
          ? area.color
          : null
    if (!tint) return [geometry, material]
    const isSlice = geometry.userData.slice || material.vertexColors
    const key = material.uuid + tint
    if (!built.has(key)) {
      const next = material.clone()
      if (shape() !== 'Slice') next.color.set(tint)
      next.emissive.set(tint)
      next.emissiveIntensity = Math.max(material.emissiveIntensity, 0.12)
      built.set(key, next)
    }
    return [isSlice && shape() === 'Slice' ? slice(tint) : geometry, built.get(key)]
  }
  function model(kind, point) {
    if (kind === 'Collectible') {
      const [geo, mat] = look(point?.id ? placeFor(point) : null, ...shapes[shape()])
      const m = new T.Mesh(geo.clone(), mat.clone())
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
  // Simple stand-ins for the parts of a world the game draws for itself. They
  // have a fixed size, so cancel the scale the handles use.
  function marker(kind) {
    const group = new T.Group(),
      { w, h, d } = markers[kind]
    const add = (geometry, color, y, glow = 0) => {
      const m = new T.Mesh(
        geometry.translate(0, y, 0),
        new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow }),
      )
      m.castShadow = m.receiveShadow = true
      group.add(m)
      return m
    }
    const arrow = (y, size, color) =>
      add(
        new T.ConeGeometry(size, size * 1.8, 3).rotateX(-Math.PI / 2),
        color,
        0,
        0.4,
      ).position.set(0, y, -size * 1.6)
    if (kind === 'Start') {
      add(new T.CylinderGeometry(1.4, 1.5, 0.14, 32), 0xff732b, 0.07, 0.25)
      add(new T.CapsuleGeometry(0.34, 1.1, 4, 12), 0xffb27c, 1.05, 0.2)
      arrow(0.3, 0.5, 0xffffff)
    } else if (kind === 'Portal') {
      add(new T.CylinderGeometry(5.45, 5.75, 0.48, 48), 0x283552, 0.01)
      add(new T.CylinderGeometry(3.91, 3.91, 0.11, 48), 0x8496af, 0.235)
      add(new T.TorusGeometry(4.55, 0.32, 8, 64).rotateX(Math.PI / 2), 0x44ffed, 0.25, 0.7)
      arrow(0.5, 1, 0x44ffed)
    } else if (kind === 'Route step') {
      // The gate is drawn with the course. This shows the space that counts,
      // which can be any size, so an invisible step is still easy to find.
      const m = add(new T.BoxGeometry(1, 1, 1), 0x28ffd2, 0.5, 0.4)
      Object.assign(m.material, { transparent: true, opacity: 0.22, depthWrite: false })
      m.castShadow = false
      return group
    } else {
      add(
        mergeGeometries([
          new T.BoxGeometry(1, 1, 0.22),
          new T.CylinderGeometry(0.24, 0.24, 0.22, 16).rotateX(Math.PI / 2).translate(0, 0.62, 0),
          new T.CylinderGeometry(0.24, 0.24, 0.22, 16).rotateX(Math.PI / 2).translate(-0.62, 0, 0),
        ]),
        0x5fe3c0,
        1.4,
        0.6,
      )
      add(new T.CylinderGeometry(0.05, 0.05, 0.8, 6), 0xffffff, 0.4, 0.3)
    }
    group.scale.set(1 / w, 1 / h, 1 / d)
    return group
  }
  function sync(next, entries, areaFor) {
    placeFor = areaFor
    if (next.tint !== style.tint || built.size > 100) {
      for (const m of built.values()) m.dispose()
      built.clear()
    }
    style = { ...next }
    for (const r of entries.values())
      if (r.ring) {
        const { area } = r.root
        // Moving into another original area adopts that area's own finish.
        const own = [area?.geometry ?? r.geometry, area?.material ?? r.material]
        const base = style.shape === 'Original' || session.mode ? own : shapes[shape()]
        ;[r.root.geometry, r.root.material] = look(area, ...base)
        r.styleSize = session.mode ? 1 : style.size
        r.root.scale.copy(r.studioScale ?? new T.Vector3(1, 1, 1)).multiplyScalar(r.styleSize)
      }
  }
  function general($, draft) {
    const i = terrain.region.worldIndex,
      file = draft.world,
      // Levels are timed courses. New ones are files, like worlds.
      level = !!session.mode || file?.type === 'level'
    $('rules').hidden = !!session.mode
    $('practice').hidden = !session.mode
    $('worldTab').querySelector('span').textContent = level ? 'Level' : 'World'
    $('worldHeading').textContent = level ? 'Level settings' : 'World settings'
    $('areasTab').querySelector('span').textContent = level ? 'Bounds' : 'Areas'
    $('areasTitle').textContent = level ? 'Out of bounds' : file ? 'Places' : 'Areas'
    $('areasNote').textContent = level
      ? 'Players who enter one of these go back to their last checkpoint. Move, turn, scale or extrude them like anything else.'
      : 'Named places on the map. Each one colours the collectibles inside it.'
    $('areasHere').textContent = level ? 'In this level' : 'In this world'
    $('boundsMore').hidden = !level
    $('kind').textContent = level
      ? 'Timed level'
      : (file ? file.rules === 'checkpoint' : i === 2)
        ? 'Checkpoint world'
        : 'Standard world'
    $('routesTitle').textContent = level ? 'Course' : 'Routes'
    $('routesNote').textContent = level
      ? 'The order players run the level in. The clock starts with them, checkpoints save their place and the last step is the finish.'
      : 'Short named courses with a start, steps and an end. They appear on the map and keep best times.'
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
        (file ? rules[file.rules] : worlds[i].total) +
        ' collectibles · ' +
        terrain.region.limit * 2 +
        ' m across'
    if (!session.mode) {
      $('tiers').replaceChildren()
      const tiers = file
        ? [{ cost: file.goal, name: 'Opens the next world' }]
        : milestones(i, [0, 5, 10][i], [5, 10, 19][i])
      for (const step of tiers) {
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
  return { model, marker, sync, general, land: null }
}
