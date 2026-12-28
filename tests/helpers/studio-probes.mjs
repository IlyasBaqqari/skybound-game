import { injectMain } from './browser.mjs'

export function instrumentStudio(page) {
  return injectMain(
    page,
    `
    import {mechanics as rules} from '/src/core/mechanics.js'
    window.studioProbe={
      lavaBurns(on){rules.lava.burns=on},
      basinPoint(){
        for(let x=-25;x<=25;x++)for(let z=-25;z<=25;z++){
          const body=surface.liquidAt?.(x,z)
          if(body&&!body.natural&&body.level-height(x,z)>2)return [x,body.level,z]
        }
        return []
      },
      water(x,z){return [water.wet(x,z),water.waterAt(x,z)]},
      lava(x,y,z){pos.set(x,y,z);player.vy=0},
      drop(x,y,z){pos.set(x,y,z);player.vy=0;player.ground=null;player.apex=y},
      runner(){return {x:pos.x,y:pos.y,z:pos.z,swimming:player.swimming,bed:height(pos.x,pos.z)}},
      flooded(){let n=0;for(let i=0;i<surface.grid.stride*surface.grid.zGrid.length;i++)n+=surface.flooded[i];return n},
      burning(){return !!player.crash?.burning},
      height(x,z){return height(x,z)},
      collectibles(){return rings.filter(r=>r.position.y>-9000).map(r=>({area:r.area?.name,color:r.area?.color,x:r.position.x,z:r.position.z}))},
      raised(){
        for(let x=-40;x<=40;x++)for(let z=-40;z<=40;z++){
          const body=surface.liquidAt?.(x,z)
          if(body&&!body.natural&&body.level-height(x,z)>1.6)return {x,z,level:body.level,bed:height(x,z)}
        }
      },
      place(){return navigation.resolveArea?.(undefined,pos)?.name},
      boxes(){return platforms.map(({x,y,z,w,d,bottom})=>({x,y,z,w,d,bottom}))},
      deck(x,z){return platforms.find(p=>p.x===x&&p.z===z)?.y}
    }
  `,
  )
}
