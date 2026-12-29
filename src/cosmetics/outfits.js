import * as T from 'three'
import progression from '../worlds/progression.json'
import { createCloth } from './cloth.js'
import { createMotion } from './motion.js'
import { aviator, trailblazer } from './designs/highland.js'
import { diver, islander, macaw } from './designs/isles.js'
import { duneScout, guardian } from './designs/rift.js'
import { deepCurrent, fox, knight, rebel, ronin, stardust } from './designs/trials.js'
import { cut, designs } from './designs/all.js'
import { bones, pivots } from './sculpt.js'

// Each runner owns its materials. No tint changes reach the scenery.
// Where each world's outfits start in the list. The master outfits come last.
export const outfitStarts = [0, 5, 10, 19]
export const outfits = [
  {
    name: 'Trailblazer',
    accent: '#ff833d',
    shell: 0xff570d,
    trim: 0xff7217,
    base: 0x172942,
    plate: 0xf6f7fc,
    light: 0x28ffd2,
  },
  {
    name: 'Seafoam',
    accent: '#40eed4',
    shell: 0x00baa7,
    trim: 0x7afbe2,
    base: 0x123858,
    plate: 0xf1fffa,
    light: 0xc6ff41,
  },
  {
    name: 'Wildberry',
    accent: '#ff65bd',
    shell: 0xec2481,
    trim: 0xff75b6,
    base: 0x391767,
    plate: 0xe1bfff,
    light: 0xffda55,
  },
  {
    name: 'Nightglide',
    accent: '#79caff',
    shell: 0x253269,
    trim: 0x625bff,
    base: 0x101632,
    plate: 0x92b6ff,
    light: 0x19faff,
  },
  {
    name: 'Solar Crown',
    accent: '#ffcf55',
    shell: 0xfff6db,
    trim: 0xffac19,
    base: 0x212039,
    plate: 0xffb524,
    light: 0x46ffec,
  },
  {
    name: 'Dune Scout',
    accent: '#ffb560',
    shell: 0xd9a46e,
    trim: 0x147a83,
    base: 0x3d2835,
    plate: 0xffe6bf,
    light: 0x93ffe3,
  },
  {
    name: 'Hibiscus',
    accent: '#ff7159',
    shell: 0xc62245,
    trim: 0xff843d,
    base: 0x4f153c,
    plate: 0xffc982,
    light: 0xffff86,
  },
  {
    name: 'Blue Lotus',
    accent: '#65c2ff',
    shell: 0x2a52aa,
    trim: 0x2fe9ef,
    base: 0x1b1c51,
    plate: 0xf7f2ff,
    light: 0xfcaaff,
  },
  {
    name: 'Scarab',
    accent: '#60ffca',
    shell: 0x07645e,
    trim: 0x17c698,
    base: 0x122139,
    plate: 0xffb842,
    light: 0x85ffca,
  },
  {
    name: 'Eclipse',
    accent: '#da8eff',
    shell: 0x391757,
    trim: 0x9134ef,
    base: 0x180e31,
    plate: 0xffbd52,
    light: 0xfe8aff,
  },
  {
    name: 'Island Skipper',
    accent: '#27f6db',
    shell: 0x00a6a9,
    trim: 0xff7b32,
    base: 0x132948,
    plate: 0xfff6d5,
    light: 0xfff392,
  },
  {
    name: 'Guava',
    accent: '#ff7892',
    shell: 0xf44561,
    trim: 0x98eb52,
    base: 0x62214b,
    plate: 0xffedb9,
    light: 0xd9ff58,
  },
  {
    name: 'Marlin',
    accent: '#50baff',
    shell: 0x2c42bb,
    trim: 0x34e7ff,
    base: 0x101b4a,
    plate: 0xfcfcff,
    light: 0xffaf52,
  },
  {
    name: 'Reef Diver',
    accent: '#ffb452',
    shell: 0xdc6c1f,
    trim: 0x96402c,
    base: 0x183255,
    plate: 0xffdd73,
    light: 0x53fdf0,
  },
  {
    name: 'Manta',
    accent: '#8da3ff',
    shell: 0x384176,
    trim: 0x6873f7,
    base: 0x171935,
    plate: 0xd6fbff,
    light: 0x83feab,
  },
  {
    name: 'Lionfish',
    accent: '#ff7972',
    shell: 0xb72b3f,
    trim: 0xf75823,
    base: 0x4a1329,
    plate: 0xffefd1,
    light: 0xffc249,
  },
  {
    name: 'Firebird',
    accent: '#ff7034',
    shell: 0x8b142f,
    trim: 0xff6321,
    base: 0x331333,
    plate: 0xffc444,
    light: 0xffeb8b,
  },
  {
    name: 'Storm Macaw',
    accent: '#45e3ff',
    shell: 0x24227b,
    trim: 0x197aff,
    base: 0x111238,
    plate: 0x2effc2,
    light: 0xd9fffb,
  },
  {
    name: 'Sol Invictus',
    accent: '#ffda72',
    shell: 0xfff4dc,
    trim: 0xff672d,
    base: 0x341e50,
    plate: 0xffb01f,
    light: 0xff51ae,
  },
  {
    name: 'Street Rebel',
    accent: '#ff4696',
    shell: 0x322343,
    trim: 0xff247a,
    base: 0x101527,
    plate: 0xfaded1,
    light: 0x6cffee,
  },
  {
    name: 'Iron Knight',
    accent: '#ffd064',
    shell: 0x859ac9,
    trim: 0xaf2049,
    base: 0x192440,
    plate: 0xffc155,
    light: 0x8cffff,
  },
  {
    name: 'Stardust',
    accent: '#90f5ff',
    shell: 0xe8eaff,
    trim: 0x8476fd,
    base: 0x221946,
    plate: 0x36dfe5,
    light: 0xff99bb,
  },
  {
    name: 'Neon Fox',
    accent: '#ff7a32',
    shell: 0xf43b1d,
    trim: 0xff871b,
    base: 0x211840,
    plate: 0xfff0cb,
    light: 0x2bfde9,
  },
  {
    name: 'Deep Current',
    accent: '#49fdda',
    shell: 0x156999,
    trim: 0xff9d35,
    base: 0x112440,
    plate: 0x6fffe2,
    light: 0x69faff,
  },
  {
    name: 'Void Ronin',
    accent: '#50fff4',
    shell: 0x262451,
    trim: 0xff1565,
    base: 0x10132c,
    plate: 0xd2dfff,
    light: 0x10ebfa,
  },
]
// How many collectibles each one costs. Those not listed there cost nothing.
const rewards = Object.assign({}, ...progression.worlds.map((world) => world.rewards))
for (const outfit of outfits) outfit.cost = rewards[outfit.name] ?? 0
// What each design is made of. Anything not listed keeps its usual finish.
const fabrics = new Map([
  [trailblazer, { shell: 'nylon', helm: 'paint', trim: 'nylon', plate: 'rubber', pack: 'canvas' }],
  [aviator, { shell: 'paint', helm: 'paint', trim: 'paint', plate: 'paint', base: 'rubber' }],
  [duneScout, { shell: 'canvas', helm: 'satin', trim: 'wool', plate: 'canvas', pack: 'leather' }],
  [guardian, { shell: 'enamel', helm: 'enamel', trim: 'enamel', plate: 'gold' }],
  [islander, { shell: 'nylon', helm: 'paint', trim: 'nylon', plate: 'canvas', pack: 'canvas' }],
  [diver, { shell: 'rubber', helm: 'brass', trim: 'rubber', plate: 'brass', base: 'satin' }],
  [macaw, { shell: 'feather', helm: 'satin', trim: 'feather', plate: 'feather' }],
  [rebel, { shell: 'leather', helm: 'paint', trim: 'paint', plate: 'steel' }],
  [knight, { shell: 'steel', helm: 'steel', trim: 'wool', plate: 'gold' }],
  [stardust, { shell: 'nylon', helm: 'paint', trim: 'satin', plate: 'paint' }],
  [fox, { shell: 'wool', helm: 'satin', trim: 'feather', plate: 'wool' }],
  [deepCurrent, { shell: 'rubber', helm: 'paint', trim: 'satin', plate: 'satin' }],
  [ronin, { shell: 'enamel', helm: 'enamel', trim: 'wool', plate: 'satin' }],
])
// What the runner does while standing about. See idles.js.
const habits = new Map([
  [trailblazer, 'loosen'],
  [aviator, 'scout'],
  [duneScout, 'dust'],
  [guardian, 'guard'],
  [islander, 'sway'],
  [diver, 'breathe'],
  [macaw, 'perch'],
  [rebel, 'groove'],
  [knight, 'salute'],
  [stardust, 'float'],
  [fox, 'listen'],
  [deepCurrent, 'current'],
  [ronin, 'stance'],
])
// The two completion suits, and the dark-shelled divers.
const swaps = {
  4: { trim: 'gold', plate: 'gold' },
  14: { helm: 'paint', plate: 'steel' },
  15: { helm: 'paint', plate: 'satin' },
  18: { plate: 'gold' },
}

