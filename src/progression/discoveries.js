// Puzzle order is the saved bit order. Anchor each find to a landmark, not
// to the order or quantity of route collectibles. Heights follow the scenery.
export function discoveries(world, platforms, height, lightning) {
  const finds = []
  function surface(x, z) {
    let y = height(x, z)
    for (const p of platforms) {
      if (p.kind === 'tree' || p.y <= y) continue
      if (
        p.radius
          ? Math.hypot(x - p.x, z - p.z) < p.radius
          : Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2
      )
        y = p.y
    }
    return y
  }
  function hide(hint, x, z, y = surface(x, z)) {
    finds.push({ hint, x, y, z })
  }
  function scan(...spots) {
    for (const [x, z] of spots) lightning(x, surface(x, z), z)
  }
  if (world === 0) {
    hide('The streets look smaller from here.', 187, -103)
    hide('Even the pines have a front door.', -174, -95)
    hide('The clouds are underfoot.', -42.5, -214)
    hide('The wind goes round in circles.', 211.5, 158.5)
    hide('Think back to your first few jumps.', -13.8, -42)
    hide('The harvest sleeps under this roof.', -5, 243)
    hide('A light for those who lose their way.', 260, -231)
    hide('A guard once stood here.', -271, -225)
    // Entry side of the wall lesson, fountain, trailhead, last mountain
    // station, orchard stacks, mill yard, signal bridge and castle approach.
    scan(
      [19, -7.8],
      [164, -87],
      [-169, -83],
      [-72, -253],
      [-12, 255],
      [187, 171],
      [225, -237],
      [-262.5, -233.3],
    )
  } else if (world === 1) {
    hide('A maze of colours shades the traders.', -264, 62)
    hide('The moon has a twin in the water.', -137, 90)
    hide('The digging stopped when the water came.', 223, 235)
    hide('The midday sun wears a crown.', 0, 0)
    hide('Here the stars come a little closer.', 80, -252)
    hide('An echo lingers deep in the sand.', -82, -266)
    hide('Even in the desert, green takes root.', 285, -229)
    hide('A scrap of canvas among giants.', 238, -76)
    // Collect before the descent or the last switchback so the scan
    // reveals the goal from a useful vantage point.
    scan(
      [-225, 92],
      [-143, 110],
      [211, 263],
      [-13, -27],
      [95, -266],
      [-94, -231],
      [243, -213],
      [198, -64],
    )
  } else {
    hide('The ground breathes smoke.', -206, -275)
    hide('The whole town sets its watch by this.', -216.8, -152)
    hide('The waves always greet me first.', 425, 74)
    hide('A sailor’s guide on a moonless night.', -351, 351)
    hide('One voyage ended here for good.', -397, 99)
    hide('A roaring veil hides a quiet place.', -105, -330)
    hide('A bird would feel at home here.', 12, -61)
    hide('The mountain glows from within.', -264, -291)
    hide('Where the sea throws you skyward.', -453, -166, 29.5)
    hide('Bargains in the shade above the tide.', 123.4, 105)
    hide('These stones once guarded the coast.', -420, -316)
    hide('Time stands still on a cloudy day.', 144, -235)
    // The two Brasa lines have independent scouts. The ocean scan is
    // on the final approach rather than on a distant island.
    scan(
      [-222, -243],
      [-248, -142],
      [380, 122],
      [-353, 334],
      [-362, 134],
      [-125, -305],
      [-28, -43],
      [-297, -295],
      [117.8, 116],
      [-438, -290],
      [130.8, -211.5],
    )
    lightning(-455, 5, -92)
  }
  return finds
}
