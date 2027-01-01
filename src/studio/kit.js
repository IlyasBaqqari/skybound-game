import * as T from 'three'
import { outfitStarts } from '../cosmetics/outfits.js'
import { stillOrb } from '../effects/orb.js'
import { types as powerTypes } from '../player/abilities.js'
import { worlds } from '../worlds/registry.js'
import { markers, powerOf, rules, tokens } from '../worlds/format/format.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { makeCrate } from '../cosmetics/crate.js'
import { portalLight } from '../worlds/shared/portal-light.js'
import { portalModel } from '../worlds/shared/portal-model.js'
import { milestones } from '../progression/rewards.js'
import { createBolts } from '../progression/bolts.js'
import { createTokens } from '../worlds/format/tokens.js'

export function createKit(game) {
  const { collections: c, session, terrain } = game
  const bolts = []
  createBolts({ world: new T.Group(), bolts }).lightning(0, 0, 0)
  const token = createTokens(c)
  const shapes = {
    Ring: [c.ringGeometry, c.gold],
    Coin: [c.coinAreas[0].geometry, c.gold],
    Slice: [c.sliceAreas[0].geometry, c.sliceAreas[0].material],
  }
  let style = { shape: 'Original', tint: '#ffffff', size: 1 }
  const native = () => tokens[terrain.region.token]
  function shape() {
    return session.mode ? 'Ring' : style.shape === 'Original' ? native() : style.shape
  }
  let placeFor = () => null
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
    return tint ? token(shape().toLowerCase(), tint) : [geometry, material]
  }
  // A copy that can be thrown away with its piece. Cloning drops the shader's own touches.
  function copy(material) {
    const { onBeforeCompile } = material
    return Object.assign(material.clone(), { onBeforeCompile })
  }
  function model(kind, point) {
    if (kind === 'Collectible') {
      const [geo, mat] = look(point?.id ? placeFor(point) : null, ...shapes[shape()])
      const m = new T.Mesh(geo.clone(), copy(mat))
      m.scale.setScalar(session.mode ? 1 : style.size)
      return m
    }
    const power = powerOf[kind]
    if (power) return stillOrb(power, powerTypes[power].color)
    const obj = bolts[0].o.clone()
    obj.traverse((n) => {
      if (n.isMesh) {
        n.geometry = n.geometry.clone()
        n.material = copy(n.material)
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
      const { beam, outer } = portalModel(group)
      outer.visible = false
      beam.removeFromParent()
      beam.geometry.dispose()
      beam.material.dispose()
      const tint = new T.Color(0xffad32)
      portalLight(group).set({ ready: true, inner: 1, outer: 0, tint })
      arrow(0.6, 0.8, 0x44ffed)
    } else if (kind === 'Gear crate') {
      const { crate } = makeCrate()
      crate.scale.setScalar(0.85)
      crate.position.y = 0.55
      crate.castShadow = true
      group.add(crate)
      add(new T.CylinderGeometry(1.1, 1.2, 0.08, 32), 0xffd45c, 0.04, 0.5)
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
    // A level gives its own powers and gear, so a playtest has none to choose.
    $('playerTab').hidden = !level
    $('playPowers').hidden = $('playGear').hidden = level
    $('practice').hidden = $('levelBox').hidden = !session.mode
    const name = level ? 'Level' : 'World'
    $('worldHeading').textContent = name
    for (const b of $('worldTab').getRootNode().querySelectorAll('#worldTab span, .back span'))
      b.textContent = name
    $('areasTab').querySelector('span').textContent = level ? 'Bounds' : 'Places'
    $('routesTab').querySelector('span').textContent = level ? 'Course' : 'Routes'
    $('areasTitle').textContent = level ? 'Out of bounds' : 'Places'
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
    $('spawn').title = level
      ? 'Play from the start of the level'
      : 'Play from the start of the world'
    const empty = Object.values(draft.edits).filter(
      (e) => e.kind === 'Collectible' && e.removed,
    ).length
    $('quota').textContent = level
      ? 'Course rings · Reset each run · No world rewards'
      : (file ? draft.objects.filter((o) => o.kind === 'Collectible').length : worlds[i].total) -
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
        : milestones(i, outfitStarts[i], outfitStarts[i + 1])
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
