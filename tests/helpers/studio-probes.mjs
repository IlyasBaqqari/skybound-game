import { injectMain } from './browser.mjs'

export function instrumentStudio(page) {
  return injectMain(
    page,
    `
    import {mechanics as rules} from '/src/core/mechanics.js'
    import {hazeAt as hazeProbe} from '/src/core/view.js'
    import {layer as fogLayer,veil} from '/src/core/art.js'
    window.studioProbe={
      // How thick the fog was in the last picture, and what it is on the ground.
      fog(){return {density:display.scene.fog.density,ground:hazeProbe(region.climate,region.mist??1,session.mode,14),layer:[...fogLayer],veil:[...veil.value]}},
      lavaBurns(on){rules.lava.burns=on},
      basinPoint(){
        for(let x=-25;x<=25;x++)for(let z=-25;z<=25;z++){
          const body=surface.liquidAt?.(x,z)
          if(body&&!body.natural&&body.level-height(x,z)>2)return [x,body.level,z]
        }
        return []
      },
      liquid(x,z){const body=surface.liquidAt?.(x,z);return body&&{kind:body.kind,level:body.level,sea:!!body.natural}},
      water(x,z){return [water.wet(x,z),water.waterAt(x,z)]},
      lava(x,y,z){pos.set(x,y,z);player.vy=0},
      drop(x,y,z){pos.set(x,y,z);player.vy=0;player.ground=null;player.apex=y},
      runner(){return {x:pos.x,y:pos.y,z:pos.z,swimming:player.swimming,bed:(surface.land??height)(pos.x,pos.z)}},
      flooded(){let n=0;for(let i=0;i<surface.grid.stride*surface.grid.zGrid.length;i++)n+=surface.flooded[i];return n},
      burning(){return !!player.crash?.burning},
      // What the player has here, and when each pickup is back.
      kit(){return {slots:abilities.slots,stack:[...abilities.stack],lent:abilities.borrowed?.kind??null,
        badges:['jump','dash','surf'].map(k=>abilities.owns(k)?abilities.level(k):0),
        gear:equipment.current,choice:equipment.available,waits:abilities.items.map(p=>p.held?'held':+p.cooldown.toFixed(1))}},
      // Step onto a spot for a moment, with the game run by hand.
      touch(x,y,z){pos.set(x,y,z);player.vx=player.vy=player.vz=0;for(let i=0;i<6;i++)step(1/120)},
      restart(){build(session.mode)},
      // Where an original level starts, and its gates in order.
      course(){return [race.start,...route.filter(p=>p.order%4===0&&!p.gone)].map(p=>[p.x,p.y,p.z,p.heading??0])},
      fail(){spawn()},
      // Where the editor looks from, taken from the next picture it draws.
      lookout(){return new Promise(done=>{
        const {scene}=display,was=scene.onBeforeRender
        scene.onBeforeRender=(_,__,{position:{x,y,z}})=>{scene.onBeforeRender=was;done({x,y,z})}
        dispatchEvent(new Event('resize'))
      })},
      filled(x,y,z){return surface.grid.volumeSolid?.(x,y,z)??null},
      // Stand somewhere in first person, and give how far the view ends up from the runner's head.
      eyes(x,y,z,yaw,on=true){
        controls.firstPerson=on;pos.set(x,y,z);player.yaw=yaw;player.vx=player.vy=player.vz=0;player.pitch=.35
        return new Promise(done=>setTimeout(()=>done({on:firstPerson.on,
          up:camera.position.y-pos.y,off:Math.hypot(camera.position.x-pos.x,camera.position.z-pos.z),y:pos.y}),900))
      },
      height(x,z){return height(x,z)},
      collectibles(){return rings.filter(r=>r.position.y>-9000).map(r=>({area:r.area?.name,color:r.area?.color,x:r.position.x,z:r.position.z}))},
      raised(){
        for(let x=-40;x<=40;x++)for(let z=-40;z<=40;z++){
          const body=surface.liquidAt?.(x,z)
          if(body&&!body.natural&&body.level-height(x,z)>1.6)return {x,z,level:body.level,bed:height(x,z)}
        }
      },
      // Run the game by hand from a spot, heading for another, and note where the runner goes.
      drive({from,to,y,sprint=false,hold=['KeyW'],jump=[],turn=[],seconds=2,speed=0,surf=0,dash=0,fall=0,lift=0}){
        const angle=(a,b)=>Math.atan2(a[0]-b[0],a[1]-b[1])
        resetInput();spawn();pos.set(from[0],0,from[1])
        pos.y=y??height(from[0],from[1]);player.ground=y===undefined?fieldFloor:null
        if(y===undefined)pos.y=height(from[0],from[1])
        player.apex=pos.y;player.yaw=angle(from,to);player.vy=0
        player.vx=-Math.sin(player.yaw)*speed;player.vz=-Math.cos(player.yaw)*speed
        if(surf)powerState.surfTime=surf
        for(const key of hold)keys.add(key)
        controls.touchSprint=sprint
        if(fall)player.apex+=fall
        if(lift)player.vy=lift
        if(dash){powerState.dash=plotDash(dash,player.yaw);player.ground=null}
        const trace=[];let still=0
        for(let i=0;i<seconds*120;i++){
          if(jump.includes(i))player.buffer=.19
          for(const [at,by] of turn)if(at===i)player.yaw+=by
          const x=pos.x,z=pos.z;step(1/120)
          if(Math.hypot(pos.x-x,pos.z-z)<.01)still++
          trace.push({x:pos.x,y:pos.y,z:pos.z,v:Math.hypot(player.vx,player.vz),
            on:!!player.ground,slide:player.sliding,slip:player.slipping,swim:player.swimming,vault:!!player.climb,
            run:!!player.wallSide||player.wallPose.amount>.2,crash:!!player.crash,out:player.crash?.out.toArray(),floor:height(pos.x,pos.z)})
        }
        keys.clear();controls.touchSprint=false
        return {trace,still}
      },
      place(){return navigation.resolveArea?.(undefined,pos)?.name},
      boxes(){return platforms.map(({x,y,z,w,d,bottom})=>({x,y,z,w,d,bottom}))},
      // The outer edges of the scenery drawn inside a box, to the centimetre.
      drawn(low,high){
        const least=[Infinity,Infinity,Infinity],most=[-Infinity,-Infinity,-Infinity],at=pos.clone()
        display.scene.updateMatrixWorld()
        display.scene.traverseVisible(o=>{
          if(!o.userData.pieces)return
          const spots=o.geometry.attributes.position
          for(let i=0;i<spots.count;i++){
            const p=at.fromBufferAttribute(spots,i).applyMatrix4(o.matrixWorld).toArray()
            if(p.some((n,k)=>n<low[k]||n>high[k]))continue
            p.forEach((n,k)=>{least[k]=Math.min(least[k],n);most[k]=Math.max(most[k],n)})
          }
        })
        return least[0]===Infinity?[]:[...least,...most].map(n=>+n.toFixed(2))
      },
      solid(x,z){return platforms.some(p=>p.kind!=='tree'&&collision.inside(p,{x,z}))},
      deck(x,z){return platforms.find(p=>p.x===x&&p.z===z)?.y}
    }
  `,
  )
}
