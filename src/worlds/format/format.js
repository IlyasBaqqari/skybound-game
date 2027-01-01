import ambience from '../ambience.json' with { type: 'json' }
import music from '../music.json' with { type: 'json' }
import { climateNames as climates } from '../../core/climate.js'
import { items } from '../../player/equipment.js'
import { depths } from './below.js'
import { brushLimits, readPath, readTip, strokeModes, writePath, writeTip } from './brush.js'
import { gateStyles } from './gates.js'
import { readForm, trimForm } from './generic.js'
import { readLand, writeLand } from './land-file.js'
import { strokeLimits } from './mould.js'
import { hex } from './hex.js'
import { platformStyles, propStyles, readMaterials } from './styles.js'
import { discs, edges, skies, skyLimits } from './sky.js'
import { effects, surfaces } from './surfaces.js'
import { readPiece, writePiece } from './land-pieces.js'
import { bumpsOf, bumpy, limits, seedOf, seeds, shapes } from './terrain.js'

// The world file. Studio and the game both read it through this module, and it
// is the only place that knows the layout on disk. See README.md beside it.
const FORMAT = 1
// How many collectibles a world can hold, and how many open the next world unless it says.
export const rules = { regular: 300, checkpoint: 500 }
export const goals = { regular: 200, checkpoint: 350 }
// From the middle to each edge.
export const sizes = { standard: 320, large: 480 }
// How many pieces one world or level can hold.
export const objectLimit = 10000
export const pieceCounts = [4, 8, 12]
// Which power each orb stores.
export const powerOf = { Jump: 'jump', Dash: 'dash', Run: 'surf' }
const powers = Object.values(powerOf)
export const tokens = { ring: 'Ring', coin: 'Coin', slice: 'Slice' }
export const tokenCalled = (name) => Object.keys(tokens).find((k) => tokens[k] === name)
// What picking one up can sound like. Left out, it's the usual one for its shape.
export const pickupSounds = { ...tokens, none: 'None' }
// Only what differs from the usual.
export const writeMusic = ({ track, volume, loop }) => ({
  track: track ?? undefined,
  volume: volume === music.volume ? undefined : volume,
  loop: loop ? undefined : false,
})
export const pickups = ['Jump', 'Dash', 'Run', 'Flow bolt']
// What players know them as.
const pickupNames = { Jump: 'Super Jump', Dash: 'Super Dash', Run: 'Super Run' }
export const pickupName = (kind) => pickupNames[kind] ?? kind
// What can be switched on for each. See `place` in abilities.js for what they do.
export const pickupFlags = ['essential', 'fullCharge', 'needsBadge']
export const flagsFor = (kind) =>
  powerOf[kind] ? pickupFlags.filter((flag) => kind !== 'Run' || flag !== 'fullCharge') : []
export const flagsOf = ({ essential = false, fullCharge = false, needsBadge = false }) => ({
  essential,
  fullCharge,
  needsBadge,
})
export const flagsValid = (o) =>
  pickupFlags.every((flag) => o[flag] === undefined || typeof o[flag] === 'boolean')
const types = ['world', 'level']
// What a level gives the player unless its file says otherwise.
export const levelPlayer = { slots: 1, badges: { jump: 2, dash: 2, surf: 2 }, gear: [] }
export const pathStyles = ['Gravel', 'Road', 'Dirt', 'Stone', 'Sand', 'Trail']
export const strokes = [...strokeModes, 'Excavate']
export const digs = ['Dig', 'Grow']
export const liquids = ['Water', 'Lava']
export const zoneShapes = ['box', 'circle', 'polygon']
// The markings on a platform.
export const guides = ['None', 'Sides', 'Border', 'Launch', 'Wall run']
const nativeToken = { highland: 'ring', rift: 'coin', isles: 'slice' }

// Fixed sizes for pieces that have no size of their own.
export const markers = {
  Start: { w: 3, h: 0.4, d: 3 },
  Portal: { w: 10.9, h: 0.6, d: 10.9 },
  'Puzzle piece': { w: 1.6, h: 1.8, d: 1.6 },
  'Gear crate': { w: 1.7, h: 2.2, d: 1.7 },
  'Route step': { w: 5, h: 0.3, d: 5 },
}
export const crateName = (item) => items[item].name + ' crate'
// A world has one of each of these at most.
export const singles = ['Start', 'Portal']
const unit = { w: 1, h: 1, d: 1 }

// Short readable IDs, such as deck-k3f9. Nothing depends on list order.
export function newId(kind, used = new Set()) {
  const name =
    kind
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'item'
  for (;;) {
    const id = name + '-' + Math.random().toString(36).slice(2, 6).padEnd(4, '0')
    if (!used.has(id)) return id
  }
}
export const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)

export function emptyWorld({
  id,
  name,
  type = 'world',
  climate = 'highland',
  rules = 'regular',
  size,
  sea,
}) {
  const level = type === 'level'
  return {
    format: FORMAT,
    type: level ? 'level' : undefined,
    id,
    name,
    climate,
    rules: level ? undefined : rules,
    size: size ?? (rules === 'checkpoint' ? 'large' : 'standard'),
    goal: level ? undefined : goals[rules],
    ground: { height: 14, sea: sea === undefined ? (climate === 'isles' ? 5 : null) : sea },
    start: { id: 'start', at: [0, 14, 0] },
    routes: level ? [{ id: 'course', name: 'Course', steps: [] }] : undefined,
  }
}
export const tokenOf = (file) => file.look?.shape ?? nativeToken[file.climate]

