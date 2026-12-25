// Extra pickups for playing around with. Solving a puzzle adds that power's
// spots to every world, away from the places that already need one.
const spots = [
  {
    jump: [
      [-128, 7.7, -56],
      [-56, 130.7, -224],
      [136, 6.6, -264],
      [104, 7.3, -72],
      [-280, 11.6, 200],
      [248, 25.9, -160],
      [24, 7.8, 176],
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
      [-1.7, 55.3, 96.7],
      [29.8, 40.3, -94.8],
      [68.4, 45.9, 64.4],
      [-79.2, 51.8, 37],
      [-42.5, 64, 75.2],
      [98.5, 39.9, -40.8],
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
      [376, 10, -400],
      [-320, 13.9, -96],
      [408, 13.7, 376],
      [-368, 8.5, -400],
      [440, 10.4, 128],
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

export function createSpares({ region, session, abilities, tide }) {
  function add(kind) {
    for (const [x, y, z] of spots[region.worldIndex][kind])
      if (kind === 'surf') abilities.placeRun(x, y, z, tide.runToken())
      else abilities.place(kind, x, y, z)
  }
  return {
    // Every solved power when a world loads, or one power as its puzzle ends.
    place(kind) {
      if (session.mode) return
      for (const each of kind ? [kind] : ['jump', 'dash', 'surf']) if (tide.has(each)) add(each)
    },
  }
}
