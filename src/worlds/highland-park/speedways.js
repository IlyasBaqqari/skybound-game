// Take-offs are spaced for 15–19 m/s. Long runouts let a player land
// early, save an edge jump, or carry a sprint into the next bend.
export const lines = [
  [
    'Wake Line',
    'pier',
    [-159, 10],
    [-172, 10],
    [-189, 10],
    [-206, 10],
    [-223, 10],
    [-240, 10],
    [-257, 10],
    [-274, 10],
    [-290, 10],
  ],
  [
    'Lost Causeway',
    'arch',
    [-283, -15],
    [-267, -22],
    [-251, -28],
    [-234, -30],
    [-217, -26],
    [-201, -19],
    [-185, -16],
    [-168, -18],
    [-154, -28],
  ],
  [
    'Reed Slalom',
    'isle',
    [-160, 37],
    [-172, 31],
    [-189, 32],
    [-204, 42],
    [-220, 46],
    [-236.7, 39.3],
    [-251, 30],
    [-268, 32],
    [-283, 41],
  ],
  [
    'Marsh Skim',
    'isle',
    [-163, 250],
    [-149, 260],
    [-134, 269],
    [-117, 272],
    [-101, 267],
    [-85, 260],
    [-68, 259],
    [-52, 266],
  ],
  [
    'Tide Mill',
    'pier',
    [269, -48],
    [275, -32],
    [281, -15],
    [280, 2],
    [270, 17],
    [269, 35],
    [278, 50],
    [283, 67],
  ],
  [
    'Snowmelt',
    'arch',
    [65, -209],
    [79, -199],
    [96, -195],
    [110.2, -203.3],
    [127, -211],
    [144, -209],
    [159, -199],
    [174, -189],
    [192, -187],
  ],
  [
    'Orchard Express',
    'log',
    [34, 238],
    [50, 232],
    [67, 230],
    [84, 234],
    [101, 241],
    [118, 242],
    [135, 238],
    [151, 234],
  ],
  [
    'Westcut',
    'arch',
    [-297, -197],
    [-291, -182],
    [-279, -169],
    [-264, -162],
    [-248, -155],
    [-232, -148],
    [-224, -133],
  ],
  [
    'Headwaters',
    'log',
    [-65, -52],
    [-49, -63],
    [-32, -70],
    [-15, -73],
    [2, -69],
    [19, -73],
    [36, -81],
    [53, -85],
    [70, -79],
    [86, -72],
  ],
  [
    'South Bank',
    'pier',
    [-198, 204],
    [-181, 205],
    [-165, 199],
    [-149, 193],
    [-132, 195],
    [-116, 199],
    [-101, 207],
    [-86, 216],
  ],
  ['Spillway', 'pier', [14, 30], [16, 47], [23, 62], [36, 74], [49, 85], [65, 91], [81, 96]],
]
// Grades are independent of the lake bed or the ravine underneath.
const profiles = [
  [9, 9, 9, 9, 9, 9, 9, 9, 9],
  [10, 11, 12, 13, 14, 14, 13, 12, 12],
  [11, 10, 9, 8, 8, 9, 10, 9, 9],
  [9, 10, 10, 10, 9, 10, 11, 12],
  [9, 10, 11, 10, 10, 10, 10, 9],
  [45, 42, 39, 36, 34, 32, 31, 30, 30],
  [12, 13, 14, 13, 12, 12, 12, 12],
  [35, 32, 30, 28, 26, 25, 24],
  [22, 20, 19, 18, 17, 16, 15, 14, 14, 13],
  [25, 24, 23, 22, 21, 20, 19, 18],
  [16, 17, 16, 15, 13, 11, 9],
]
export const courses = lines.map(([name, kind, ...points], index) => ({
  name,
  kind,
  points: points.map(([x, z], i) => ({ x, z, y: profiles[index][i] })),
}))
// Cut rock back from the jumps, and bank the natural approaches into
// the first and last spans. Keep the deep channels beneath the course.
const nearby = new Map()
for (const { points } of courses)
  points.forEach(({ x, z, y }, i) => {
    for (let u = Math.floor((x - 18) / 16); u <= Math.floor((x + 18) / 16); u++)
      for (let v = Math.floor((z - 18) / 16); v <= Math.floor((z + 18) / 16); v++) {
        const key = u * 100 + v
        if (!nearby.has(key)) nearby.set(key, [])
        nearby.get(key).push({ x, z, y, end: i === 0 || i === points.length - 1 })
      }
  })
export function approachTerrain(x, z, h) {
  const list = nearby.get(Math.floor(x / 16) * 100 + Math.floor(z / 16))
  if (!list || h < 5) return h
  for (const p of list) {
    const d = Math.hypot(x - p.x, z - p.z)
    if (d > 18) continue
    const t = Math.max(0, Math.min(1, (18 - d) / 11))
    const bench = p.y - (p.end ? 1.25 : 2.8)
    h += (p.end ? bench - h : Math.min(0, bench - h)) * t * t * (3 - 2 * t)
  }
  return h
}