// A plain shape takes its material's colour unless it has its own.
export const plainTint = (material) => surfaces[material]?.color ?? '#d5a578'

const num = (n) => +(+n).toFixed(3) || 0
const xyz = (o) => [num(o.x), num(o.y), num(o.z)]

// Turn a file into the draft that Studio edits and the game builds from.
// Every mistake is reported with its place in the file, so it can be fixed by hand.
export function read(file) {
  const problems = [],
    ids = new Map()
  const bad = (where, text) => problems.push(where + ' ' + text)
  const point = (value, where, length = 3) => {
    if (Array.isArray(value) && value.length === length && value.every(Number.isFinite))
      return value
    bad(where, 'needs ' + length + ' numbers')
    return Array(length).fill(0)
  }
  const one = (value, allowed, where, fallback) => {
    if (value === undefined && fallback !== undefined) return fallback
    if (allowed.includes(value)) return value
    bad(where, 'must be one of ' + allowed.join(', ') + ', not ' + JSON.stringify(value))
    return fallback ?? allowed[0]
  }
  const amount = (value, where, fallback, min = -Infinity, max = Infinity) => {
    if (value === undefined && fallback !== undefined) return fallback
    if (Number.isFinite(value) && value >= min && value <= max) return value
    bad(where, 'must be a number' + (min > -Infinity ? ' from ' + min + ' to ' + max : ''))
    return fallback ?? 0
  }
  const colour = (value, where, fallback) => {
    if (value === undefined || value === null) return fallback
    if (hex.test(value)) return value
    bad(where, 'must be a colour such as #ffaa00')
    return fallback
  }
  // Glass needs a piece of its own, so land and the ground can't use it.
  const effectOf = (item, where, glass = true) =>
    item.effect == null || item.effect === 'standard'
      ? null
      : one(
          item.effect,
          Object.keys(effects).filter((id) => glass || !effects[id].pieces),
          where + ' "effect"',
        )
  // Pieces with the same group are picked up and edited together.
  const groupOf = (item, where) => {
    if (item.group == null) return undefined
    if (typeof item.group === 'string' && item.group) return item.group
    bad(where + ' "group"', 'must be text, shared by every piece in the group')
  }
  const looks = (item, where, usual = '#ffffff') => ({
    color: colour(item.color, where + ' "color"', usual),
    effect: effectOf(item, where),
  })
  function each(name, fn, source = file[name]) {
    if (source === undefined) return []
    if (!Array.isArray(source)) {
      bad(name, 'must be a list')
      return []
    }
    return source.map((item, i) => {
      const where = name + '[' + i + '] (' + (item?.id ?? 'no id') + ')'
      if (!item || typeof item !== 'object') {
        bad(where, 'must be an object')
        return {}
      }
      claim(item.id, where)
      return fn(item, where)
    })
  }
  function claim(id, where) {
    if (typeof id !== 'string' || !id) bad(where, 'needs an id')
    else if (ids.has(id)) bad(where, 'uses the same id as ' + ids.get(id))
    else ids.set(id, where)
  }
  const place = (item, where) => {
    const [x, y, z] = point(item.at, where + ' "at"')
    return { x, y, z }
  }
  // Shared by everything with a size and a direction.
  const body = (item, where, most = 400) => {
    const [w, h, d] = point(item.size, where + ' "size"')
    if (Math.min(w, h, d) < 0.1 || Math.max(w, h, d) > most)
      bad(where, 'size must be from 0.1 to ' + most)
    const [pitch, yaw, roll] = item.turn ? point(item.turn, where + ' "turn"') : [0, 0, 0]
    return { ...place(item, where), w, h, d, pitch, yaw, roll }
  }

  if (file.format !== FORMAT) bad('format', 'must be ' + FORMAT)
  if (!/^[a-z0-9][a-z0-9-]*$/.test(file.id ?? ''))
    bad('id', 'must be lower case letters, numbers and dashes')
  if (typeof file.name !== 'string' || !file.name.trim()) bad('name', 'is missing')
  const climate = one(file.climate, climates, 'climate'),
    rule = one(file.rules, Object.keys(rules), 'rules', 'regular'),
    size = one(file.size, Object.keys(sizes), 'size', 'standard')
  const ground = file.ground ?? {}
  const type = one(file.type, types, 'type', 'world')
  function codeName(value) {
    if (value === undefined || /^[a-z0-9][a-z0-9-]*$/.test(value)) return value
    bad('code', 'must be the name of a file in src/worlds/code, without .js')
  }
  // What Studio changed on the parts its code builds, found again by their names.
  function readChanges() {
    const { changes = [] } = file,
      seen = new Set()
    if (!Array.isArray(changes)) {
      bad('changes', 'must be a list')
      return []
    }
    return changes.map((item, i) => {
      const { part, to, scale, turn, removed } = item ?? {},
        where = 'changes[' + i + '] (' + part + ')'
      if (typeof part !== 'string' || !part) bad(where, 'needs a part')
      if (seen.has(part)) bad(where, 'changes the same part twice')
      seen.add(part)
      if (removed) return { part, removed: true }
      const change = { part }
      if (to) change.to = [...point(to, where + ' "to"')]
      if (turn) change.turn = [...point(turn, where + ' "turn"')]
      if (scale) {
        change.scale = [...point(scale, where + ' "scale"')]
        if (change.scale.some((n) => n <= 0)) bad(where, '"scale" must be above 0')
      }
      return change
    })
  }
  // The slots, badges and gear a level gives the player. Anything not listed isn't there.
  function readPlayer({ slots, badges = {}, gear = [] }) {
    const list = Array.isArray(gear) ? gear : []
    if (slots !== undefined && !Number.isInteger(slots))
      bad('player.slots', 'must be a whole number')
    if (list !== gear) bad('player.gear', 'must be a list')
    return {
      slots: amount(slots, 'player.slots', levelPlayer.slots, 0, 3),
      badges: Object.fromEntries(
        Object.entries(badges).map(([kind, level]) => {
          one(kind, powers, 'player.badges')
          if (![1, 2, 3].includes(level)) bad('player.badges.' + kind, 'must be 1, 2 or 3')
          return [kind, level]
        }),
      ),
      gear: list.map((id) => one(id, Object.keys(items), 'player.gear')),
    }
  }
  const world = {
    type,
    id: file.id,
    name: file.name,
    // The code it is built on, in src/worlds/code.
    code: codeName(file.code),
    climate,
    rules: rule,
    size,
    goal: amount(file.goal, 'goal', goals[rule], 1, rules[rule]),
    ground: {
      height: amount(ground.height, 'ground.height', 14, -50, 200),
      sea: ground.sea == null ? null : amount(ground.sea, 'ground.sea', 5, -50, 200),
      // What lies around and under the land when it isn't a sea.
      below: ground.below
        ? {
            kind: one(ground.below.kind, Object.keys(depths), 'ground.below.kind'),
            at: amount(ground.below.at, 'ground.below.at', -20, -150, 200),
          }
        : null,
      // True leaves out the ground itself.
      open: ground.open === true,
      surface:
        ground.surface == null
          ? null
          : one(ground.surface, Object.keys(surfaces), 'ground.surface'),
      color: colour(ground.color, 'ground.color', null),
      effect: effectOf(ground, 'ground', false),
    },
    // What sends the player back in a level.
    falls: { ground: file.falls?.ground === true, water: file.falls?.water === true },
    player: type === 'level' && file.player ? readPlayer(file.player) : null,
  }

  if (world.ground.below && world.ground.sea !== null)
    bad('ground', 'can have a "sea" or something "below", not both')
  if (world.ground.open && !world.ground.below && world.ground.sea === null)
    bad('ground.open', 'needs a "sea" or something "below"')

  function readSky(item) {
    const sky = {}
    if (item == null) return sky
    const set = (from, to, group, key, check) => {
      if (from?.[key] != null)
        to[key] = check(from[key], ['sky', group, key].filter(Boolean).join('.'))
    }
    const shade = (value, where) => colour(value, where, '#ffffff'),
      pick = (table) => (value, where) => one(value, Object.keys(table), where),
      within = (name) => (value, where) =>
        amount(value, where, undefined, ...skyLimits[name].slice(0, 2))
    set(item, sky, '', 'preset', pick(skies))
    for (const key of ['top', 'horizon', 'haze', 'sun']) set(item, sky, '', key, shade)
    set(item, sky, '', 'stars', within('stars'))
    set(item, sky, '', 'disc', pick(discs))
    for (const [group, keys] of [
      ['clouds', ['amount', 'height', 'size', 'flat']],
      ['edge', ['amount', 'height', 'fade']],
    ]) {
      const part = {}
      if (group === 'edge') set(item.edge, part, group, 'kind', pick(edges))
      set(item[group], part, group, 'color', shade)
      for (const key of keys) set(item[group], part, group, key, within(group + '.' + key))
      if (Object.keys(part).length) sky[group] = part
    }
    // Its three numbers only mean something together.
    if (item.fog)
      sky.fog = Object.fromEntries(
        ['above', 'from', 'over'].map((key) => {
          const [low, high, usual] = skyLimits['fog.' + key]
          return [key, amount(item.fog[key], 'sky.fog.' + key, usual, low, high)]
        }),
      )
    return sky
  }

  const land = readLand(file.land, { each, one, amount, point, bad })
  const objects = []
  const add = (kind, o) => objects.push({ kind, pitch: 0, yaw: 0, roll: 0, ...o })
  const named = (item, fallback) => (typeof item.name === 'string' ? item.name : fallback)
  for (const kind of ['Start', 'Portal']) {
    const key = kind.toLowerCase(),
      item = file[key]
    if (!item) continue
    claim(item.id, key)
    add(kind, {
      id: item.id,
      name: kind,
      ...place(item, key),
      ...markers[kind],
      yaw: amount(item.yaw, key + '.yaw', 0),
      solid: false,
      color: '#ffffff',
    })
  }
  const madeOf = (item, where, kind) => {
    const made = (key) =>
      item[key] == null ? null : one(item[key], Object.keys(surfaces), where + ' "' + key + '"')
    if (item.material && item.materials) bad(where, 'has both "material" and "materials"')
    return {
      material: made('material'),
      sides: made('sides') ?? undefined,
      materials:
        styleOf(kind, item) && readMaterials({ ...item, kind }, item.materials, where, bad),
    }
  }
  const styleOf = (kind, { style }) => (kind === 'Platform' ? platformStyles : propStyles)[style]
  each('platforms', (item, where) => {
    const style = platformStyles[item.style]
    if (!style) bad(where, 'has an unknown style, ' + JSON.stringify(item.style))
    add('Platform', {
      id: item.id,
      name: named(item, style?.name),
      style: item.style,
      group: groupOf(item, where),
      ...body(item, where),
      solid: true,
      ...looks(item, where, style?.tint ? plainTint(item.material) : '#ffffff'),
      sideColor: colour(item.sideColor, where + ' "sideColor"', null),
      paint: item.paint ?? style?.paint,
      ...madeOf(item, where, 'Platform'),
      guides: one(item.guides, guides, where + ' "guides"', 'None'),
      form: readForm(style?.type, item.form, where, bad),
      ink: colour(item.ink, where + ' "ink"', '#fff3cd'),
      arrows: (item.arrows ?? []).map((a, i) => {
        const at = where + ' arrows[' + i + ']'
        const [x, z] = point(a.at, at + ' "at"', 2)
        return {
          x,
          z,
          angle: amount(a.angle, at + ' "angle"', 0),
          size: amount(a.size, at + ' "size"', 1, 0.25, 4),
          count: amount(a.count, at + ' "count"', 1, 1, 3),
          color: colour(a.color, at + ' "color"', '#ffba34'),
        }
      }),
    })
  })
  each('props', (item, where) => {
    const style = propStyles[item.style]
    if (!style) bad(where, 'has an unknown style, ' + JSON.stringify(item.style))
    add('Prop', {
      id: item.id,
      name: named(item, style?.name),
      style: item.style,
      group: groupOf(item, where),
      ...body(item, where),
      solid: item.solid ?? !!style?.solid,
      repeat: item.repeat === true,
      ...looks(item, where),
      sideColor: colour(item.sideColor, where + ' "sideColor"', null),
      ...madeOf(item, where, 'Prop'),
      form: readForm(style?.type, item.form, where, bad),
    })
  })
  each('pickups', (item, where) =>
    add(one(item.kind, pickups, where + ' "kind"'), {
      id: item.id,
      name: named(item, pickupName(item.kind)),
      group: groupOf(item, where),
      ...place(item, where),
      ...Object.fromEntries(
        flagsFor(item.kind).map((flag) => [
          flag,
          one(item[flag], [true, false], where + ' "' + flag + '"', false),
        ]),
      ),
      ...unit,
      solid: false,
      color: '#ffffff',
    }),
  )
  each('collectibles', (item, where) =>
    add('Collectible', {
      id: item.id,
      name: named(item, 'Collectible'),
      group: groupOf(item, where),
      ...place(item, where),
      ...unit,
      solid: false,
      color: '#ffffff',
    }),
  )
  each('gear', (item, where) => {
    const inside = one(item.item, Object.keys(items), where + ' "item"') ?? 'glider'
    add('Gear crate', {
      id: item.id,
      name: crateName(inside),
      item: inside,
      ...place(item, where),
      ...markers['Gear crate'],
      solid: false,
      color: '#ffffff',
    })
  })
  const puzzle = file.puzzle ?? {}
  each(
    'puzzle.pieces',
    (item, where) =>
      add('Puzzle piece', {
        id: item.id,
        name: named(item, 'Puzzle piece'),
        hint: typeof item.hint === 'string' ? item.hint : '',
        ...place(item, where),
        ...markers['Puzzle piece'],
        solid: false,
        color: '#ffffff',
      }),
    puzzle.pieces,
  )
  const terrain = each('terrain', (item, where) =>
    readTerrain(item, where, { bad, body, one, amount, point, claim, colour, effectOf, groupOf }),
  )
  objects.push(...terrain)
  objects.push(
    ...each('pieces', (item, where) =>
      readPiece(item, where, { body, one, amount, point, colour, effectOf, groupOf }),
    ),
  )

  const known = new Map(objects.map((o) => [o.id, o]))
  for (const group of new Set(objects.map((o) => o.group)))
    if (known.has(group)) bad('group ' + group, 'has the same name as a piece')
  // Groups can have a name for people, apart from the id their pieces share.
  const groups = {}
  for (const [id, name] of Object.entries(file.groups ?? {}))
    if (typeof name === 'string' && name.trim()) groups[id] = name.trim().slice(0, 60)
    else bad('groups ' + id, 'must be the name of a group')
  const zone = (item, where, name, usual) => {
    const [w, h, d] = point(item.size, where + ' "size"')
    const o = {
      id: item.id,
      name: named(item, name),
      color: colour(item.color, where + ' "color"', usual),
      shape: one(item.shape, zoneShapes, where + ' "shape"', 'box'),
      ...place(item, where),
      w,
      h,
      d,
      yaw: amount(item.yaw, where + ' "yaw"', 0),
    }
    if (o.shape === 'polygon') o.points = (item.points ?? []).map((p) => [...p])
    return o
  }
  // A step on open ground can be any size, so an invisible one can fit anything.
  const sized = (step, at) => {
    if (!step.size) return {}
    const [w, h, d] = point(step.size, at + ' "size"')
    if (Math.min(w, h, d) < 0.1 || Math.max(w, h, d) > 200) bad(at, 'size must be from 0.1 to 200')
    return { w, h, d }
  }
  const routes = each('routes', (item, where) => {
    if (!Array.isArray(item.steps)) bad(where, 'needs a list of steps')
    return {
      id: item.id,
      name: named(item, 'Route'),
      skill: typeof item.skill === 'string' ? item.skill : '',
      steps: (Array.isArray(item.steps) ? item.steps : []).map((step, i) => {
        const at = where + ' steps[' + i + ']',
          look = {
            checkpoint: !!step.checkpoint,
            gate: one(step.gate, Object.keys(gateStyles), at + ' "gate"', 'auto'),
            color: colour(step.color, at + ' "color"', null),
          }
        if (step.object !== undefined) {
          if (!['Platform', 'Prop'].includes(known.get(step.object)?.kind))
            bad(at, 'points at ' + step.object + ', which is not a platform or prop in this file')
          return { id: step.object, ...look }
        }
        claim(step.id, at)
        add('Route step', {
          id: step.id,
          name: named(step, 'Step'),
          ...place(step, at),
          ...markers['Route step'],
          ...sized(step, at),
          yaw: amount(step.yaw, at + ' "yaw"', 0),
          solid: false,
          color: '#28ffd2',
        })
        return { id: step.id, ...look }
      }),
    }
  })
  if (type === 'level' && !routes.length)
    routes.push({ id: 'course', name: 'Course', skill: '', steps: [] })
  const draft = {
    version: 1,
    world,
    objects,
    routes,
    puzzle: {
      name: typeof puzzle.name === 'string' ? puzzle.name : '',
      reward: puzzle.reward == null ? null : one(puzzle.reward, powers, 'puzzle.reward'),
    },
    edits: {},
    changes: readChanges(),
    land,
    brushes: each('strokes', (item, where) => ({
      id: item.id,
      mode: one(item.mode, strokes, where + ' "mode"'),
      ...(item.path === undefined && place(item, where)),
      ...readPath(item, where, { point, amount, bad }),
      ...readTip(item, where, { one, amount }),
      radius: amount(item.radius, where + ' "radius"', undefined, ...brushLimits.radius),
      strength: amount(item.strength, where + ' "strength"', 1, -60, 60),
      hardness: amount(item.hardness, where + ' "hardness"', 0, 0, 0.95),
    })),
    volumes: each('dug', (item, where) => ({
      id: item.id,
      mode: one(item.mode, digs, where + ' "mode"'),
      ...(item.path === undefined
        ? place(item, where)
        : {
            // Where the stroke went, and which way the land faced there.
            path: Array.isArray(item.path)
              ? item.path
                  .slice(0, strokeLimits.points)
                  .map((p, i) => [...point(p, where + ' path[' + i + ']', 6)])
              : (bad(where, '"path" must be a list of points'), []),
            strength: amount(item.strength, where + ' "strength"', 2, ...strokeLimits.strength),
            hardness: amount(item.hardness, where + ' "hardness"', 0, 0, 0.95),
            // The land shapes it was made on.
            ...(Array.isArray(item.on) && { on: item.on.map(String) }),
            // Where that shape stood then, and its turn, when there is only one.
            ...(item.on?.length === 1 &&
              item.from && { from: [...point(item.from, where + ' "from"', 4)] }),
          }),
      ...readTip(item, where, { one, amount }),
      radius: amount(item.radius, where + ' "radius"', undefined, ...brushLimits.dig),
    })),
    pools: each('pools', (item, where) => {
      const pool = { id: item.id, kind: one(item.kind, liquids, where + ' "kind"') }
      Object.assign(pool, place(item, where))
      if (item.bed !== undefined) pool.bed = amount(item.bed, where + ' "bed"')
      if (item.carve) pool.carve = item.carve
      return pool
    }),
    paths: each('paths', (item, where) => ({
      id: item.id,
      name: named(item, 'Path'),
      style: one(item.style, pathStyles, where + ' "style"'),
      width: amount(item.width, where + ' "width"', 4, 0.2, 120),
      points: (item.points ?? []).map((p, i) => {
        const [x, z] = point(p, where + ' points[' + i + ']', 2)
        return { x, z }
      }),
    })),
    pois: each('places', (item, where) => zone(item, where, 'Area', '#ff8744')),
    oob: each('bounds', (item, where) => zone(item, where, 'Out of bounds', '#ff4d4d')),
    style: {
      shape: file.look?.shape
        ? tokens[one(file.look.shape, Object.keys(tokens), 'look.shape')]
        : 'Original',
      tint: colour(file.look?.tint, 'look.tint', '#ffffff'),
      size: amount(file.look?.size, 'look.size', 1, 0.25, 3),
    },
    light: {
      sun: amount(file.light?.sun, 'light.sun', 1, 0, 3),
      fill: amount(file.light?.fill, 'light.fill', 1, 0, 3),
      mist: amount(file.light?.mist, 'light.mist', 1, 0, 10),
    },
    sky: readSky(file.sky),
    // Left out, it's the usual one for the climate.
    ambience:
      file.ambience == null ? null : one(file.ambience, Object.keys(ambience.places), '"ambience"'),
    pickup: file.pickup == null ? null : one(file.pickup, Object.keys(pickupSounds), '"pickup"'),
    track:
      file.music?.track == null
        ? null
        : one(file.music.track, Object.keys(music.tracks), 'music.track'),
    volume: amount(file.music?.volume, 'music.volume', music.volume, 0, 1),
    loop: file.music?.loop !== false,
    groups: Object.keys(groups).length ? groups : undefined,
    bookmarks: each('views', (item, where) => {
      const [ex, ey, ez] = point(item.eye, where + ' "eye"'),
        [x, y, z] = point(item.target, where + ' "target"')
      return { id: item.id, eye: { x: ex, y: ey, z: ez }, target: { x, y, z } }
    }),
  }
  if (problems.length) {
    const error = Error(
      'The world file ' +
        (file.id ?? '') +
        ' has ' +
        problems.length +
        (problems.length === 1 ? ' problem: ' : ' problems: ') +
        problems.slice(0, 6).join('. ') +
        '.',
    )
    error.problems = problems
    throw error
  }
  return draft
}

