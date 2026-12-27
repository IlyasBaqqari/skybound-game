import * as T from 'three'
import { contains } from '../shared/areas.js'
import { worlds } from '../registry.js'
import { colliders } from './assets.js'
import { pickups, read, sizes, tokenOf } from './format.js'
import { groundPads, layoutSteps } from './gates.js'
import { drawPaths } from './paths.js'
import { createPools } from './pools.js'
import { recordKey, worldProgress } from './progress.js'
import { createScenery } from './scenery.js'
import { sculpt } from './sculpt.js'
import { groundOf, surfaces } from './surfaces.js'
import { createTokens } from './tokens.js'
import { volumes } from './volume.js'

// Builds a world straight from its file. Studio edits the same draft with the
// same parts, so a world looks and plays alike in both.
export function createFileWorlds(game) {
  const { display, terrain, landscapeSource, geometry, stands, blocks, world, rings, platforms } =
    game
  const { collections, abilities, lightning, tide, practiceRuns, paving, navigation } = game
  const { region, surface, fieldFloor } = terrain
  let draft = null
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
    region.sky = region.light = null
    region.tour = null
    region.level = null
    region.wide = region.climate === 'isles' && !draft
    if (!draft) return
    stands.clear()
    region.wide = draft.world.size === 'large'
    region.limit = sizes[draft.world.size]
    if (region.editing) return
    if (draft.world.type === 'level') region.level = { falls: draft.world.falls, bounds: draft.oob }
    region.light = draft.light
    region.mist = draft.light.mist
    region.sky = draft.sky
  }

  // The flat ground a world starts from. With a sea, the edges fold under it.
  function height(x, z) {
    const { height, sea } = draft.world.ground
    if (sea === null) return height
    const edge =
      Math.max(Math.abs(x), Math.abs(z)) +
      0.19 * Math.min(Math.abs(x), Math.abs(z)) +
      8 * Math.sin(0.051 * x + 0.039 * z)
    return T.MathUtils.lerp(
      height,
      sea - 19,
      T.MathUtils.smoothstep(edge, region.limit + 9, region.limit + 60),
    )
  }
  // One colour for level ground and one for wherever it is too steep to be.
  const tone = new T.Color()
  const color = () => tone.set(draft.world.ground.color ?? surfaces[groundOf(draft.world)].color)
  function cliff() {
    const { sides } = surfaces[groundOf(draft.world)]
    return sides ? tone.set(surfaces[sides].color) : color()
  }

  // Runs once the ground mesh exists and before anything stands on it.
  function shape() {
    pools.capture()
    sculpt(surface, landscapeSource.ground, surface.heights.slice(), draft.brushes)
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
      sea = draft.world.ground.sea ?? -Infinity,
      busy = new Uint8Array(heights.length)
    color()
    for (let k = 0; k < busy.length; k++)
      if (Math.abs(array[k * 3] - tone.r) + Math.abs(array[k * 3 + 1] - tone.g) > 0.004) busy[k] = 1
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
  function build() {
    const of = (...kinds) => draft.objects.filter((o) => kinds.includes(o.kind)),
      decks = new Map()
    // The shared batch needs one mesh. Route gates join it below.
    geometry.box(blocks, 0xffffff, 0, -900, 0, 0.1, 0.1, 0.1)
    const { areas, rest } = places()
    for (const o of draft.objects) {
      if (!o.solid) continue
      const parts = colliders(o)
      for (const part of parts)
        platforms.push({ ...part, id: o.id, gate: o.style === 'check' && !region.level })
      // A step made of several parts counts from anywhere on the piece.
      if (parts.length === 1) decks.set(o.id, platforms.at(-1))
    }
    scenery.build(of('Platform', 'Prop'))
    scenery.shape(of('Terrain'), landscapeSource.ground.material, {
      terrain: volume.terrain,
      ground: surface.baseHeight,
      span: region.wide ? 1080 : 800,
      base: groundOf(draft.world),
      baseColor: draft.world.ground.color,
      baseEffect: draft.world.ground.effect,
    })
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
    for (const { kind, x, y, z } of of(...pickups))
      if (kind === 'Flow bolt') lightning(x, y, z)
      else if (kind === 'Run') abilities.placeRun(x, y, z)
      else abilities.place(kind.toLowerCase(), x, y, z)
    steps(decks)
    portal(of('Portal')[0])
    region.start = start(of('Start')[0])
    region.tour = tour(of('Portal')[0])
    region.paths = draft.paths.map((p) => p.points)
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
      scale = canvas.width / (region.wide ? 1080 : 800)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
    if (!region.editing) drawPaths(ctx, draft.paths)
    paving.needsUpdate = true
  }
  return {
    select,
    height,
    color,
    cliff,
    paint,
    // Studio wants only the settings and the untouched ground.
    shape: () => region.editing || shape(),
    build() {
      if (!region.editing) return build()
      geometry.box(blocks, 0xffffff, 0, -900, 0, 0.1, 0.1, 0.1)
      region.places = navigation.zones = []
      region.paths = []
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
