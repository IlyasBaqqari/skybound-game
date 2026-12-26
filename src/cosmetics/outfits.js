import * as T from 'three'
import { createCloth } from './cloth.js'
import { aviator, trailblazer } from './designs/highland.js'
import { diver, islander, macaw } from './designs/isles.js'
import { duneScout, guardian } from './designs/rift.js'
import { deepCurrent, fox, knight, rebel, ronin, stardust } from './designs/trials.js'
import { pivots, sculptor } from './sculpt.js'

// Each runner owns its materials. No tint changes reach the scenery.
export const outfits = [
  {
    name: 'Trailblazer',
    cost: 0,
    accent: '#ff833d',
    shell: 0xf0592b,
    trim: 0xf7b23b,
    base: 0x21394a,
    plate: 0xf7ecd6,
    light: 0x28ffd2,
  },
  {
    name: 'Seafoam',
    cost: 30,
    accent: '#40eed4',
    shell: 0x00baa7,
    trim: 0x7afbe2,
    base: 0x123858,
    plate: 0xf1fffa,
    light: 0xc6ff41,
  },
  {
    name: 'Wildberry',
    cost: 80,
    accent: '#ff65bd',
    shell: 0xec2481,
    trim: 0xff75b6,
    base: 0x391767,
    plate: 0xe1bfff,
    light: 0xffda55,
  },
  {
    name: 'Nightglide',
    cost: 150,
    accent: '#79caff',
    shell: 0x253269,
    trim: 0x625bff,
    base: 0x101632,
    plate: 0x92b6ff,
    light: 0x19faff,
  },
  {
    name: 'Solar Crown',
    cost: 300,
    accent: '#ffcf55',
    shell: 0xfff6db,
    trim: 0xffac19,
    base: 0x212039,
    plate: 0xffb524,
    light: 0x46ffec,
  },
  {
    name: 'Dune Scout',
    cost: 0,
    accent: '#ffb560',
    shell: 0xd9a46e,
    trim: 0x147a83,
    base: 0x3d2835,
    plate: 0xffe6bf,
    light: 0x93ffe3,
  },
  {
    name: 'Hibiscus',
    cost: 30,
    accent: '#ff7159',
    shell: 0xc62245,
    trim: 0xff843d,
    base: 0x4f153c,
    plate: 0xffc982,
    light: 0xffff86,
  },
  {
    name: 'Blue Lotus',
    cost: 80,
    accent: '#65c2ff',
    shell: 0x2a52aa,
    trim: 0x2fe9ef,
    base: 0x1b1c51,
    plate: 0xf7f2ff,
    light: 0xfcaaff,
  },
  {
    name: 'Scarab',
    cost: 150,
    accent: '#60ffca',
    shell: 0x07645e,
    trim: 0x17c698,
    base: 0x122139,
    plate: 0xffb842,
    light: 0x85ffca,
  },
  {
    name: 'Eclipse',
    cost: 300,
    accent: '#da8eff',
    shell: 0x391757,
    trim: 0x9134ef,
    base: 0x180e31,
    plate: 0xffbd52,
    light: 0xfe8aff,
  },
  {
    name: 'Island Skipper',
    cost: 0,
    accent: '#27f6db',
    shell: 0x00a6a9,
    trim: 0xff7b32,
    base: 0x132948,
    plate: 0xfff6d5,
    light: 0xfff392,
  },
  {
    name: 'Guava',
    cost: 50,
    accent: '#ff7892',
    shell: 0xf44561,
    trim: 0x98eb52,
    base: 0x62214b,
    plate: 0xffedb9,
    light: 0xd9ff58,
  },
  {
    name: 'Marlin',
    cost: 100,
    accent: '#50baff',
    shell: 0x2c42bb,
    trim: 0x34e7ff,
    base: 0x101b4a,
    plate: 0xfcfcff,
    light: 0xffaf52,
  },
  {
    name: 'Reef Diver',
    cost: 150,
    accent: '#ffb452',
    shell: 0xdc6c1f,
    trim: 0x96402c,
    base: 0x183255,
    plate: 0xffdd73,
    light: 0x53fdf0,
  },
  {
    name: 'Manta',
    cost: 200,
    accent: '#8da3ff',
    shell: 0x384176,
    trim: 0x6873f7,
    base: 0x171935,
    plate: 0xd6fbff,
    light: 0x83feab,
  },
  {
    name: 'Lionfish',
    cost: 250,
    accent: '#ff7972',
    shell: 0xb72b3f,
    trim: 0xf75823,
    base: 0x4a1329,
    plate: 0xffefd1,
    light: 0xffc249,
  },
  {
    name: 'Firebird',
    cost: 300,
    accent: '#ff7034',
    shell: 0x8b142f,
    trim: 0xff6321,
    base: 0x331333,
    plate: 0xffc444,
    light: 0xffeb8b,
  },
  {
    name: 'Storm Macaw',
    cost: 400,
    accent: '#45e3ff',
    shell: 0x24227b,
    trim: 0x197aff,
    base: 0x111238,
    plate: 0x2effc2,
    light: 0xd9fffb,
  },
  {
    name: 'Sol Invictus',
    cost: 500,
    accent: '#ffda72',
    shell: 0xfff4dc,
    trim: 0xff672d,
    base: 0x341e50,
    plate: 0xffb01f,
    light: 0xff51ae,
  },
  {
    name: 'Street Rebel',
    cost: 0,
    accent: '#ff4696',
    shell: 0x322343,
    trim: 0xff247a,
    base: 0x101527,
    plate: 0xfaded1,
    light: 0x6cffee,
  },
  {
    name: 'Iron Knight',
    cost: 0,
    accent: '#ffd064',
    shell: 0x859ac9,
    trim: 0xaf2049,
    base: 0x192440,
    plate: 0xffc155,
    light: 0x8cffff,
  },
  {
    name: 'Stardust',
    cost: 0,
    accent: '#90f5ff',
    shell: 0xe8eaff,
    trim: 0x8476fd,
    base: 0x221946,
    plate: 0x36dfe5,
    light: 0xff99bb,
  },
  {
    name: 'Neon Fox',
    cost: 0,
    accent: '#ff7a32',
    shell: 0xf43b1d,
    trim: 0xff871b,
    base: 0x211840,
    plate: 0xfff0cb,
    light: 0x2bfde9,
  },
  {
    name: 'Deep Current',
    cost: 0,
    accent: '#49fdda',
    shell: 0x156999,
    trim: 0xff9d35,
    base: 0x112440,
    plate: 0x6fffe2,
    light: 0x69faff,
  },
  {
    name: 'Void Ronin',
    cost: 0,
    accent: '#50fff4',
    shell: 0x262451,
    trim: 0xff1565,
    base: 0x10132c,
    plate: 0xd2dfff,
    light: 0x10ebfa,
  },
]
// What each outfit is cut from, in the order above.
const designs = [
  ...Array(3).fill(trailblazer),
  ...Array(2).fill(aviator),
  ...Array(3).fill(duneScout),
  ...Array(2).fill(guardian),
  ...Array(3).fill(islander),
  ...Array(3).fill(diver),
  ...Array(3).fill(macaw),
  rebel,
  knight,
  stardust,
  fox,
  deepCurrent,
  ronin,
]
const [people, metals] = [
  // Skin and hair, for the outfits that show them.
  {
    0: [0xe0a378, 0x5a3323],
    1: [0xf0c39c, 0xc9743a],
    2: [0x9a5f3f, 0x2c1b24],
    5: [0xb87a4e, 0x2a1d1c],
    6: [0x8a5236, 0x241616],
    7: [0xd29a6e, 0x2a1d2c],
    10: [0xc98a5c, 0x3a2318],
    11: [0x8c5539, 0x26161a],
    12: [0xeab88f, 0xd9a24e],
    19: [0xeeb996, 0x241a2c],
  },
  {
    4: ['plate', 'trim'],
    8: ['plate'],
    9: ['plate'],
    13: ['plate', 'shell'],
    14: ['steel'],
    15: ['plate'],
    18: ['plate'],
    20: ['shell', 'plate'],
    24: ['plate'],
  },
]