function readTerrain(item, where, tools) {
  const { body, one, amount, bad, point, claim, colour, effectOf, groupOf } = tools
  const shape = one(item.shape, Object.keys(shapes), where + ' "shape"', 'hill'),
    { name, size, options } = shapes[shape]
  if (item.turn) bad(where, 'can only turn level. Use "yaw", in degrees')
  const o = {
    kind: 'Terrain',
    id: item.id,
    name: typeof item.name === 'string' ? item.name : name,
    group: groupOf(item, where),
    shape,
    ...body({ size, ...item, turn: undefined }, where, 900),
    yaw: amount(item.yaw, where + ' "yaw"', 0),
    color: colour(item.color, where + ' "color"', '#ffffff'),
    sideColor: colour(item.sideColor, where + ' "sideColor"', null),
    effect: effectOf(item, where, false),
    solid: false,
    surface: one(
      item.surface,
      ['ground', ...Object.keys(surfaces)],
      where + ' "surface"',
      options.surface,
    ),
    sides: one(item.sides, ['auto', ...Object.keys(surfaces)], where + ' "sides"', 'auto'),
    float: item.float ?? options.float,
  }
  for (const [key, [min, max]] of Object.entries(limits))
    if (options[key] !== undefined)
      o[key] = amount(item[key], where + ' "' + key + '"', options[key], min, max)
  o.capSurface = one(
    item.capSurface,
    Object.keys(surfaces),
    where + ' "capSurface"',
    options.capSurface,
  )
  o.bumps = amount(item.bumps, where + ' "bumps"', bumpsOf(o), ...bumpy)
  o.seed = amount(item.seed, where + ' "seed"', seedOf(o), ...seeds)
  if (item.strokes !== undefined && !Array.isArray(item.strokes))
    bad(where, '"strokes" must be a list')
  else if (item.strokes?.length)
    o.strokes = item.strokes.map((b, i) => {
      const at = where + ' strokes[' + i + ']',
        [x, z] = b.path === undefined ? point(b.at, at + ' "at"', 2) : []
      claim(b.id, at)
      return {
        id: b.id,
        mode: one(b.mode, strokeModes, at + ' "mode"'),
        ...(b.path === undefined && { x, z, y: amount(b.level, at + ' "level"', 0) }),
        ...readPath(b, at, { point, amount, bad }),
        ...readTip(b, at, { one, amount }),
        radius: amount(b.radius, at + ' "radius"', undefined, 0.1, 200),
        strength: amount(b.strength, at + ' "strength"', 1, -60, 60),
        hardness: amount(b.hardness, at + ' "hardness"', 0, 0, 0.95),
      }
    })
  return o
}

