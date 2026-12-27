import { matter } from '../../core/art.js'
import { drape, turned } from '../../core/shapes.js'
const { PI, max } = Math
import { navy, teal, wood, sand, foam, hot, hue } from './palette.js'

export function vilaSol(kit) {
  const {
    g,
    mesh,
    practice,
    height,
    routes,
    beam,
    cyl,
    solid,
    token,
    power,
    sign,
    post,
    bunting,
    deck,
  } = kit
  // Vila Sol. The quays turn inland past the market, cut back along the
  // hillside, then cross the gap above the plaza to the upper bairro.
  const roofs = [
    [-305, -88, 16.1, 9],
    [-292, -84, 17.6, 11],
    [-278, -90, 19.3, 8],
    [-265, -94, 20, 11],
    [-252, -86, 18.7, 10],
    [-239, -81, 17.8, 8],
    [-226, -89, 19, 11],
    [-214, -96, 20.7, 8],
    [-201, -92, 22.3, 10],
    [-189, -101, 23.4, 9],
    [-191, -115, 25, 10],
    [-205, -120, 26.3, 9],
    [-218, -116, 24.8, 9],
    [-229, -108, 23.5, 8],
    [-239, -113, 24.9, 6.8],
    [-267, -117, 25.4, 6.8],
    [-277, -110, 27, 8],
    [-291, -114, 28.6, 11],
    [-304, -121, 30, 10],
    [-300, -134, 31.5, 8],
    [-288, -143, 32.9, 10],
    [-274, -141, 31.8, 9],
    [-261, -134, 33, 10],
    [-248, -140, 34.7, 9],
    [-237, -150, 36.2, 10],
    [-224, -145, 37.8, 9],
    [-212, -137, 36.3, 10],
    [-201, -145, 35.3, 8],
    [-188, -150, 37, 10],
    [-178, -140, 38.1, 9],
  ]
  const village = roofs.map(([x, z, y, w], i) => {
    const p = deck(x, y, z, w, i === 14 || i === 15 ? 'pier' : 'house', i + 3, teal)
    token(5, p)
    if (i === 14 || i === 15) power(p, 'dash')
    if (i % 4 === 1) {
      for (let k = -2; k <= 2; k++)
        awning(k % 2 ? foam : hot, x + k * 1.04, y - 1.24, z + w / 2, 1.04, 1.78)
      solid(x, y - 1.255, z + w / 2 + 0.86, 5.2, 1.83)
    }
    return p
  })
  // Side alleys have one-storey shops, staggered terraces and a clock tower.
  for (const [i, [x, z, y, w]] of [
    [-312, -111, 22, 7],
    [-300, -105, 23, 6],
    [-272, -102, 20, 5],
    [-298, -96, 17.1, 5],
    [-257, -96, 16, 5],
    [-222, -103, 18, 5],
    [-207, -104, 19, 6],
    [-185, -126, 28, 7],
    [-179, -118, 21, 5],
    [-211, -127, 23, 5],
    [-283, -122, 23, 6],
    [-297, -124, 22, 4],
    [-283, -132, 25, 5],
    [-266, -147, 30, 6],
    [-229, -130, 28, 8],
    [-221, -135, 28, 5],
    [-244, -132, 26, 5],
    [-236, -138, 31, 6],
    [-203, -136, 29, 5],
    [-195, -131, 24, 5],
    [-193, -141, 31, 5],
    [-184, -139, 33, 4],
    [-177, -128, 28, 7],
    [-313, -130, 25, 7],
  ].entries())
    deck(x, max(y, height(x, z) + 2.5), z, w, 'house', i + 13)
  for (let i = 0; i < 5; i++) deck(-309, 13.6 + i * 0.52, -75 - i * 2.1, 3.6, 'pier', i, hot)
  for (const [a, b] of [
    [0, 2],
    [4, 6],
    [9, 11],
    [13, 16],
    [17, 20],
    [22, 25],
    [27, 29],
  ]) {
    const p = village[a],
      q = village[b]
    bunting(p.x, p.y + 6, p.z, q.x, q.y + 6, q.z)
  }
  plaza()
  function awning(c, x, y, z, w, out) {
    const cloth = mesh(
      g,
      drape(3, 5, (u, v) => {
        const hem = Math.max(0, v - 0.82) / 0.18
        return [
          (u - 0.5) * w,
          -0.4 * Math.min(1, v / 0.82) - hem * (0.2 + 0.13 * Math.sin(u * PI)),
          out * Math.min(1, v / 0.82),
        ]
      }),
      c,
      x,
      y,
      z,
    )
    cloth.userData.matter = matter.paint
  }
  function bowl(profile, c, y) {
    mesh(g, turned(profile, 28), c, -253, y, -118).userData.matter = matter.stone
  }
  function plaza() {
    // Fountain at the pedestrian square and covered produce stands.
    bowl(
      [
        [4.2, 3],
        [4.5, 3.3],
        [4.9, 3.25],
        [4.95, 2.95],
        [4.6, 2.6],
        [4.6, 1.2],
        [5.2, 0.6],
        [5.2, 0],
      ],
      sand,
      17,
    )
    cyl(0x6cc9cc, -253, 20.05, -118, 4.4, 4.4, 0.12, 28)
    solid(-253, 20.28, -118, 9.6, 9.6, 'rock').radius = 4.8
    bowl(
      [
        [0, 3.4],
        [0.2, 3.2],
        [0.3, 2.7],
        [1.6, 2.72],
        [1.94, 2.86],
        [1.9, 2.6],
        [0.9, 2.2],
        [0.36, 1.8],
        [0.5, 1],
        [0.9, 0.2],
      ],
      foam,
      19.9,
    )
    solid(-253, 22.66, -118, 3.86, 3.86, 'rock').radius = 1.93
    for (const [j, x] of [-261, -254, -247].entries()) {
      const z = -105 + j * 1.1,
        y = height(x, z)
      for (const k of [-1, 1]) post(wood, x + 2 * k, z, y + 3.6, y - 1, 0.22)
      for (let k = -2; k <= 2; k++)
        for (const s of [-1, 1]) awning(k % 2 ? foam : hue(j + 1), x + k, y + 3.74, z, 1, s * 1.95)
      solid(x, y + 3.69, z, 5, 3.8)
      beam(wood, x, y + 0.38, z, 4, 1.1, 1.7)
    }
  }
  const bell = deck(-215, 43, -151, 6.8, 'house', 4)
  for (const k of [-1, 1]) {
    const dial = cyl(foam, bell.x, bell.y - 2.6, bell.z + k * 3.53, 1.5, 1.5, 0.3, 28)
    dial.rotation.x = PI / 2
    beam(navy, bell.x, bell.y - 2.1, bell.z + k * 3.68, 0.18, 1.28, 0.1)
    beam(navy, bell.x + 0.5, bell.y - 2.58, bell.z + k * 3.69, 1.14, 0.17, 0.11)
  }
  sign(bell.x, 43, bell.z, hot)
  village[14].dashTo = village[15]
  village[15].dashTo = village[14]
  power(village[29], 'jump')
  practice('Bairro Beat', 'Cross the plaza with a charged dash', village)
  routes.push(village)
}
