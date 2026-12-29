// Extra pickups for playing around with. Solving a puzzle adds that power's
// spots to every world, away from the places that already need one. Each Super
// Jump sits beside a deck that one charge stage can reach.
const spots = [
  {
    jump: [
      [14.8, 14, -24.9],
      [270.8, 54, -247.2],
      [-127.7, 11.7, 202.5],
      [-24.1, 107.5, -258.6],
      [-190.1, 37.9, -101.3],
      [298.8, 8, 12],
      [168.7, 20, -108.2],
      [79.4, 6.6, 242],
      [36, 7.2, 82.5],
      [-137, 7.7, 66.4],
      [-269.5, 25.4, -169],
      [-260.6, 7, -28],
      [-12, 10, 245],
      [-55.5, 17.4, -57.5],
    ],
    dash: [
      [-102.5, 10.5, 40.8],
      [-219.9, 9.4, 146.8],
      [51.1, 7.8, 118.1],
      [168.3, 30.1, -96.8],
      [-130.1, 10, 272],
      [19.5, 17, -34],
      [148.5, 15, 28.5],
    ],
    surf: [
      [-280, 8.6, -24],
      [-272, 8.5, 240],
      [-240, 44.9, -280],
      [-168, 36.8, -144],
      [-144, 12, 48],
      [-80, 7.7, 240],
      [-40, 15.1, -64],
    ],
  },
  {
    jump: [
      [-286.7, 52, 272.3],
      [292, 68, -229],
      [210.6, 8, -106.2],
      [-252.7, 34, 73.7],
      [70.1, 33, 69.4],
      [265.4, 8, -34.2],
      [79, 33, -69.6],
      [218.4, 68, -193.8],
      [-29.5, 33, 100],
      [224, 68, -267.1],
      [-213, 51.9, 223.5],
      [-163.9, 22.3, 55.8],
      [-88.3, 23.3, 92.5],
      [267.8, 8, -115.4],
    ],
    dash: [
      [-239, 38.4, 81.5],
      [255.5, 75.1, -213.5],
      [-266, 55, 279.5],
      [-263.9, 8.3, -77.4],
      [89.9, 48.8, 48.5],
      [-94.5, 43, -199.5],
      [-74.4, 36, 81.2],
    ],
    surf: [
      [-280, 48, -240],
      [-280, 34.1, 40],
      [-200, 8, -112],
      [-112, 42, -240],
      [-104, 9.1, 168],
      [32, 36, 232],
      [216, 8.3, -128],
    ],
  },
  {
    jump: [
      [345.1, 12.7, 391.7],
      [327.3, 21.2, 256],
      [-438.9, 12.2, -304.5],
      [-302.6, 13.6, -430.5],
      [-75.9, 26.1, -317.1],
      [391.1, 10.9, 104.8],
      [-214.8, 14.7, 101.6],
      [-192.5, 13.9, -87.1],
      [-447, 12.9, -232.2],
      [278.1, 8.9, 392.6],
      [-313, 18.6, -121],
      [-397, 8.9, 90.4],
      [270.6, 22, 229.1],
      [-228.5, 23.9, -154.9],
      [365.4, 13.9, 50.2],
      [112.8, 21.5, -219.6],
    ],
    dash: [
      [403.3, 53.8, -89.6],
      [408.9, 7.2, 264.8],
      [-301.2, 7.8, 259.1],
      [258.2, 7.3, -49],
      [391.6, 7.8, -253.8],
    ],
    surf: [
      [-392, 7.2, -384],
      [-296, 23, -144],
      [-144, 16.6, -152],
      [8, 33.1, -40],
    ],
  },
]

export function createSpares({ region, session, abilities }) {
  const placed = { jump: [], dash: [], surf: [] }
  function add(kind) {
    const before = abilities.items.length
    for (const [x, y, z] of spots[region.worldIndex]?.[kind] ?? [])
      if (kind === 'surf') abilities.placeRun(x, y, z)
      else abilities.place(kind, x, y, z)
    placed[kind] = abilities.items.slice(before)
  }
  function remove(kind) {
    for (const { root } of placed[kind]) root.removeFromParent()
    abilities.items = abilities.items.filter((item) => !placed[kind].includes(item))
    placed[kind] = []
  }
  return {
    // Match the pickups to the powers the player owns. It runs when a world
    // loads and when a puzzle is finished, and is safe to repeat.
    refresh() {
      if (session.mode) return
      for (const kind in placed) {
        const here = placed[kind].some((item) => abilities.items.includes(item))
        if (abilities.owns(kind) && !here) add(kind)
        else if (!abilities.owns(kind) && here) remove(kind)
      }
    },
    // Studio only shows them in a playtest.
    clear() {
      for (const kind in placed) remove(kind)
    },
  }
}