// The same draft, back in file order. Defaults are left out to keep it short.
export function write(draft) {
  const { world, style, light } = draft
  const of = (...kinds) => draft.objects.filter((o) => kinds.includes(o.kind))
  const turn = (o) =>
    o.pitch || o.yaw || o.roll ? [num(o.pitch), num(o.yaw), num(o.roll)] : undefined
  const size = (o) => [num(o.w), num(o.h), num(o.d)]
  const marker = (kind) => {
    const [o] = of(kind)
    return o && { id: o.id, at: xyz(o), yaw: num(o.yaw) || undefined }
  }
  const zone = (o, usual) => ({
    id: o.id,
    name: o.name,
    color: o.color === usual ? undefined : o.color,
    shape: o.shape,
    at: xyz(o),
    size: size(o),
    yaw: num(o.yaw) || undefined,
    points: o.points?.map((p) => p.map(num)),
  })
  const free = (o, usual) => ({
    id: o.id,
    at: xyz(o),
    size: ['w', 'h', 'd'].some((k) => o[k] !== usual[k]) ? size(o) : undefined,
    yaw: num(o.yaw) || undefined,
  })
  const steps = new Map(of('Route step').map((o) => [o.id, o]))
  const pieces = of('Puzzle piece')
  const level = world.type === 'level',
    usual = markers['Route step']
  return {
    format: FORMAT,
    type: level ? 'level' : undefined,
    id: world.id,
    name: world.name,
    code: world.code,
    climate: world.climate,
    rules: level ? undefined : world.rules,
    size: world.size,
    goal: level ? undefined : world.goal,
    ground: {
      height: num(world.ground.height),
      sea: world.ground.sea === null ? null : num(world.ground.sea),
      below: world.ground.below
        ? { kind: world.ground.below.kind, at: num(world.ground.below.at) }
        : undefined,
      open: world.ground.open || undefined,
      surface: world.ground.surface ?? undefined,
      color: world.ground.color ?? undefined,
      effect: world.ground.effect ?? undefined,
    },
    look: {
      shape: tokenCalled(style.shape),
      tint: style.tint === '#ffffff' ? undefined : style.tint,
      size: style.size === 1 ? undefined : num(style.size),
    },
    light: {
      sun: light.sun === 1 ? undefined : light.sun,
      fill: light.fill === 1 ? undefined : light.fill,
      mist: light.mist === 1 ? undefined : light.mist,
    },
    sky: draft.sky && Object.keys(draft.sky).length ? draft.sky : undefined,
    ambience: draft.ambience ?? undefined,
    pickup: draft.pickup ?? undefined,
    music: writeMusic(draft),
    falls:
      level && (world.falls.ground || world.falls.water)
        ? { ground: world.falls.ground || undefined, water: world.falls.water || undefined }
        : undefined,
    player: (level && world.player) || undefined,
    start: marker('Start'),
    portal: marker('Portal'),
    places: draft.pois.map((o) => zone(o)),
    bounds: level ? draft.oob.map((o) => zone(o, '#ff4d4d')) : undefined,
    routes: draft.routes.map((r) => ({
      id: r.id,
      name: r.name,
      skill: r.skill || undefined,
      steps: r.steps.map(({ id, checkpoint, gate, color }) => ({
        ...(steps.has(id) ? free(steps.get(id), usual) : { object: id }),
        checkpoint: checkpoint || undefined,
        gate: !gate || gate === 'auto' ? undefined : gate,
        color: color ?? undefined,
      })),
    })),
    puzzle:
      pieces.length || draft.puzzle.name || draft.puzzle.reward
        ? {
            name: draft.puzzle.name || undefined,
            reward: draft.puzzle.reward,
            pieces: pieces.map((o) => ({ id: o.id, at: xyz(o), hint: o.hint || undefined })),
          }
        : undefined,
    changes: writeChanges(draft),
    collectibles: of('Collectible').map((o) => ({ id: o.id, group: o.group, at: xyz(o) })),
    pickups: of(...pickups).map((o) => ({
      id: o.id,
      kind: o.kind,
      group: o.group,
      at: xyz(o),
      ...Object.fromEntries(flagsFor(o.kind).map((flag) => [flag, o[flag] || undefined])),
    })),
    gear: of('Gear crate').map((o) => ({ id: o.id, item: o.item, at: xyz(o) })),
    platforms: of('Platform').map((o) => {
      const style = platformStyles[o.style]
      return {
        id: o.id,
        style: o.style,
        name: o.name === style.name ? undefined : o.name,
        group: o.group,
        at: xyz(o),
        size: size(o),
        turn: turn(o),
        material: o.material || undefined,
        materials: o.materials,
        sides: (o.material && o.sides) || undefined,
        paint: o.paint === style.paint ? undefined : o.paint,
        color: o.color === (style.tint ? plainTint(o.material) : '#ffffff') ? undefined : o.color,
        sideColor: o.sideColor ?? undefined,
        effect: o.effect ?? undefined,
        form: trimForm(style.type, o.form),
        guides: o.guides === 'None' ? undefined : o.guides,
        ink: o.guides === 'None' ? undefined : o.ink,
        arrows: o.arrows?.length
          ? o.arrows.map((a) => ({
              at: [num(a.x), num(a.z)],
              angle: num(a.angle),
              size: a.size === 1 ? undefined : a.size,
              count: a.count === 1 ? undefined : a.count,
              color: a.color === '#ffba34' ? undefined : a.color,
            }))
          : undefined,
      }
    }),
    props: of('Prop').map((o) => ({
      id: o.id,
      style: o.style,
      name: o.name === propStyles[o.style].name ? undefined : o.name,
      group: o.group,
      at: xyz(o),
      size: size(o),
      turn: turn(o),
      solid: o.solid === !!propStyles[o.style].solid ? undefined : o.solid,
      repeat: o.repeat || undefined,
      material: o.material || undefined,
      materials: o.materials,
      sides: (o.material && o.sides) || undefined,
      color: o.color === '#ffffff' ? undefined : o.color,
      sideColor: o.sideColor ?? undefined,
      effect: o.effect ?? undefined,
      form: trimForm(propStyles[o.style].type, o.form),
    })),
    terrain: of('Terrain').map((o) => writeTerrain(o, { xyz, size, turn, num })),
    pieces: of('Land').map((o) => writePiece(o, { xyz, size, turn, num })),
    land: writeLand(draft.land, num),
    strokes: draft.brushes.map((b) => ({
      id: b.id,
      mode: b.mode,
      at: b.path ? undefined : xyz(b),
      ...writePath(b, num),
      radius: num(b.radius),
      strength: num(b.strength),
      hardness: num(b.hardness) || undefined,
      ...writeTip(b, num),
    })),
    dug: draft.volumes.map((o) => ({
      id: o.id,
      mode: o.mode,
      at: o.path ? undefined : xyz(o),
      path: o.path?.map((p) => p.map(num)),
      radius: num(o.radius),
      strength: o.path && num(o.strength),
      hardness: (o.path && num(o.hardness)) || undefined,
      on: o.on,
      from: o.from?.map(num),
      ...writeTip(o, num),
    })),
    pools: draft.pools.map((p) => ({
      id: p.id,
      kind: p.kind,
      at: xyz(p),
      bed: p.bed === undefined ? undefined : num(p.bed),
      carve: p.carve,
    })),
    paths: draft.paths
      .filter((p) => !p.hidden)
      .map((p) => ({
        id: p.id,
        name: p.name,
        style: p.style,
        width: num(p.width),
        points: p.points.map((v) => [num(v.x), num(v.z)]),
      })),
    groups: groupNames(draft),
    views: draft.bookmarks.map((b) => ({ id: b.id, eye: xyz(b.eye), target: xyz(b.target) })),
  }
}

