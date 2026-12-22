const { cos, abs, max } = Math
import { hue } from './palette.js'
import { curve } from './paths.js'

export function seaLanes(kit) {
  const { platforms, practice, height, token, power, sign, deck } = kit
  // Paired navigational slices on every crossing. Broad turn decks at
  // dash gaps carry repeatable pads so the shortcut works both ways.
  const lanes = [
    [
      [254, 316],
      [214, 348],
      [171, 335],
    ],
    [
      [287, 406],
      [240, 432],
      [176, 414],
      [149, 388],
    ],
    [
      [396, 270],
      [434, 241],
      [437, 211],
      [411, 183],
    ],
    [
      [287, 227],
      [225, 205],
      [182, 162],
    ],
    [
      [329, 133],
      [261, 93],
      [211, 120],
    ],
    [
      [390, 30],
      [433, -37],
      [395, -65],
    ],
    [
      [320, 62],
      [256, 14],
      [238, -19],
      [264, -62],
      [315, -102],
    ],
    [
      [134, 309],
      [179, 243],
      [142, 167],
    ],
    [
      [67, 347],
      [-1, 374],
      [-54, 357],
    ],
    [
      [78, 318],
      [40, 246],
      [-16, 265],
      [-30, 281],
    ],
    [
      [-91, 273],
      [-117, 223],
      [-70, 181],
    ],
    [
      [-133, 303],
      [-201, 262],
      [-265, 311],
    ],
    [
      [-104, 362],
      [-179, 409],
      [-240, 414],
      [-280, 383],
    ],
    [
      [-400, 281],
      [-430, 222],
      [-405, 161],
    ],
    [
      [-279, 302],
      [-312, 229],
      [-290, 192],
      [-305, 143],
      [-347, 129],
    ],
    [
      [-275, 149],
      [-260, 137],
      [-223, 116],
    ],
    [
      [-350, 94],
      [-313, 54],
      [-265, 67],
    ],
    [
      [-401, 42],
      [-438, -36],
      [-410, -119],
      [-389, -149],
    ],
    [
      [-354, 69],
      [-332, -26],
      [-295, -67],
    ],
    [
      [-205, 5],
      [-170, -48],
      [-187, -88],
    ],
    [
      [-150, 74],
      [-127, 126],
      [-103, 143],
    ],
    [
      [-146, 31],
      [-103, -21],
      [-63, -8],
    ],
    [
      [-36, 97],
      [-4, 70],
      [10, 24],
    ],
    [
      [3, 145],
      [49, 110],
      [91, 128],
    ],
    [
      [150, 75],
      [102, 46],
      [77, -4],
    ],
    [
      [214, 87],
      [237, 28],
      [183, 2],
      [122, -25],
    ],
    [
      [-69, -119],
      [-76, -164],
      [-73, -197],
      [-93, -229],
    ],
    [
      [0, -139],
      [43, -196],
      [85, -220],
    ],
    [
      [-39, -281],
      [12, -311],
      [67, -288],
    ],
    [
      [40, -362],
      [73, -321],
      [112, -306],
    ],
    [
      [-116, -377],
      [-65, -425],
      [-12, -412],
    ],
    [
      [82, -408],
      [163, -430],
      [232, -390],
      [279, -351],
    ],
    [
      [215, -281],
      [254, -316],
      [292, -326],
    ],
    [
      [216, -207],
      [276, -161],
      [307, -142],
    ],
    [
      [348, -290],
      [395, -245],
      [372, -199],
    ],
  ]
  const styles = [
    ['raft', 'barge', 'raft'],
    ['pier', 'pier', 'drum'],
    ['coral', 'coral', 'raft'],
    ['drum', 'barge', 'pier'],
  ]
  function dashGap(pts, mid) {
    const a = pts[mid - 1],
      b = pts[mid + 1],
      half = b.clone().sub(a).normalize().multiplyScalar(14.75)
    const centre = a.clone().lerp(b, 0.5)
    a.copy(centre).sub(half)
    b.copy(centre).add(half)
  }
  function placeDeck(x, z, i, id, boost) {
    const style = styles[id % 4][i % 3]
    const pad = deck(
      x,
      max(height(x, z) + 0.64, boost ? 8.1 : 6.55 + 1.1 * (1 - cos(i * 1.15))),
      z,
      boost ? 6.8 : i % 4 ? 7.15 : 8.8,
      style,
      i,
      hue(id),
    )
    pad.lane = id
    if (boost) power(pad, 'dash')
    return pad
  }
  function buildLane(pts, id, mid, fast) {
    const decks = []
    for (const [i, p] of pts.entries()) {
      if (fast && i === mid) continue
      const { x, z } = p
      if (platforms.some((q) => abs(q.x - x) < (q.w + 6) / 2 && abs(q.z - z) < (q.d + 6) / 2))
        continue
      if (height(x, z) > 9.2) continue
      const boost = fast && abs(i - mid) === 1
      decks.push(placeDeck(x, z, i, id, boost))
    }
    return decks
  }
  function markCrossing(decks, id, fast) {
    if (decks.length < 2) throw Error('No crossing ' + id)
    const a = decks[Math.floor(decks.length * 0.2)],
      b = decks[Math.floor(decks.length * 0.8)]
    if (id < 29) for (const p of [a, b]) token(21, p)
    const pair = decks.filter((p) => p.launch)
    if (pair.length === 2) {
      pair[0].dashTo = pair[1]
      pair[1].dashTo = pair[0]
    }
    if (id % 3 === 2 && decks.length >= 5 && !fast)
      practice('Reef relay ' + (id + 1), 'Sprint the buoy line', decks)
    for (const p of [decks[0], decks.at(-1)]) sign(p.x + 2.6, p.y, p.z + 2.8, hue(id))
  }
  lanes.forEach((knots, id) => {
    const length = curve(knots, 45).reduce((s, p, j, a) => s + (j ? p.distanceTo(a[j - 1]) : 0), 0)
    const pts = curve(knots, Math.round(length / 12.8))
    const mid = Math.floor(pts.length / 2),
      fast = id % 4 === 0
    // Keep the dash just inside full reach even across a bend.
    if (fast) dashGap(pts, mid)
    const decks = buildLane(pts, id, mid, fast)
    markCrossing(decks, id, fast)
  })
}