// Outfits are cut the first time they're worn, or ahead of time in the background, then
// kept. See cutting.js.
const kept = new Map()
export const isCut = (index) => kept.has(index)
export function keep(index, geometry) {
  if (!kept.has(index)) kept.set(index, geometry)
}
function geometry(index) {
  if (!kept.has(index)) keep(index, cut(index))
  return kept.get(index)
}

// Dress a runner, or a copy of one, in an outfit's shapes.
export function showDesign(root, index) {
  root.traverse((part) => {
    if (part.isSkinnedMesh) part.geometry = geometry(index)
  })
}

export function makeRunner() {
  const body = new T.Group(),
    limbs = [],
    { material, wind, stride, dye, face, light, soak } = createCloth()
  // Flight gear borrows these, so its cloth matches the outfit.
  const paint = { cloth: material },
    dyes = ['shell', 'trim', 'base', 'plate', 'light', 'glass', 'pack', 'ear']
  for (const role of dyes) paint[role] = new T.MeshStandardMaterial({ roughness: 0.8 })

  // The body holds the poses that play sets. Inside it, the rig adds everything that
  // makes those poses move like something with weight. Each limb works the same way.
  const rig = new T.Group(),
    joints = {}
  body.add(rig)
  function joint(name, parent) {
    const group = new T.Group(),
      at = pivots[name],
      from = parent.userData.pivot ?? [0, 0, 0]
    group.name = name.replace(/-?1$/, '')
    group.position.set(...at.map((v, i) => v - from[i]))
    group.userData.pivot = at
    parent.add(group)
    joints[name] = group
    return group
  }
  const chest = joint('torso', rig),
    head = joint('head', chest),
    charm = joint('charm', head),
    orb = joint('orb', charm)
  // Flight gear is worn on the chest, drawn from the feet up like the body.
  const back = new T.Group()
  back.position.set(...pivots.torso.map((v) => -v))
  chest.add(back)
  for (const k of [-1, 1]) {
    const pose = (name, parent) => {
      const group = new T.Group(),
        from = parent.userData.pivot ?? [0, 0, 0]
      group.position.set(...pivots[name].map((v, i) => v - from[i]))
      group.userData.pivot = pivots[name]
      parent.add(group)
      return group
    }
    const leg = pose('leg' + k, rig),
      arm = pose('arm' + k, chest)
    const thigh = joint('leg' + k, leg),
      upper = joint('arm' + k, arm)
    const shin = joint('shin' + k, thigh),
      fore = joint('fore' + k, upper),
      foot = joint('foot' + k, shin)
    limbs.push({ leg, arm, thigh, upper, shin, fore, foot, k })
  }
  // One skin over every joint, drawn in the resting pose and in a single call.
  const suit = new T.SkinnedMesh(new T.BufferGeometry(), material)
  suit.frustumCulled = false
  body.add(suit)
  suit.bind(
    new T.Skeleton(
      bones.map((name) => joints[name]),
      bones.map((name) => new T.Matrix4().makeTranslation(...pivots[name].map((v) => -v))),
    ),
    new T.Matrix4(),
  )

  function wear(index) {
    const look = outfits[index]
    const colors = {
      ...look,
      helm: look.shell,
      joint: new T.Color(look.base).multiplyScalar(0.62).addScalar(0.006),
      glass: index ? 0x0c1226 : 0x101a2c,
      pack: index ? look.trim : 0x36435b,
      ear: index ? look.trim : 0xff8b2f,
      sole: 0x23252e,
      steel: 0xa9b4c4,
    }
    if (index >= 5 && index < 8) colors.pack = 0x7a4a30
    const cloth = { ...fabrics.get(designs[index]), ...swaps[index] }
    for (const role of dyes) {
      const mat = paint[role]
      mat.color.set(colors[role])
      const gold = cloth[role] === 'gold' || cloth[role] === 'brass'
      mat.emissive.copy(mat.color).multiplyScalar(role === 'light' ? 0.85 : gold ? 0.12 : 0)
      mat.metalness = gold ? 0.45 : 0
      mat.roughness = gold ? 0.34 : role === 'glass' ? 0.1 : 0.7
    }
    for (const role in colors) if (role !== 'name') colors[role] = new T.Color(colors[role])
    dye(colors, cloth)
    showDesign(body, index)
    pose.habit = habits.get(designs[index])
    pose.orbit = suit.geometry.userData.orbit
    face.draw(suit.geometry.userData.eyes)
  }

  // Filled in by the poses in play. See poses.js.
  const pose = { kind: '', knees: null, elbows: null, spin: 0, twist: 0, coil: 0 }
  const articulate = createMotion({
    body,
    rig,
    chest,
    head,
    charm,
    orb,
    eyes: face,
    limbs,
    wind,
    stride,
    pose,
  })
  wear(0)
  return {
    body,
    rig,
    trunk: chest,
    chest: back,
    limbs,
    head,
    wear,
    paint,
    articulate,
    material,
    pose,
    light,
    soak,
    suit,
  }
}
