import * as T from 'three'
import { limb, turned } from '../core/shapes.js'
import { pillow, sew } from './tailor.js'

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
export function showDesign(root, index) {
  const forms = {
    classic: index < 3 || (index >= 5 && index < 8) || (index >= 10 && index < 13),
    wing: index === 3 || index === 4,
    royal: index === 4,
    scout: index >= 5 && index <= 7,
    guardian: index === 8 || index === 9,
    eclipse: index === 9,
    skipper: index >= 10 && index < 13,
    diver: index >= 13 && index < 16,
    punk: index === 19,
    knight: index === 20,
    star: index === 21,
    fox: index === 22,
    ray: index === 23,
    ronin: index === 24,
    bird: index >= 16 && index <= 18,
    sun: index === 18,
    macaw: index === 17,
  }
  root.traverse((part) => {
    const form = part.userData.form
    if (form) part.visible = forms[form]
  })
}
export function makeRunner() {
  const body = new T.Group(),
    limbs = []
  const paint = {}
  for (const role of ['shell', 'trim', 'base', 'plate', 'light', 'glass', 'pack', 'ear']) {
    paint[role] = new T.MeshStandardMaterial({ roughness: 0.55 })
  }
  function box(parent, role, x, y, z, w, h, d, r = 0) {
    const obj = new T.Mesh(pillow(w, h, d, r), paint[role])
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  function group(parent, form) {
    const part = new T.Group()
    if (form) part.userData.form = form
    parent.add(part)
    return part
  }
  function add(parent, role, geometry, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, paint[role])
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  const classic = group(body, 'classic'),
    wing = group(body, 'wing'),
    royal = group(body, 'royal')
  // A cropped flying jacket over the hips, cut wide at the shoulder.
  add(
    body,
    'shell',
    turned(
      [
        [0.22, 0.69],
        [0.285, 0.7],
        [0.292, 0.76],
        [0.262, 0.86],
        [0.262, 0.98],
        [0.298, 1.13],
        [0.312, 1.22],
        [0.284, 1.31],
        [0.2, 1.38],
        [0.1, 1.41],
      ],
      24,
    ),
  ).scale.z = 0.76
  add(body, 'trim', new T.TorusGeometry(0.283, 0.028, 8, 28), 0, 0.735, 0).rotation.x = Math.PI / 2
  body.children.at(-1).scale.y = 0.77
  box(body, 'base', 0, 0.66, 0, 0.5, 0.25, 0.37, 0.12)
  add(
    body,
    'plate',
    limb(
      [
        [0, 1.31, -0.215],
        [0, 1.2, -0.238],
        [0, 1.07, -0.216],
        [0, 0.92, -0.2],
        [0, 0.78, -0.221],
      ],
      [0.011, 0.011],
      5,
      12,
    ),
  )
  // Helmet, visor and headphones.
  box(classic, 'shell', 0, 1.64, 0.01, 0.72, 0.7, 0.71, 0.3)
  box(classic, 'trim', 0, 1.6, -0.2, 0.655, 0.47, 0.36, 0.2)
  box(classic, 'glass', 0, 1.6, -0.235, 0.6, 0.4, 0.36, 0.17)
  add(classic, 'base', new T.TorusGeometry(0.372, 0.045, 10, 30, Math.PI), 0, 1.62, 0.02)
  box(classic, 'plate', 0, 1.86, 0.27, 0.1, 0.2, 0.06, 0.02).rotation.x = -0.62
  // A scarf wound once round the neck, with both ends loose over one shoulder.
  add(classic, 'trim', new T.TorusGeometry(0.215, 0.092, 10, 26), 0, 1.355, 0).rotation.x = 1.5
  add(classic, 'trim', new T.TorusGeometry(0.2, 0.07, 9, 24), 0, 1.3, -0.025).rotation.x = 1.68
  for (const [x, turn, long] of [
    [0.17, 0.28, 0.36],
    [0.25, 0.62, 0.29],
  ]) {
    const end = box(classic, 'trim', x, 1.24, 0.3, 0.125, long, 0.045, 0.018)
    end.rotation.set(-0.35, 0, turn)
  }
  // Rolltop pack with a pocket, two straps and a blanket tied underneath.
  box(classic, 'base', 0, 1.02, 0.29, 0.46, 0.5, 0.25, 0.09)
  box(classic, 'base', 0, 1.255, 0.285, 0.42, 0.13, 0.25, 0.06)
  box(classic, 'pack', 0, 0.95, 0.418, 0.33, 0.25, 0.09, 0.035)
  box(classic, 'pack', 0, 1.055, 0.432, 0.35, 0.075, 0.085, 0.03)
  box(classic, 'plate', 0, 1.02, 0.482, 0.05, 0.06, 0.02, 0.008)
  const blanket = add(classic, 'plate', new T.CapsuleGeometry(0.083, 0.34, 5, 14), 0, 0.715, 0.32)
  blanket.rotation.z = Math.PI / 2
  for (const k of [-1, 1]) {
    add(
      classic,
      'pack',
      new T.TorusGeometry(0.087, 0.014, 6, 18),
      k * 0.13,
      0.715,
      0.32,
    ).rotation.y = Math.PI / 2
    add(
      classic,
      'base',
      limb(
        [
          [k * 0.17, 1.2, 0.2],
          [k * 0.185, 1.385, 0.02],
          [k * 0.19, 1.18, -0.225],
          [k * 0.215, 0.88, -0.19],
        ],
        [0.034, 0.036, 0.034, 0.028],
        7,
        12,
      ),
    )
  }
  // The flight suit has a wraparound visor, swept helmet fins and a split jet pack.
  box(wing, 'base', 0, 1.62, 0, 0.81, 0.61, 0.71, 0.15)
  box(wing, 'shell', 0, 1.825, 0.02, 0.79, 0.31, 0.74, 0.11)
  box(wing, 'trim', 0, 1.97, 0.02, 0.14, 0.038, 0.6, 0.018)
  box(wing, 'glass', 0, 1.61, -0.264, 0.79, 0.34, 0.29, 0.1)
  box(wing, 'base', 0, 1.35, 0.015, 0.72, 0.17, 0.58, 0.075)
  box(wing, 'trim', 0, 1.38, 0.025, 0.75, 0.07, 0.61, 0.034)
  box(wing, 'base', 0, 0.98, 0.28, 0.49, 0.62, 0.24, 0.075)
  box(wing, 'trim', 0, 1.04, 0.417, 0.28, 0.28, 0.075, 0.035).rotation.z = Math.PI / 4
  box(wing, 'light', 0, 1.04, 0.46, 0.16, 0.16, 0.05, 0.02).rotation.z = Math.PI / 4
  box(wing, 'light', 0, 0.71, -0.22, 0.16, 0.075, 0.04, 0.015)
  for (const k of [-1, 1]) {
    const cup = add(
      classic,
      'base',
      turned(
        [
          [0, 0.075],
          [0.1, 0.07],
          [0.15, 0.035],
          [0.155, -0.03],
          [0.11, -0.06],
        ],
        20,
      ),
      k * 0.385,
      1.6,
      0.01,
    )
    cup.rotation.z = -k * 1.571
    const disc = add(
      classic,
      'ear',
      new T.CylinderGeometry(0.08, 0.09, 0.03, 20),
      k * 0.462,
      1.6,
      0.01,
    )
    disc.rotation.z = -k * 1.571
    box(classic, 'light', k * 0.12, 1.61, -0.418, 0.062, 0.12, 0.03, 0.012)
    const leg = group(body),
      arm = group(body)
    leg.userData.limb = arm.userData.limb = true
    leg.position.set(k * 0.155, 0.7, 0)
    arm.position.set(k * 0.36, 1.24, 0)
    limbs.push({ leg, arm, k })
    // Tapered trousers tucked into padded boots.
    add(
      leg,
      'base',
      limb(
        [
          [0, 0.05, 0],
          [0, -0.24, -0.018],
          [0, -0.52, 0.01],
        ],
        [0.142, 0.122, 0.098],
        12,
        8,
      ),
    )
    box(leg, 'trim', 0, -0.265, -0.11, 0.17, 0.16, 0.11, 0.045)
    add(
      leg,
      'shell',
      turned(
        [
          [0.09, -0.35],
          [0.137, -0.36],
          [0.145, -0.4],
          [0.122, -0.45],
          [0.12, -0.6],
        ],
        16,
      ),
      0,
      0,
      0.012,
    )
    box(leg, 'shell', 0, -0.585, -0.05, 0.245, 0.17, 0.42, 0.075)
    box(leg, 'plate', 0, -0.665, -0.055, 0.265, 0.07, 0.46, 0.028)
    box(leg, 'plate', 0, -0.55, -0.16, 0.16, 0.05, 0.12, 0.02).rotation.x = 0.42
    // Sleeves gather into a cuff above the glove.
    add(arm, 'shell', new T.SphereGeometry(0.137, 16, 12), 0, 0, 0).scale.set(0.95, 1.05, 1.08)
    add(
      arm,
      'shell',
      limb(
        [
          [0, 0, 0],
          [k * 0.025, -0.22, 0.018],
          [k * 0.02, -0.43, -0.015],
        ],
        [0.125, 0.108, 0.095],
        12,
        8,
      ),
    )
    add(arm, 'plate', new T.TorusGeometry(0.087, 0.03, 8, 18), k * 0.02, -0.4, -0.012).rotation.x =
      Math.PI / 2
    box(arm, 'base', k * 0.012, -0.525, -0.02, 0.15, 0.225, 0.185, 0.07)
    box(arm, 'base', -k * 0.05, -0.5, -0.115, 0.07, 0.14, 0.075, 0.03).rotation.x = 0.5
    const boot = group(leg, 'wing'),
      sleeve = group(arm, 'wing')
    box(boot, 'shell', 0, -0.411, -0.02, 0.27, 0.24, 0.35, 0.04)
    box(boot, 'trim', 0, -0.33, -0.02, 0.28, 0.063, 0.35, 0.02)
    box(boot, 'light', 0, -0.575, 0.185, 0.2, 0.045, 0.018)
    box(sleeve, 'plate', 0, -0.025, 0, 0.32, 0.21, 0.43, 0.06).rotation.z = k * 0.18
    box(sleeve, 'base', 0, -0.37, 0, 0.28, 0.22, 0.38, 0.045)
    box(sleeve, 'light', 0, -0.36, 0, 0.286, 0.046, 0.385, 0.018)
    box(wing, 'light', k * 0.165, 1.61, -0.413, 0.27, 0.061, 0.03, 0.013).rotation.z = k * 0.22
    box(wing, 'plate', k * 0.4, 1.62, 0, 0.135, 0.29, 0.38, 0.05)
    box(wing, 'trim', k * 0.426, 1.81, 0.11, 0.115, 0.44, 0.22, 0.035).rotation.set(
      0.5,
      0,
      -k * 0.33,
    )
    box(wing, 'light', k * 0.47, 1.63, -0.015, 0.023, 0.085, 0.19, 0.01)
    box(wing, 'base', k * 0.14, 1.12, -0.215, 0.36, 0.156, 0.07, 0.03).rotation.z = k * 0.54
    box(wing, 'light', k * 0.126, 1.12, -0.257, 0.31, 0.053, 0.03, 0.01).rotation.z = k * 0.54
    box(wing, 'plate', k * 0.26, 1.03, 0.334, 0.15, 0.58, 0.19, 0.045).rotation.z = -k * 0.21
    box(wing, 'light', k * 0.21, 0.756, 0.342, 0.1, 0.13, 0.11, 0.03)
    // Extra golden feather blades and diadem on the completion variant.
    for (let j = 0; j < 3; j++) {
      box(
        royal,
        'plate',
        k * (0.48 - 0.042 * j),
        1.21 - 0.118 * j,
        0.418,
        0.13,
        0.57 - 0.066 * j,
        0.085,
        0.025,
      ).rotation.z = -k * (0.85 + j * 0.11)
    }
    box(royal, 'plate', k * 0.19, 1.82, -0.366, 0.42, 0.079, 0.06, 0.022).rotation.z = k * 0.28
  }
  box(royal, 'plate', 0, 1.84, -0.39, 0.16, 0.16, 0.075, 0.02).rotation.z = Math.PI / 4
  box(royal, 'light', 0, 1.84, -0.43, 0.087, 0.087, 0.04, 0.01).rotation.z = Math.PI / 4
  const halo = new T.Mesh(new T.TorusGeometry(0.403, 0.027, 8, 48), paint.plate)
  halo.position.set(0, 2.18, 0.025)
  halo.rotation.x = 1.41
  royal.add(halo)
  function loop(g, role, x, y, z, r, t) {
    const o = new T.Mesh(new T.TorusGeometry(r, t, 7, 28), paint[role])
    g.add(o)
    o.position.set(x, y, z)
    return o
  }
  function riftOutfits() {
    // The scouts keep the original helmet and trade the collar for a wrapped scarf.
    const scout = group(body, 'scout'),
      guard = group(body, 'guardian'),
      eclipse = group(body, 'eclipse')
    box(scout, 'plate', 0, 1.81, 0.019, 0.764, 0.13, 0.679, 0.06).rotation.z = -0.075
    box(scout, 'trim', 0, 1.357, -0.073, 0.745, 0.18, 0.61, 0.085).rotation.z = 0.09
    box(scout, 'plate', 0, 1.016, -0.214, 0.69, 0.096, 0.047, 0.018).rotation.z = -0.8
    box(scout, 'trim', 0.23, 1.18, 0.46, 0.165, 0.49, 0.102, 0.04).rotation.z = 0.45
    box(scout, 'plate', 0.335, 1.01, 0.515, 0.162, 0.051, 0.05).rotation.z = 0.45
    box(scout, 'trim', 0.096, 1.15, 0.452, 0.116, 0.44, 0.084, 0.03).rotation.z = 0.16
    // Striped lapis headdress, enamel mask and a jewelled scarab on the pack.
    box(guard, 'base', 0, 1.62, 0, 0.78, 0.66, 0.7, 0.16)
    box(guard, 'shell', 0, 1.84, 0, 0.846, 0.32, 0.784, 0.14)
    box(guard, 'plate', 0, 1.777, 0, 0.865, 0.067, 0.792, 0.033)
    box(guard, 'glass', 0, 1.575, -0.286, 0.678, 0.31, 0.24, 0.09)
    box(guard, 'plate', 0, 1.52, -0.405, 0.076, 0.195, 0.09, 0.022)
    box(guard, 'plate', 0, 1.78, -0.406, 0.151, 0.151, 0.06, 0.02).rotation.z = Math.PI / 4
    box(guard, 'light', 0, 1.78, -0.448, 0.088, 0.088, 0.035, 0.012).rotation.z = Math.PI / 4
    box(guard, 'plate', 0, 1.306, 0, 0.76, 0.154, 0.59, 0.074)
    box(guard, 'base', 0, 1, 0.305, 0.51, 0.56, 0.25, 0.07)
    box(guard, 'light', 0, 1.058, 0.45, 0.18, 0.24, 0.09, 0.032).rotation.z = 0.785
    for (const k of [-1, 1]) {
      box(guard, 'light', k * 0.16, 1.61, -0.407, 0.193, 0.059, 0.036, 0.015).rotation.z = 0.28 * k
      box(guard, 'shell', k * 0.378, 1.507, 0.026, 0.155, 0.554, 0.528, 0.069).rotation.z = k * 0.15
      for (let j = 0; j < 3; j++) {
        box(
          guard,
          j === 1 ? 'trim' : 'plate',
          k * (0.36 + j * 0.021),
          1.64 - 0.134 * j,
          0.03,
          0.174,
          0.052,
          0.54,
          0.017,
        ).rotation.z = k * 0.15
        box(
          guard,
          'plate',
          k * (0.248 - 0.023 * j),
          1.157 - 0.11 * j,
          0.433,
          0.26 - 0.024 * j,
          0.07,
          0.074,
          0.019,
        ).rotation.z = k * 0.39
        box(
          eclipse,
          j === 1 ? 'light' : 'plate',
          k * (0.51 - 0.049 * j),
          1.304 - 0.14 * j,
          0.4,
          0.087,
          0.604 - j * 0.08,
          0.064,
          0.02,
        ).rotation.z = -k * (0.93 + 0.14 * j)
      }
      box(guard, 'plate', k * 0.144, 1.066, -0.235, 0.39, 0.066, 0.075, 0.016).rotation.z =
        k * 0.555
      box(guard, 'trim', k * 0.15, 0.94, -0.225, 0.364, 0.05, 0.066, 0.02).rotation.z = k * 0.55
      box(guard, 'plate', k * 0.309, 1.95, 0.06, 0.134, 0.389, 0.201, 0.034).rotation.set(
        0.35,
        0,
        -k * 0.38,
      )
      box(guard, 'trim', k * 0.302, 1.976, -0.008, 0.071, 0.252, 0.142, 0.019).rotation.set(
        0.35,
        0,
        -k * 0.38,
      )
    }
    for (const { leg, arm } of limbs) {
      box(group(arm, 'guardian'), 'plate', 0, -0.123, 0, 0.279, 0.172, 0.398, 0.042)
      box(group(leg, 'guardian'), 'plate', 0, -0.377, 0, 0.274, 0.072, 0.34, 0.032)
    }
    for (const [r, role] of [
      [0.177, 'light'],
      [0.232, 'plate'],
    ]) {
      const rim = new T.Mesh(new T.TorusGeometry(r, 0.022, 6, 40), paint[role])
      rim.position.set(0, 2.114, 0.075)
      eclipse.add(rim)
    }
    box(eclipse, 'light', 0, 2.114, 0.075, 0.103, 0.103, 0.071, 0.024).rotation.z = 0.785
  }
  function islandOutfits() {
    // Beach visor, striped flotation vest and a life ring on the day pack.
    const skipper = group(body, 'skipper'),
      diver = group(body, 'diver'),
      bird = group(body, 'bird')
    const sun = group(body, 'sun'),
      macaw = group(body, 'macaw')
    box(skipper, 'plate', 0, 1.815, -0.13, 0.807, 0.087, 0.858, 0.04).rotation.x = -0.055
    box(skipper, 'trim', 0, 1.862, 0, 0.779, 0.123, 0.655, 0.058)
    box(skipper, 'shell', 0, 1.951, 0, 0.54, 0.125, 0.475, 0.06)
    loop(skipper, 'trim', 0, 1, 0.48, 0.171, 0.049)
    for (const k of [-1, 1]) {
      box(skipper, 'plate', 0.184 * k, 1.06, -0.234, 0.16, 0.49, 0.04, 0.018).rotation.z = -k * 0.2
      box(skipper, 'trim', 0.184 * k, 1, -0.258, 0.2, 0.134, 0.028)
      box(skipper, 'plate', 0.148 * k, 1, 0.488, 0.095, 0.087, 0.092, 0.02)
    }
    function divingSuit() {
      // Round brass diving helmet with a porthole, pressure tanks and side hoses.
      box(diver, 'shell', 0, 1.62, 0, 0.828, 0.786, 0.76, 0.26)
      box(diver, 'base', 0, 1.34, 0, 0.85, 0.13, 0.74, 0.06)
      box(diver, 'glass', 0, 1.614, -0.365, 0.55, 0.54, 0.15, 0.17)
      loop(diver, 'plate', 0, 1.61, -0.413, 0.296, 0.049)
      box(diver, 'plate', 0, 1.962, 0, 0.14, 0.165, 0.63, 0.072)
      for (const k of [-1, 1]) {
        loop(diver, 'plate', 0.406 * k, 1.63, 0, 0.146, 0.033).rotation.y = 1.57
        box(diver, 'light', k * 0.121, 1.61, -0.448, 0.07, 0.12, 0.035, 0.014)
        box(diver, 'base', k * 0.155, 1.015, 0.34, 0.275, 0.76, 0.272, 0.105)
        box(diver, 'plate', k * 0.155, 1.13, 0.34, 0.287, 0.12, 0.279, 0.05)
        box(diver, 'light', k * 0.15, 0.83, 0.474, 0.08, 0.18, 0.018)
        loop(diver, 'trim', k * 0.246, 1.26, 0.232, 0.198, 0.04).rotation.y = 1.57
      }
    }
    function macawSuit() {
      // A feathered macaw mask and swept, layered plumage on the shoulders and back.
      box(bird, 'shell', 0, 1.626, 0, 0.794, 0.71, 0.73, 0.17)
      box(bird, 'glass', 0, 1.59, -0.3, 0.81, 0.356, 0.27, 0.117)
      box(bird, 'plate', 0, 1.477, -0.487, 0.18, 0.31, 0.188, 0.04).rotation.x = 0.44
      box(bird, 'base', 0, 1.01, 0.3, 0.59, 0.61, 0.24, 0.1)
      box(bird, 'light', 0, 1.09, 0.46, 0.211, 0.211, 0.07, 0.035).rotation.z = 0.785
      for (const k of [-1, 1]) {
        box(bird, 'light', k * 0.175, 1.61, -0.438, 0.23, 0.067, 0.03, 0.012).rotation.z = k * 0.3
        box(bird, 'plate', k * 0.207, 1.766, -0.385, 0.49, 0.113, 0.114, 0.046).rotation.z =
          k * 0.32
        for (let j = 0; j < 4; j++) {
          const role = ['plate', 'trim', 'shell', 'plate'][j]
          box(
            bird,
            role,
            k * (0.31 + 0.046 * j),
            1.916 - j * 0.105,
            0.103,
            0.145,
            0.49 - j * 0.046,
            0.18,
            0.061,
          ).rotation.set(0.48, 0, -k * 0.48)
          box(
            bird,
            role,
            k * (0.512 - 0.082 * j),
            1.293 - 0.117 * j,
            0.409,
            0.139,
            0.83 - 0.081 * j,
            0.11,
            0.047,
          ).rotation.z = -k * (0.93 - 0.09 * j)
          box(
            bird,
            role,
            k * 0.19,
            1.23 - 0.124 * j,
            -0.235,
            0.43,
            0.135,
            0.096,
            0.034,
          ).rotation.z = k * 0.44
          box(
            macaw,
            'light',
            k * (0.677 - 0.077 * j),
            1.45 - 0.132 * j,
            0.434,
            0.076,
            0.31,
            0.048,
            0.021,
          ).rotation.z = -k * 0.92
        }
        box(sun, 'plate', k * 0.6, 0.96, 0.47, 0.12, 0.8, 0.086, 0.037).rotation.z = -k * 1.19
      }
    }
    divingSuit()
    macawSuit()
    for (const { arm, leg } of limbs) {
      box(group(arm, 'bird'), 'plate', 0, -0.02, 0, 0.329, 0.227, 0.4, 0.076)
      box(group(leg, 'bird'), 'trim', 0, -0.423, 0.018, 0.31, 0.248, 0.345, 0.054)
      box(group(arm, 'diver'), 'plate', 0, -0.34, 0, 0.27, 0.126, 0.38, 0.03)
    }
    loop(sun, 'plate', 0, 1.89, 0.371, 0.505, 0.037)
    for (let j = 0; j < 11; j++) {
      const a = (j * Math.PI) / 10
      box(
        sun,
        j % 2 ? 'light' : 'plate',
        0.57 * Math.cos(a),
        1.89 + 0.57 * Math.sin(a),
        0.372,
        0.064,
        j % 2 ? 0.15 : 0.25,
        0.05,
        0.024,
      ).rotation.z = a - 1.57
    }
    box(sun, 'light', 0, 1.874, -0.37, 0.149, 0.149, 0.082, 0.025).rotation.z = 0.785
  }
  function campaignOutfits() {
    const punk = group(body, 'punk'),
      knight = group(body, 'knight'),
      star = group(body, 'star'),
      fox = group(body, 'fox')
    // A finned racing suit and the Grandmaster's sunburst armour.
    const ray = group(body, 'ray'),
      ronin = group(body, 'ronin')
    box(ray, 'shell', 0, 1.64, 0, 0.81, 0.71, 0.79, 0.21)
    box(ray, 'glass', 0, 1.66, -0.268, 0.83, 0.42, 0.38, 0.15)
    box(ray, 'light', 0, 1.64, -0.455, 0.56, 0.061, 0.032, 0.016)
    box(ray, 'trim', 0, 1.985, 0.095, 0.097, 0.285, 0.42, 0.038).rotation.x = 0.48
    for (let i = 0; i < 4; i++)
      box(ray, 'plate', 0, 0.83 + 0.121 * i, 0.263, 0.4 + 0.064 * i, 0.045, 0.086, 0.02)
    for (const k of [-1, 1]) {
      box(ray, 'trim', k * 0.402, 1.624, 0, 0.1, 0.232, 0.35, 0.046)
      for (let j = 0; j < 3; j++)
        box(
          ray,
          'plate',
          k * (0.327 + j * 0.085),
          1.205 - j * 0.107,
          0.265 + j * 0.074,
          0.199,
          0.096,
          0.5,
          0.029,
        ).rotation.z = k * 0.4
    }
    function voidRonin() {
      // Void Ronin. A flared helmet, broken ivory crest, illuminated mask
      // and a crimson scarf with two offset tails, visible from behind.
      box(ronin, 'base', 0, 1.62, 0, 0.74, 0.66, 0.66, 0.19)
      box(ronin, 'shell', 0, 1.84, 0.025, 0.86, 0.39, 0.79, 0.16)
      box(ronin, 'base', 0, 1.749, -0.064, 1.02, 0.091, 0.84, 0.038)
      box(ronin, 'trim', 0, 1.786, -0.087, 0.94, 0.038, 0.82, 0.015)
      box(ronin, 'glass', 0, 1.61, -0.307, 0.68, 0.24, 0.185, 0.08)
      box(ronin, 'plate', 0, 1.48, -0.353, 0.4, 0.213, 0.147, 0.067)
      box(ronin, 'trim', 0, 1.301, 0, 0.787, 0.183, 0.706, 0.078).rotation.z = 0.09
      box(ronin, 'base', 0, 1.01, 0.241, 0.555, 0.56, 0.145, 0.066)
      for (const z of [-0.47, 0.44]) {
        box(ronin, 'plate', 0, 1.822, z, 0.166, 0.166, 0.06, 0.015).rotation.z = 0.785
        box(ronin, 'light', 0, 1.822, z * 1.06, 0.092, 0.092, 0.044, 0.012).rotation.z = 0.785
      }
      for (const k of [-1, 1]) {
        const path = new T.Shape()
        path.moveTo(0.03, 1.823)
        path.lineTo(0.294, 1.957)
        path.lineTo(0.638, 2.276)
        path.lineTo(0.535, 1.986)
        path.lineTo(0.332, 1.841)
        path.lineTo(0.08, 1.775)
        const horn = new T.Mesh(
          new T.ExtrudeGeometry(path, {
            depth: 0.08,
            bevelSize: 0.009,
            bevelThickness: 0.009,
            bevelSegments: 1,
          }),
          paint.plate,
        )
        horn.scale.x = k
        horn.position.z = -0.46
        ronin.add(horn)
        box(ronin, 'light', k * 0.163, 1.634, -0.407, 0.233, 0.054, 0.035, 0.015).rotation.z =
          k * 0.19
        box(ronin, 'base', k * 0.057, 1.467, -0.432, 0.032, 0.105, 0.026).rotation.z = k * 0.18
        box(ronin, 'plate', k * 0.232, 1.51, -0.374, 0.114, 0.206, 0.092, 0.025).rotation.z =
          -k * 0.42
        for (let i = 0; i < 3; i++) {
          box(
            ronin,
            i === 2 ? 'base' : 'shell',
            k * (0.36 + 0.027 * i),
            1.685 - 0.118 * i,
            0.098,
            0.143,
            0.17,
            0.58,
            0.036,
          ).rotation.z = k * 0.23
          box(
            ronin,
            i === 1 ? 'light' : 'base',
            k * 0.16,
            1.183 - 0.126 * i,
            -0.218,
            0.35,
            0.065,
            0.056,
            0.016,
          ).rotation.z = k * 0.24
          box(
            ronin,
            'shell',
            k * 0.187,
            0.73 - 0.078 * i,
            0.035,
            0.339,
            0.106,
            0.54,
            0.023,
          ).rotation.z = k * 0.14
        }
        box(ronin, 'light', k * 0.182, 1.081, 0.33, 0.34, 0.053, 0.03).rotation.z = k * 0.76
      }
      for (const [i, x] of [0.29, 0.52].entries()) {
        const tail = group(ronin)
        tail.position.set(x, 1.086 + i * 0.16, 0.488)
        tail.rotation.set(-0.46, 0.39, 0.46 + i * 0.37)
        box(tail, 'trim', 0, 0, 0, 0.165, 0.87, 0.066, 0.025)
        box(tail, 'plate', 0, -0.341, 0.005, 0.168, 0.045, 0.07)
      }
      for (const { arm, leg, k } of limbs) {
        const gauntlet = group(arm, 'ronin'),
          shin = group(leg, 'ronin')
        for (let j = 0; j < 3; j++)
          box(
            gauntlet,
            j === 1 ? 'plate' : 'base',
            k * 0.06,
            0.021 - j * 0.092,
            0,
            0.373,
            0.124,
            0.469,
            0.025,
          ).rotation.z = -k * 0.29
        box(gauntlet, 'light', 0, -0.407, 0, 0.287, 0.043, 0.371, 0.014)
        box(shin, 'base', 0, -0.408, 0, 0.277, 0.323, 0.337, 0.045)
        box(shin, 'trim', 0, -0.308, 0, 0.28, 0.061, 0.343, 0.017)
        box(group(arm, 'ray'), 'light', 0, -0.366, 0.013, 0.3, 0.09, 0.333, 0.032)
      }
    }
    function trialSuits() {
      // Studded jacket, spiked crest and an electric zigzag across the back.
      box(punk, 'base', 0, 1.63, 0, 0.72, 0.65, 0.68, 0.18)
      box(punk, 'light', 0, 1.62, -0.32, 0.69, 0.16, 0.1, 0.04)
      box(punk, 'trim', 0, 1.29, 0, 0.84, 0.18, 0.62, 0.06)
      for (let j = -3; j <= 3; j++) {
        box(
          punk,
          'trim',
          0,
          2.01 - 0.008 * j * j,
          0.11 * j,
          0.16,
          0.49 - 0.03 * Math.abs(j),
          0.095,
          0.035,
        ).rotation.x = j * 0.24
        box(punk, 'plate', j * 0.093, 0.74, 0.242, 0.048, 0.047, 0.04)
      }
      box(punk, 'light', -0.03, 1.085, 0.235, 0.106, 0.25, 0.035).rotation.z = -0.67
      box(punk, 'light', 0.038, 0.934, 0.236, 0.105, 0.22, 0.038).rotation.z = -0.68
      box(punk, 'light', 0, 1.014, 0.239, 0.221, 0.063, 0.04)
      // Fluted visor, plume and a swallowtail tabard.
      box(knight, 'shell', 0, 1.64, 0, 0.755, 0.716, 0.69, 0.16)
      box(knight, 'base', 0, 1.67, -0.315, 0.73, 0.152, 0.15, 0.045)
      box(knight, 'plate', 0, 1.67, -0.404, 0.066, 0.355, 0.052)
      for (let j = -2; j <= 2; j++) box(knight, 'base', j * 0.094, 1.455, -0.349, 0.04, 0.132, 0.07)
      for (let j = 0; j < 6; j++)
        box(
          knight,
          'trim',
          0,
          2.061 + Math.sin(j * 0.69) * 0.108,
          j * 0.097,
          0.142,
          0.21,
          0.153,
          0.045,
        ).rotation.x = j * 0.34
      box(knight, 'trim', 0, 0.964, 0.294, 0.632, 0.8, 0.106, 0.04)
      box(knight, 'plate', 0, 0.953, 0.361, 0.207, 0.207, 0.042).rotation.z = 0.785
      // Pressure helmet and luminous orbital life support.
      box(star, 'shell', 0, 1.69, 0, 0.872, 0.842, 0.855, 0.29)
      box(star, 'glass', 0, 1.67, -0.247, 0.83, 0.629, 0.54, 0.26)
      box(star, 'light', -0.15, 1.78, -0.505, 0.22, 0.04, 0.041, 0.018).rotation.z = 0.36
      loop(star, 'plate', 0, 1.735, 0.08, 0.6, 0.028)
      star.children.at(-1).rotation.x = 1.22
      box(star, 'base', 0, 1, 0.315, 0.56, 0.61, 0.27, 0.09)
      loop(star, 'light', 0, 1.01, 0.459, 0.177, 0.027)
      box(fox, 'shell', 0, 1.61, 0, 0.77, 0.651, 0.68, 0.16)
      box(fox, 'plate', 0, 1.416, -0.34, 0.411, 0.21, 0.245, 0.079)
      box(fox, 'base', 0, 1.47, -0.47, 0.135, 0.1, 0.054, 0.025)
      for (const k of [-1, 1]) {
        box(punk, 'trim', k * 0.368, 1.587, 0.048, 0.092, 0.273, 0.33, 0.04)
        box(knight, 'plate', k * 0.28, 1.09, 0.35, 0.097, 0.52, 0.045).rotation.z = k * 0.36
        box(knight, 'trim', k * 0.154, 0.588, 0.334, 0.313, 0.42, 0.096).rotation.z = k * 0.24
        box(star, 'trim', k * 0.417, 1.666, 0, 0.113, 0.376, 0.29, 0.052)
        box(star, 'plate', k * 0.274, 0.982, 0.369, 0.122, 0.527, 0.18, 0.057)
        box(fox, 'base', k * 0.302, 1.977, 0.003, 0.275, 0.543, 0.188, 0.062).rotation.z = -k * 0.31
        box(fox, 'light', k * 0.318, 2.011, -0.097, 0.14, 0.313, 0.034, 0.023).rotation.z =
          -k * 0.31
        box(fox, 'plate', k * 0.303, 1.494, -0.212, 0.34, 0.172, 0.302, 0.057).rotation.z =
          k * 0.502
        box(fox, 'base', k * 0.167, 1.653, -0.338, 0.268, 0.143, 0.094, 0.029).rotation.z =
          k * 0.235
        box(fox, 'light', k * 0.164, 1.655, -0.393, 0.152, 0.056, 0.031).rotation.z = k * 0.235
        for (let j = 0; j < 3; j++)
          box(
            fox,
            j === 2 ? 'plate' : 'trim',
            k * (0.102 + j * 0.069),
            1.03 - j * 0.203,
            0.357 + j * 0.11,
            0.292,
            0.384,
            0.265,
            0.106,
          ).rotation.x = -0.46
      }
    }
    voidRonin()
    trialSuits()
    for (const { arm, leg, k } of limbs) {
      const armor = group(arm, 'knight'),
        jacket = group(arm, 'punk')
      for (let j = 0; j < 3; j++)
        box(
          armor,
          j === 2 ? 'plate' : 'shell',
          0,
          0.088 - j * 0.12,
          0,
          0.38 - j * 0.026,
          0.154,
          0.439,
          0.052,
        )
      box(group(leg, 'knight'), 'shell', 0, -0.432, -0.033, 0.287, 0.306, 0.37, 0.063)
      box(jacket, 'base', 0, 0, 0, 0.32, 0.265, 0.38, 0.058)
      for (let j = -1; j <= 1; j++)
        box(jacket, 'plate', k * 0.079, 0.134, j * 0.1, 0.063, 0.149, 0.056, 0.022).rotation.z =
          -k * 0.39
      box(group(leg, 'star'), 'trim', 0, -0.485, 0, 0.293, 0.114, 0.327, 0.045)
      box(group(arm, 'fox'), 'base', 0, -0.387, 0, 0.292, 0.245, 0.338, 0.054)
    }
  }
  riftOutfits()
  islandOutfits()
  campaignOutfits()
  // Heads sit a little smaller on the shoulders than the parts were drawn.
  const scale = 0.9,
    neck = 1.33
  for (const part of body.children) {
    if (part.userData.limb) continue
    for (const piece of part.isMesh ? [] : [...part.children]) {
      const middle = piece.geometry
        ? piece.geometry.boundingBox ||
          (piece.geometry.computeBoundingBox(), piece.geometry.boundingBox)
        : null
      const y = piece.position.y + (middle ? (middle.min.y + middle.max.y) / 2 : 0)
      if (y < 1.42) continue
      piece.position.set(
        piece.position.x * scale,
        neck + (piece.position.y - neck) * scale,
        piece.position.z * scale,
      )
      piece.scale.multiplyScalar(scale)
    }
  }
  const parts = []
  body.traverse((part) => {
    if (part === body || part.userData.form || part.userData.limb) parts.push(part)
  })
  for (const part of parts) sew(part)
  // Cloth, rubber, lacquer and glass each catch the light differently.
  const gloss = {
    shell: 0.78,
    trim: 0.82,
    base: 0.86,
    plate: 0.5,
    light: 0.4,
    glass: 0.1,
    pack: 0.8,
    ear: 0.5,
  }
  // Dyed fabric holds a little less colour than a bright plastic.
  const dye = new T.Color(),
    tone = {}
  function dyed(hex, amount) {
    dye.set(hex).getHSL(tone, T.SRGBColorSpace)
    return dye.setHSL(tone.h, tone.s * amount, tone.l, T.SRGBColorSpace)
  }
  function wear(index) {
    const look = outfits[index]
    const colors = {
      ...look,
      glass: 0x11172f,
      pack: index ? look.trim : 0xb98352,
      ear: index ? look.trim : 0xf2a23c,
    }
    if (!index) {
      colors.glass = 0x182336
    }
    for (const [key, mat] of Object.entries(paint)) {
      mat.color.copy(dyed(colors[key], key === 'light' ? 1 : 0.82))
      const gold =
        (index === 4 || index === 8 || index === 9 || index >= 13) &&
        (key === 'plate' || key === 'trim')
      mat.emissive.copy(mat.color).multiplyScalar(key === 'light' ? 0.85 : gold ? 0.12 : 0)
      mat.metalness = gold ? 0.45 : 0
      mat.roughness = gold ? 0.3 : gloss[key]
    }
    showDesign(body, index)
  }
  wear(0)
  return { body, limbs, wear, paint }
}
