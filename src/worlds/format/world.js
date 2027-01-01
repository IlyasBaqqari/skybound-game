import * as T from 'three'
import { contains } from '../shared/areas.js'
import { spanOf } from '../shared/grid.js'
import { worlds } from '../registry.js'
import { codeOf } from './code.js'
import { colliders } from './colliders.js'
import { levelPlayer, pickups, powerOf, read, sizes, tokenOf } from './format.js'
import { groundPads, layoutSteps } from './gates.js'
import { drawPaths } from './paths.js'
import { createParts } from './parts.js'
import { createPools } from './pools.js'
import { recordKey, worldProgress } from './progress.js'
import { createScenery } from './scenery.js'
import { coverGround, coverOf, landOf } from './landscape.js'
import { sculpt } from './sculpt.js'
import { groundOf } from './surfaces.js'
import { createTokens } from './tokens.js'
import { volumes } from './volume.js'

// Builds a world straight from its file. Studio edits the same draft with the
// same parts, so a world looks and plays alike in both.
export function createFileWorlds(game) {
  const { display, terrain, landscapeSource, geometry, stands, blocks, world, rings, platforms } =
    game
  const { collections, abilities, lightning, tide, practiceRuns, paving, navigation, decks } = game
  const { region, surface, fieldFloor } = terrain
  let draft = null,
    land,
    cover
  const volume = volumes(game, () => draft),
    pools = createPools(game, volume, () => draft),
    scenery = createScenery(display.scene, stands),
    token = createTokens(collections)

  // Read the settings before the ground and sky are made.
  function select(index) {
    const { file } = worlds[index] ?? {}
    if (draft) {
      pools.clear()
      volume.clear()
      scenery.clear()
    }
    draft = file ? read(file) : null
    region.file = draft?.world ?? null
    region.pads = draft ? groundPads(draft) : []
    region.climate = worlds[index].climate
    region.token = worlds[index].token
    region.mist = 1
    region.sky = region.light = region.ambience = region.pickup = region.music = null
    region.tour = null
    region.level = null
    region.crates = []
    region.wide = region.climate === 'isles' && !draft
    if (!draft) return
    stands.clear()
    region.wide = draft.world.size === 'large'
    region.limit = sizes[draft.world.size]
    land = landOf(draft, region.limit)
    cover = coverOf(draft)
    if (region.editing) return
    if (draft.world.type === 'level')
      region.level = {
        falls: draft.world.falls,
        bounds: draft.oob,
        player: draft.world.player ?? levelPlayer,
      }
    region.light = draft.light
    region.mist = draft.light.mist
    region.sky = draft.sky
    region.ambience = draft.ambience
    region.pickup = draft.pickup
    region.music = { track: draft.track, volume: draft.volume, loop: draft.loop }
  }

  const top = new T.Color(),
    side = new T.Color()

  // Runs once the ground mesh exists and before anything stands on it.
  function shape() {
    pools.capture()
    if (draft.brushes.length) {
      sculpt(surface, landscapeSource.ground, surface.heights.slice(), draft.brushes)
      if (draft.world) coverGround(draft, surface, landscapeSource.ground)
      pools.repaint()
    }
    volume.rebuild()
    pools.rebuild(true)
    volume.play(true)
    pools.play(true)
    settle()
  }
  // Nothing moves from here on, so level ground is drawn in wide blocks. Keep the
  // points round a hole or a painted bed.
  function settle() {
    const { grid, heights } = surface,
      { ground } = landscapeSource,
      { array } = ground.geometry.attributes.color,
      { stride, cutMask } = grid,
      differ = (a, b) =>
        Math.abs(array[a * 3] - array[b * 3]) + Math.abs(array[a * 3 + 1] - array[b * 3 + 1]) >
        0.004,
      sea = draft.world?.ground.sea ?? -Infinity,
      busy = new Uint8Array(heights.length)
    for (let k = 0; k < stride * grid.zGrid.length - stride; k++)
      for (const n of [k + 1, k + stride]) if (differ(k, n)) busy[k] = busy[n] = 1
    for (const k of cutMask ?? []) for (const n of [0, 1, stride, stride + 1]) busy[k + n] = 1
    ground.settle(
      (k) => (busy[k] ? undefined : heights[k]),
      (y) => 0.02 + 0.06 * Math.max(0, sea - 5.6 - y),
    )
  }
  function places() {
    const { style } = draft,
      shape = tokenOf(worlds[region.worldIndex].file)
    const area = (name, color, zone, index) => {
      const [model, material] = token(shape, color)
      return {
        name,
        color,
        geometry: model,
        material,
        index,
        zone,
        ...(zone && { id: zone.id, x: zone.x, z: zone.z, radius: Math.max(zone.w, zone.d) / 2 }),
        coin: shape === 'coin',
        slice: shape === 'slice',
        total: 0,
        found: 0,
      }
    }
    const areas = draft.pois.map((zone, i) => area(zone.name, zone.color, zone, i))
    const rest = area('Open ground', style.tint === '#ffffff' ? '#ffbb00' : style.tint, null, -1)
    // Where areas overlap, the one listed last wins.
    navigation.areaAt = (p) => areas.findLast((a) => contains(a.zone, p)) ?? rest
    navigation.zones = draft.pois
    return { areas, rest }
  }
  // What the world's own code adds. It gets the tools the original worlds are built with.
  function buildCode() {
    const code = codeOf(draft.world),
      { part, unused } = createParts(game, draft.changes, region.editing)
    code?.build?.({ geometry, blocks, platforms, decks, ground: land, part })
    // Studio lists these itself.
    if (!region.editing && unused().length)
      console.warn('Skybound skipped changes to parts that were not built', unused())
  }
  // What the player can stand on.
  function stand(decks) {
    for (const o of draft.objects) {
      if (!o.solid) continue
      const parts = colliders(o)
      for (const part of parts)
        platforms.push({ ...part, id: o.id, gate: !!decks && o.style === 'check' && !region.level })
      // A step made of several parts counts from anywhere on the piece.
      if (parts.length === 1 || parts[0].deck) decks?.set(o.id, platforms.at(-parts.length))
    }
  }
  function draw(of) {
    const { world: made } = draft
    scenery.build(of('Platform', 'Prop', 'Replica'))
    scenery.shape(of('Terrain'), landscapeSource.ground.material, {
      terrain: volume.terrain,
      ground: surface.baseHeight,
      span: spanOf(region),
      base: made ? groundOf(made) : 'grass',
      baseColor: made?.ground.color,
      baseEffect: made?.ground.effect,
      made: region.shelf?.made,
    })
  }
  function power(list) {
    for (const o of list)
      if (o.kind === 'Flow bolt') lightning(o.x, o.y, o.z)
      else abilities.put(powerOf[o.kind], o)
  }
  // Add what Studio has placed in an original level, once the level itself is built.
  function extend(extra) {
    draft = extra
    const of = (...kinds) => draft.objects.filter((o) => kinds.includes(o.kind))
    if (
      draft.brushes.length ||
      draft.volumes.length ||
      draft.pools.length ||
      of('Terrain', 'Land').length
    ) {
      landscapeSource.ground.editable()
      shape()
    }
    stand()
    draw(of)
    power(of(...pickups))
    if (!draft.paths.length) return
    const ctx = paving.image.getContext('2d'),
      scale = paving.image.width / spanOf(region)
    ctx.setTransform(scale, 0, 0, scale, paving.image.width / 2, paving.image.height / 2)
    drawPaths(ctx, draft.paths)
    paving.needsUpdate = true
  }
  function build() {
    const of = (...kinds) => draft.objects.filter((o) => kinds.includes(o.kind)),
      decks = new Map()
    // The shared batch needs one mesh. Route gates join it below.
    geometry.box(blocks, 0xffffff, 0, -900, 0, 0.1, 0.1, 0.1)
    const { areas, rest } = places()
    buildCode()
    stand(decks)
    draw(of)
    for (const o of of('Collectible')) {
      const area = navigation.areaAt(o),
        r = new T.Mesh(area.geometry, area.material)
      r.position.set(o.x, o.y + 1.13, o.z)
      r.scale.setScalar(draft.style.size)
      Object.assign(r, { area, ringId: o.id, file: region.worldIndex })
      area.total++
      world.add(r)
      rings.push(r)
    }
    region.places = rest.total || !areas.length ? [...areas, rest] : areas
    power(of(...pickups))
    steps(decks)
    portal(of('Portal')[0])
    region.start = start(of('Start')[0])
    region.tour = tour(of('Portal')[0])
    region.paths = draft.paths.map((p) => p.points)
    region.crates = of('Gear crate')
    tide.loadWorld(worlds[region.worldIndex], draft.puzzle, of('Puzzle piece'))
  }
  function steps(decks) {
    const pieces = new Map(draft.objects.map((o) => [o.id, o]))
    if (region.level) game.course().load(null)
    for (const route of draft.routes) {
      const points = layoutSteps(route, (id) => pieces.get(id)).map((step) => {
        const deck = step.deck && decks.get(step.id)
        // Land on the platform itself, so its own collider starts the step.
        if (deck) return Object.assign(deck, { ...step, ...deck, w: deck.w, d: deck.d, y: deck.y })
        return { ...step, kind: 'marker', marker: true, surface: fieldFloor }
      })
      if (points.length < 2) continue
      practiceRuns.practice(
        route.name,
        route.skill || route.name,
        points,
        recordKey(region.file.id, route.id),
      )
      // The first route of a level is the course players finish.
      if (region.level && route === draft.routes[0]) game.course().load(practiceRuns.runs.at(-1))
    }
  }
  function portal(o) {
    navigation.portalPad = o && {
      x: o.x,
      y: o.y + 0.29,
      z: o.z,
      w: 10.9,
      d: 10.9,
      radius: 5.45,
      kind: 'portal',
      heading: T.MathUtils.degToRad(o.yaw),
    }
    if (o) platforms.push(navigation.portalPad)
  }
  function start(o) {
    if (!o)
      return navigation.portalPad
        ? navigation.besidePortal()
        : { x: 0, y: surface.height(0, 0), z: 0, w: 3, d: 3, kind: 'start', surface: fieldFloor }
    const { x, y, z } = o,
      deck = platforms.find(
        (p) =>
          Math.abs(p.y - y) < 0.5 && Math.abs(p.x - x) < p.w / 2 && Math.abs(p.z - z) < p.d / 2,
      )
    return {
      x,
      y,
      z,
      w: 3,
      d: 3,
      heading: T.MathUtils.degToRad(o.yaw),
      kind: 'start',
      facing: true,
      surface: deck ?? (Math.abs(surface.height(x, z) - y) < 0.5 ? fieldFloor : undefined),
    }
  }
  // The arrival tour uses the file's own views. Without any, it looks at the
  // start, the portal and the largest places.
  function tour(portal) {
    const v = (p, x = 0, y = 0, z = 0) => new T.Vector3(p.x + x, p.y + y, p.z + z)
    if (draft.bookmarks.length)
      return draft.bookmarks.slice(0, 5).map(({ eye, target }) => {
        const side = new T.Vector3(target.z - eye.z, 0, eye.x - target.x).normalize()
        return [
          v(eye),
          v(eye)
            .addScaledVector(side, 9)
            .add(new T.Vector3(0, 2, 0)),
          v(target),
        ]
      })
    const spots = [region.start, portal, ...draft.pois.toSorted((a, b) => b.w * b.d - a.w * a.d)]
    return spots
      .filter(Boolean)
      .slice(0, 4)
      .map((p, i) => {
        const far = Math.max(16, Math.min(70, (p.w ?? 0) * 0.7)),
          a = i * 1.9
        const at = (turn, y) => v(p, far * Math.sin(a + turn), y, far * Math.cos(a + turn))
        return [at(0, far * 0.6), at(0.4, far * 0.45), v(p, 0, 2, 0)]
      })
  }
  function paint() {
    const canvas = paving.image,
      ctx = canvas.getContext('2d'),
      scale = canvas.width / spanOf(region)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
    if (!region.editing) drawPaths(ctx, draft.paths)
    paving.needsUpdate = true
  }
  return {
    select,
    extend,
    height: (x, z) => land(x, z),
    color(x, y, z) {
      cover.paint(x, y, z, top, side)
      return top
    },
    cliff: () => side,
    paint,
    // Studio wants only the settings and the untouched ground.
    shape: () => region.editing || shape(),
    build() {
      if (!region.editing) return build()
      geometry.box(blocks, 0xffffff, 0, -900, 0, 0.1, 0.1, 0.1)
      region.places = navigation.zones = []
      region.paths = []
      buildCode()
      region.start = start(draft.objects.find((o) => o.kind === 'Start'))
      navigation.portalPad = undefined
      tide.load(-1)
    },
    restore() {
      const progress = worldProgress(worlds[region.worldIndex])
      for (const r of rings) {
        if (!progress.found.has(r.ringId)) continue
        r.visible = false
        r.area.found++
      }
      return progress.found.size
    },
  }
}
