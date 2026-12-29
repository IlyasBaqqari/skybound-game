import { types } from '../../worlds/format/generic.js'
import { items } from '../../player/equipment.js'
import { gateStyles } from '../../worlds/format/gates.js'
import { guides, pathStyles, pickups, slug } from '../../worlds/format/format.js'
import { oldShapes, pieceShapes } from '../../worlds/format/land-pieces.js'
import { paints, platformStyles, propStyles } from '../../worlds/format/styles.js'
import { effects, surfaces } from '../../worlds/format/surfaces.js'
import { variant } from '../assets.js'
import { landGroups } from '../land-groups.js'
import { applyPreset, blank, startersOf } from '../piece-presets.js'

// A place to try new assets in: one of everything Studio has, in rows, on plain concrete. It is
// made from the lists the game and Studio use themselves, so a new style, material, effect,
// shape or setting turns up here without adding it.
const GROUND = 14
const rad = Math.PI / 180

// ---- What goes in the rows
const platform = (style, more) => ({ ...variant('Platform', style), ...more })
const prop = (style, more) => ({ ...variant('Prop', style), ...more })
const land = (shape, more) => ({ ...variant('Land', shape), ...more })
const ready = (preset, name = preset.name) => ({
  ...applyPreset(
    variant(preset.type === 'platform' ? 'Platform' : 'Prop', preset.style),
    preset,
    true,
  ),
  name,
})
// The blank piece of a type, the ready-made ones, then any choice none of those shows.
function kindsOf(type) {
  const { name, fields } = types[type],
    starters = startersOf(type),
    first = ready(blank(type), 'Custom ' + name.toLowerCase()),
    rest = []
  for (const [key, field] of Object.entries(fields)) {
    const all = field.options
      ? Object.entries(field.options)
      : field.flag
        ? [[true, field.name]]
        : []
    for (const [value, label] of all)
      if (value !== field.usual && !starters.some((p) => p.form[key] === value))
        rest.push({
          ...ready(blank(type)),
          name: name + ', ' + label.toLowerCase(),
          form: { [key]: value },
        })
  }
  return [first, ...starters.map((p) => ready(p)), ...rest]
}
const originals = (group) =>
  Object.entries(propStyles)
    .filter(([, s]) => !s.type && s.group === group)
    .map(([id]) => prop(id))
const rowsOf = (styles) => [...Map.groupBy(styles, ([, s]) => s.group).values()]

function platformRows() {
  // A finish gate only belongs in a level.
  const own = Object.entries(platformStyles).filter(([, s]) => !s.type && s.only !== 'level')
  return [...rowsOf(own).map((list) => list.map(([id]) => platform(id))), kindsOf('platform')]
}
// The colours painted pieces come in, apart from the one already among the platforms.
const paintRows = () =>
  Object.entries(platformStyles)
    .filter(([, s]) => s.paint !== undefined)
    .map(([id, s]) =>
      (s.paints ?? paints)
        .map((_, paint) => platform(id, { paint, name: s.name + ' ' + (paint + 1) }))
        .filter((o) => o.paint !== s.paint),
    )
const natureRows = () => [
  originals('Trees'),
  kindsOf('tree'),
  [...originals('Shrubs and flowers'), ...kindsOf('plant')],
  [...originals('Cacti'), ...kindsOf('cactus')],
  [...originals('Boulders and crystals'), ...kindsOf('rock'), ...kindsOf('crystal')],
]
const builtRows = () => {
  const shown = ['Trees', 'Shrubs and flowers', 'Cacti', 'Boulders and crystals'],
    rest = Object.entries(propStyles).filter(([, s]) => !s.type && !shown.includes(s.group)),
    natural = ['platform', 'tree', 'plant', 'cactus', 'rock', 'crystal']
  return [
    ...Object.keys(types)
      .filter((type) => !natural.includes(type))
      .map(kindsOf),
    ...rowsOf(rest).map((list) => list.map(([id]) => prop(id))),
  ]
}
// Every material down, every effect across.
const materialRows = () =>
  Object.entries(surfaces).map(([id, { name }]) =>
    Object.entries(effects).map(([effect, { name: finish }], i) => ({
      ...variant('Platform', 'block', id),
      name: i ? name + ', ' + finish.toLowerCase() : name,
      effect: i ? effect : null,
      w: 3,
      h: 3,
      d: 3,
    })),
  )
