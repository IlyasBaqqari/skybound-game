import { injectMain } from './browser.mjs'

export function instrumentStudio(page) {
  return injectMain(
    page,
    `
    window.studioProbe={
      water(x,z){return [water.wet(x,z),water.waterAt(x,z)]},
      lava(x,y,z){pos.set(x,y,z);player.vy=0},
      burning(){return !!player.crash?.burning},
      height(x,z){return height(x,z)},
      deck(x,z){return platforms.find(p=>p.x===x&&p.z===z)?.y}
    }
  `,
  )
}
