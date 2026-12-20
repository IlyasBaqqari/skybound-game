import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx:player.vx,vy:player.vy,vz:player.vz,contact:player.contact,ground:player.ground,climb:player.climb,wallTime:player.wallTime}))}
 for(const id of [27,28]){
 build(id)
 let jumped=false
 for(let n=0;n<8000&&!race.won;n++){
 const p=gateAt(),d=Math.hypot(pos.x-p.x,pos.z-p.z)
 player.yaw=Math.atan2(pos.x-p.x,pos.z-p.z)
 controls.stickZ=!player.flight?-1:id===27&&player.flight==='land'?T.MathUtils.clamp((7-3*d/Math.max(1,pos.y-p.y))/5,-1,1):0
 if(!jumped&&pos.z< -5){player.buffer=.16;jumped=true}
 if(!player.flight&&jumped&&pos.y-below()>10)(id===27?toggleGlider:toggleSuit)()
 tick()
 assert(!transition.wipe&&!player.crash,'course '+id+' target '+race.nextGate+' flight '+player.flight)
 }
 assert(race.won&&race.score===5,'finish '+id+' '+race.score)
 results.push([id,race.elapsed,race.passed,race.score])
 }
 build(11)
 for(const test of ['glide','respawn','chute','keyboard','late']){
 if(test!=='glide')build(11)
 let jumped=false,restored=false,delay=0
 for(let n=0;n<12000&&!race.won;n++){
 const p=route[race.nextGate/4-1]
 const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz),drop=pos.y-p.y
 const keyboard=test==='keyboard'||test==='late'
 if(!keyboard)player.yaw=Math.atan2(-dx,-dz)
 else if(n%18===0){
 const turn=Math.atan2(-dx,-dz)-player.yaw
 const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
 controls.stickX=Math.abs(angle)>.13?-Math.sign(angle):0
 }
 controls.stickZ=player.flight?keyboard&&p.hoop?-1:0:-1
 if(!jumped&&pos.z< -5){player.buffer=.15;jumped=true}
 if(!player.flight&&jumped&&pos.y-below()>10&&(test!=='late'||++delay>50))toggleSuit()
 if(player.flight==='glide'&&(!p.hoop&&d<drop*2.15+14||test==='chute'&&race.passed>0))toggleGlider()
 if(player.flight==='land')controls.stickZ=T.MathUtils.clamp((7-3*d/Math.max(1,drop))/5,-1,1)
 tick()
 assert(!player.crash&&!transition.wipe,'lost '+test+' '+race.nextGate+' '+player.flight+' '+drop)
 if(test==='respawn'&&race.passed===2&&!restored){
 requestRespawn();tick(120)
 assert(player.flight==='glide'&&race.nextGate===20&&!player.ground,'air respawn')
 restored=true
 }
 }
 assert(race.won&&race.passed===3,'incomplete '+test)
 if(test==='keyboard'||test==='late')assert(race.score===7,'air collections '+test)
 results.push([session.mode,test,race.elapsed,race.passed,race.score])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 const results=await page.evaluate(()=>window.test())
 console.log('Flight finishes',JSON.stringify(results))
}finally{await browser.close()}