const markedRows = () => [
  guides.map((mark) =>
    platform('block', {
      name: mark === 'None' ? 'Arrows' : 'Guides, ' + mark.toLowerCase(),
      guides: mark,
      arrows:
        mark === 'None' ? [{ x: 0, z: 0, angle: 0, size: 1, count: 3, color: '#ffba34' }] : [],
      ...(mark === 'Wall run' ? { w: 3, h: 9, d: 16 } : { w: 8, h: 1.4, d: 10 }),
    }),
  ),
]
// Slopes, ledges, gaps and walls, each a little harder than the last.
function moveRows() {
  const block = (name, w, h, d, more) => ({
      ...variant('Platform', 'block', 'metal'),
      name,
      w,
      h,
      d,
      ...more,
    }),
    slope = (angle) => {
      const long = 18,
        [s, c] = [Math.sin(angle * rad), Math.cos(angle * rad)]
      return block('Slope, ' + angle + '°', 8, 1, long, {
        pitch: -angle,
        lift: (s * long) / 2 - c,
        // How much room it takes, which is less the steeper it is.
        room: [8, c * long + s],
      })
    }
  return [
    [10, 20, 30, 35, 40, 45].map(slope),
    [50, 55, 60, 70, 80].map(slope),
    [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8].map((h) => block('Ledge, ' + h + ' m', 6, h, 6)),
    // The gap before each deck is in its name.
    [0, 3, 4, 5, 6, 8, 10, 12].map((gap) =>
      block(gap ? 'Gap, ' + gap + ' m' : 'Gaps start here', 5, 3, 6, { gap }),
    ),
    [3, 4, 5, 6].map((gap, i) =>
      block('Wall, ' + gap + ' m apart', 1.5, 12, 18, { gap: i ? gap : 0 }),
    ),
    [1.2, 1.6, 2, 2.5, 3].map((high) => block('Low roof, ' + high + ' m', 6, 1, 8, { lift: high })),
  ]
}

// ---- Land
const natural = Object.keys(surfaces).filter((id) => surfaces[id].natural)
function landRows() {
  const plain = Object.keys(pieceShapes).filter(
      (id) => !pieceShapes[id].options.hollow && !oldShapes.includes(id),
    ),
    shape = (id, more) => land(id, { lift: id === 'island' ? 16 : 0, ...more }),
    peak = (name, more) => shape('cone', { name, ...more })
  return [
    plain.map((id, i) => shape(id, { surface: natural[i % natural.length] })),
    [
      peak('Smooth', { bumps: 0, sharp: 0 }),
      peak('Sharp', { bumps: 0, sharp: 1 }),
      peak('Weathered', { bumps: 1 }),
      peak('Cliffs', { bumps: 0.5, cliffs: 1 }),
      peak('Leaning', { leanX: 9 }),
      peak('Pulled about', {
        points: [
          [0.2, 1, 0.05, 0.1, 0.35, 0, 0.3],
          [-0.25, 1, 0.1, -0.05, -0.3, 0.05, 0.3],
        ],
      }),
    ],
    [
      peak('Raised ground', { raised: true, lift: 8 }),
      shape('island', { name: 'Flat bottom', flat: 1 }),
      shape('island', { name: 'Leaning bottom', tipX: 9 }),
      shape('island', { name: 'Icy bottom', surface: 'snow', lowSurface: 'ice', lowBumps: 1 }),
      peak('Two surfaces', { surface: 'snow', sides: 'basalt' }),
      peak('Own colours', { color: '#6d5fa8', sideColor: '#43366f', effect: 'metallic' }),
    ],
  ]
}
// Hollows need land to be cut from. Each has its own hill, except those open to the sky.
const hollows = () => [
  [
    land('mound', { name: 'Cave hill', w: 52, h: 20, d: 44, surface: 'rock' }),
    land('cave', { w: 22, h: 9, d: 18 }),
    land('passage', { name: 'Way in', d: 30, at: [0, 16] }),
  ],
  [
    land('mound', { name: 'Passage hill', w: 44, h: 15, d: 38, surface: 'sandstone' }),
    land('passage', { d: 60 }),
  ],
  ...[null, 'Water', 'Lava'].map((liquid) => [
    land('mesa', { name: (liquid ?? 'Empty') + ' bank', w: 38, h: 6, d: 34, surface: 'stone' }),
    land('pool', { name: liquid ?? 'Empty basin', liquid, lift: 1.6 }),
  ]),
]