// Changes to parts that weren't built are kept, in case they come back.
function writeChanges({ changes = [], edits }) {
  const made = Object.values(edits ?? {}).map((o) => o.change)
  return [...changes, ...made]
    .filter((c) => c && (c.to || c.scale || c.turn || c.removed))
    .sort((a, b) => (a.part < b.part ? -1 : 1))
    .map(({ part, to, scale, turn, removed }) =>
      removed
        ? { part, removed }
        : {
            part,
            to: to?.map(num),
            scale: scale?.map((n) => +n.toFixed(5)),
            turn: turn?.map(num),
          },
    )
}

// Only for groups that still have something in them.
function groupNames({ groups = {}, objects }) {
  const used = new Set(objects.map((o) => o.group)),
    kept = Object.entries(groups).filter(([id]) => used.has(id))
  return kept.length ? Object.fromEntries(kept) : undefined
}

function writeTerrain(o, { xyz, size }) {
  const { name, options } = shapes[o.shape],
    item = {
      id: o.id,
      shape: o.shape,
      name: o.name === name ? undefined : o.name,
      group: o.group,
      at: xyz(o),
      size: size(o),
      yaw: num(o.yaw) || undefined,
    }
  for (const [key, usual] of Object.entries(options)) {
    const value = typeof o[key] === 'number' ? num(o[key]) : o[key]
    item[key] = value === usual ? undefined : value
  }
  if (o.color !== '#ffffff') item.color = o.color
  if (o.sideColor) item.sideColor = o.sideColor
  if (o.effect) item.effect = o.effect
  // Without these, bumps follow the outline and the pattern follows the id.
  if (bumpsOf(o) !== (o.rough ?? 0)) item.bumps = num(o.bumps)
  if (seedOf(o) !== seedOf({ id: o.id })) item.seed = num(o.seed)
  if (o.strokes?.length)
    item.strokes = o.strokes.map((b) => ({
      id: b.id,
      mode: b.mode,
      at: b.path ? undefined : [num(b.x), num(b.z)],
      level: !b.path && ['Flatten', 'Plateau'].includes(b.mode) ? num(b.y) : undefined,
      ...writePath(b, num),
      radius: num(b.radius),
      strength: num(b.strength),
      hardness: num(b.hardness) || undefined,
      ...writeTip(b, num),
    }))
  return item
}