// Outfits are cut the first time they're worn, then kept.
const cut = new Map()
function geometry(index) {
  if (!cut.has(index)) {
    const s = sculptor()
    designs[index](s, index)
    cut.set(index, s.finish())
  }
  return cut.get(index)
}

// Dress a runner, or a copy of one, in an outfit's shapes.
export function showDesign(root, index) {
  const shapes = geometry(index)
  root.traverse((part) => {
    if (part.userData.part) part.geometry = shapes[part.userData.part]
  })
}

export function makeRunner() {
  const body = new T.Group(),
    limbs = [],
    { material, wind, stride, dye } = createCloth()
  // Flight gear borrows these, so its cloth matches the outfit.
  const paint = { cloth: material },
    dyes = ['shell', 'trim', 'base', 'plate', 'light', 'glass', 'pack', 'ear']
  for (const role of dyes) paint[role] = new T.MeshStandardMaterial({ roughness: 0.8 })

  function joint(name, parent, [x, y, z] = [0, 0, 0]) {
    const group = new T.Group(),
      mesh = new T.Mesh(new T.BufferGeometry(), material),
      [px, py, pz] = pivots[name]
    group.name = name.replace(/-?1$/, '')
    group.position.set(px - x, py - y, pz - z)
    mesh.userData.part = name
    group.add(mesh)
    parent.add(group)
    return group
  }
  joint('torso', body)
  const head = joint('head', body)
  for (const k of [-1, 1]) {
    const leg = joint('leg' + k, body),
      arm = joint('arm' + k, body)
    const shin = joint('shin' + k, leg, pivots['leg' + k]),
      fore = joint('fore' + k, arm, pivots['arm' + k])
    limbs.push({ leg, arm, shin, fore, k, last: 0, bend: 0.1 })
  }

  // Dyed fabric holds a little less colour than a bright plastic.
  const color = new T.Color(),
    tone = {}
  function dyed(hex, amount) {
    color.set(hex).getHSL(tone, T.SRGBColorSpace)
    return color.setHSL(tone.h, tone.s * amount, tone.l, T.SRGBColorSpace).clone()
  }
  function wear(index) {
    const look = outfits[index],
      [skin, hair] = people[index] ?? [0xe0a378, 0x5a3323]
    const colors = {
      ...look,
      glass: 0x14202e,
      pack: index < 3 ? 0x8a5a38 : 0x5d4338,
      ear: look.trim,
      skin,
      hair,
      sole: 0x2a2a30,
      steel: 0x9aa6b4,
    }
    for (const role of dyes) {
      const mat = paint[role]
      mat.color.set(colors[role])
      const gold = metals[index]?.includes(role)
      mat.emissive.copy(mat.color).multiplyScalar(role === 'light' ? 0.85 : 0)
      mat.metalness = gold ? 0.45 : 0
      mat.roughness = gold ? 0.34 : role === 'glass' ? 0.1 : 0.8
    }
    for (const role in colors)
      if (typeof colors[role] === 'number')
        colors[role] = dyed(colors[role], role === 'light' || role === 'skin' ? 1 : 0.86)
    dye(colors, metals[index])
    showDesign(body, index)
  }

  // Knees, elbows, head and loose cloth follow whatever the big joints are doing.
  // `speed` is along the ground and `rise` is vertical, in metres a second.
  let lift = 0.1,
    flutter = 0.2,
    clock = 0
  const { damp, clamp } = T.MathUtils
  function articulate(dt, { speed = 0, rise = 0, wide = false } = {}) {
    if (dt <= 0) return
    clock += dt
    for (const limb of limbs) {
      const { leg, arm, shin, fore } = limb
      const at = leg.rotation.x,
        rate = clamp((at - limb.last) / dt, -14, 14)
      limb.last = at
      // The knee folds as the leg swings through, then straightens to land.
      const goal = 0.1 + 0.105 * Math.max(0, rate) + (at > 0 ? at * 0.55 : -at * 0.3)
      limb.bend = damp(limb.bend, Math.min(1.9, goal), 20, dt)
      shin.rotation.x = -limb.bend
      const spread = Math.abs(arm.rotation.z)
      const elbow =
        wide || spread > 1.3 ? 0.04 : 0.22 + 0.075 * Math.min(12, speed) * (1 - spread / 1.6)
      fore.rotation.x = damp(fore.rotation.x, elbow + Math.max(0, arm.rotation.x) * 0.25, 12, dt)
    }
    // Skirts and kilts part round the thighs.
    limbs.forEach(({ leg }, i) => {
      const push = Math.sin(clamp(leg.rotation.x, -1.3, 1.3))
      stride.setComponent(i * 2, Math.max(0, push))
      stride.setComponent(i * 2 + 1, Math.max(0, -push))
    })
    // Eyes stay near the horizon when the body leans.
    head.rotation.x = damp(head.rotation.x, clamp(-body.rotation.x * 0.6, -0.4, 0.95), 14, dt)
    // Air and gravity pull loose cloth one way. Find it in the body's own frame.
    const tilt = -body.rotation.x,
      down = -1 - rise * 0.085,
      back = speed * 0.085
    const y = down * Math.cos(tilt) - back * Math.sin(tilt),
      z = down * Math.sin(tilt) + back * Math.cos(tilt)
    const pull = Math.hypot(y, z)
    const angle = clamp(Math.atan2(z, -y), -0.12, 1.75)
    lift = damp(lift, angle, 7, dt)
    flutter = damp(flutter, clamp(0.12 + 0.24 * (pull - 1) + speed * 0.012, 0.1, 0.62), 6, dt)
    clock += dt * Math.min(12, speed * 0.5 + Math.abs(rise) * 0.3)
    wind.set(clock * 2.2, lift, flutter, 0)
  }
  wear(0)
  return { body, limbs, head, wear, paint, articulate, material }
}