// ---- Laying it out
// Rows run left to right from the near edge, which is the one closest to the start. A long
// one carries on behind itself.
function room({ x, z, width, back = -1, gap = 4 }, rows) {
  const objects = []
  let edge = z
  for (const row of rows) {
    let line = [],
      used = 0
    const close = () => {
      if (!line.length) return
      const deep = Math.max(...line.map((o) => o.room[1]))
      let left = x - used / 2
      for (const {
        room: [wide],
        gap: own,
        lift = 0,
        ...o
      } of line) {
        left += own
        objects.push({ ...o, x: left + wide / 2, y: GROUND + lift, z: edge + (back * deep) / 2 })
        left += wide
      }
      edge += back * (deep + gap)
      line = []
      used = 0
    }
    for (const o of row) {
      const own = [...(o.room ?? [o.w, o.d])]
      if (used && used + own[0] > width) close()
      const between = line.length ? (o.gap ?? gap) : 0
      line.push({ ...o, room: own, gap: between })
      used += between + own[0]
    }
    close()
  }
  return { objects, x, z: (z + edge) / 2, width, depth: Math.abs(edge - z) }
}

// A ring of ground, one plot for each surface, around everything else.
function plots() {
  const all = Object.entries(surfaces),
    [x, z] = [290, 232],
    around = 4 * (x + z)
  return all.map(([id, { name }], i) => {
    let along = (around * (i + 0.5)) / all.length,
      at = [0, 0]
    for (const [from, to] of [
      [
        [-x, -z],
        [x, -z],
      ],
      [
        [x, -z],
        [x, z],
      ],
      [
        [x, z],
        [-x, z],
      ],
      [
        [-x, z],
        [-x, -z],
      ],
    ]) {
      const long = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1])
      if (along >= 0 && along < long) at = from.map((v, k) => v + ((to[k] - v) * along) / long)
      along -= long
    }
    return land('mesa', {
      name: name + ' ground',
      surface: id,
      x: at[0],
      y: GROUND,
      z: at[1],
      w: 60,
      h: 1.2,
      d: 60,
      bumps: 0,
      cliffs: 0,
      sharp: 1,
      spread: 4,
    })
  })
}
// How big things are, beside the open space in the middle.
function rulers() {
  const block = (name, x, z, w, h, d, color) => ({
    ...platform('block', { name, w, h, d, color }),
    x,
    y: GROUND,
    z,
  })
  return [
    ...[1, 2, 4, 8].map((h, i) =>
      block(h + ' m tall', -40 + i * 3, -30, 1.5, h, 1.5, i % 2 ? '#ff7628' : '#fff3cd'),
    ),
    ...Array.from({ length: 10 }, (_, i) =>
      block(
        i * 2 + ' to ' + (i * 2 + 2) + ' m',
        -21 + i * 2,
        -30,
        2,
        0.1,
        1,
        i % 2 ? '#ff7628' : '#fff3cd',
      ),
    ),
  ]
}
// The file to start from and the pieces to put in it.
export function testWorld() {
  const west = -165,
    east = 165,
    rooms = [
      ['Platforms', '#ff8744', room({ x: 0, z: -44, width: 150 }, platformRows())],
      ['Nature', '#7fcf5a', room({ x: west, z: 0, width: 140 }, natureRows())],
      ['Buildings', '#ffd457', room({ x: east, z: 0, width: 140 }, builtRows())],
      ['Colours', '#51caff', room({ x: west, z: -78, width: 140 }, paintRows())],
      [
        'Materials',
        '#c899ff',
        room({ x: west, z: 30, width: 60, back: 1, gap: 3 }, materialRows()),
      ],
      ['Movement', '#ff6f91', room({ x: east, z: 30, width: 140, back: 1 }, moveRows())],
      ['Markings', '#ffbb44', room({ x: 0, z: 64, width: 100, back: 1 }, markedRows())],
      ['Land', '#a3ed22', room({ x: 0, z: 300, width: 330, back: 1, gap: 14 }, landRows())],
    ],
    // Pieces of land join others in their group, so everything apart has one of its own.
    joined = [
      ...hollows().map((list, i) => [list, 400, -160 + i * 72]),
      ...landGroups.map(({ load }, i) => [load().pieces, -165 + i * 165, -376]),
    ].flatMap(([list, x, z], i) =>
      list.map(({ at = [0, 0], lift = 0, ...o }) => ({
        ...o,
        x: x + (o.x ?? at[0]),
        y: GROUND + lift,
        z: z + (o.z ?? at[1]),
        surface:
          o.surface === 'ground' && !pieceShapes[o.shape].options.hollow ? 'grass' : o.surface,
        group: 'joined-' + (i + 1),
      })),
    ),
    gates = Object.keys(gateStyles)
  const file = {
    format: 1,
    climate: 'highland',
    rules: 'checkpoint',
    size: 'large',
    goal: 3,
    ground: { height: GROUND, sea: null, surface: 'concrete', color: '#b3bac9' },
    // Little haze, so the far side can be seen from the start.
    light: { mist: 0.3 },
    start: { id: 'start', at: [0, GROUND, 18] },
    portal: { id: 'portal', at: [40, GROUND, 8], yaw: -90 },
    places: [
      { name: 'Workbench', color: '#50efe1', x: 0, z: 0, width: 110, depth: 76 },
      ...rooms.map(([name, color, { x, z, width, depth }]) => ({
        name,
        color,
        x,
        z,
        width,
        depth,
      })),
      { name: 'Hollows', color: '#c98d5a', x: 400, z: -16, width: 76, depth: 360 },
      { name: 'Mountains', color: '#8fb3ff', x: 0, z: -376, width: 480, depth: 180 },
    ].map(({ name, color, x, z, width, depth }) => ({
      id: 'place-' + slug(name),
      name,
      color,
      shape: 'box',
      at: [x, GROUND - 2, z],
      size: [width + 8, 90, depth + 6],
    })),
    routes: [
      {
        id: 'route-gates',
        name: 'Every gate',
        skill: 'Run through each kind of gate',
        steps: gates.map((gate, i) => ({
          id: 'gate-' + gate,
          at: [(i - (gates.length - 1) / 2) * 12, GROUND, 50],
          size: [6, 5, 6],
          yaw: 90,
          gate: gate === 'auto' ? undefined : gate,
          checkpoint: gate === 'arch' || undefined,
        })),
      },
    ],
    puzzle: {
      name: 'Test puzzle',
      reward: null,
      pieces: [0, 1, 2, 3].map((i) => ({ id: 'piece-' + (i + 1), at: [12 + i * 4, GROUND, 28] })),
    },
    gear: Object.keys(items).map((item, i) => ({ id: item, item, at: [32 + i * 4, GROUND, 28] })),
    pickups: pickups.map((kind, i) => ({
      id: slug(kind) + '-1',
      kind,
      at: [-12 - i * 4, GROUND, 28],
    })),
    collectibles: [
      [0, 26],
      ...rooms.map(([, , { x, z, depth }]) => [x, z + (Math.sign(-z) * depth) / 2 + Math.sign(-z)]),
    ].map(([x, z], i) => ({ id: 'ring-' + (i + 1), at: [x, GROUND, z] })),
    paths: pathStyles.map((style, i) => ({
      id: 'path-' + slug(style),
      name: style,
      style,
      width: 5,
      points: [
        [-40 + i * 16, 96],
        [-34 + i * 16, 120],
        [-40 + i * 16, 146],
      ],
    })),
  }
  const used = new Set(),
    objects = [
      ...rulers(),
      ...rooms.flatMap(([, , { objects }]) => objects),
      ...plots(),
      ...joined,
    ].map((o) => {
      let id = slug(o.name)
      for (let n = 2; used.has(id); n++) id = slug(o.name) + '-' + n
      used.add(id)
      const { pitch = 0, yaw = 0, roll = 0 } = o,
        whole = { ...o, id, pitch, yaw, roll }
      if (o.kind === 'Land') whole.group ??= 'alone-' + id
      return whole
    })
  return { file, objects }
}