// One item on each line, so a change to one object is a change to one line.
const inline = (value) => {
  if (Array.isArray(value)) return '[' + value.map(inline).join(', ') + ']'
  if (value && typeof value === 'object') {
    const parts = Object.entries(value).filter(([, v]) => v !== undefined)
    return parts.length
      ? '{ ' + parts.map(([k, v]) => JSON.stringify(k) + ': ' + inline(v)).join(', ') + ' }'
      : '{}'
  }
  return JSON.stringify(value)
}
const isList = (v) => Array.isArray(v) && v.some((item) => item && typeof item === 'object')
function block(value, indent) {
  const pad = ' '.repeat(indent)
  if (isList(value))
    return (
      '[\n' +
      value
        .map(
          (item) =>
            pad +
            '  ' +
            (item.strokes || item.steps?.length > 2 ? block(item, indent + 2) : inline(item)),
        )
        .join(',\n') +
      '\n' +
      pad +
      ']'
    )
  if (value && !Array.isArray(value) && Object.values(value).some(isList))
    return (
      '{\n' +
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => pad + '  ' + JSON.stringify(k) + ': ' + block(v, indent + 2))
        .join(',\n') +
      '\n' +
      pad +
      '}'
    )
  return inline(value)
}
export function print(file) {
  const empty = (v) =>
    v === undefined ||
    (Array.isArray(v) && !v.length) ||
    (v &&
      typeof v === 'object' &&
      !Array.isArray(v) &&
      Object.values(v).every((n) => n === undefined))
  return (
    '{\n' +
    Object.entries(file)
      .filter(([, v]) => !empty(v))
      .map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + block(v, 2))
      .join(',\n') +
    '\n}\n'
  )
}
