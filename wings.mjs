import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await page.route('**/main.js*',async route=>{
const response=await route.fetch()
const source=await response.text()
await route.fulfill({response,body:source+'\nwindow.test='+run.toString()})
})
function run(){
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx,vy,vz,contact,ground,climb,wallTime}))}
 for(const id of [27,28]){
 build(id)
 let jumped=false
 for(let n=0;n<8000&&!won;n++){
 const p=gateAt(),d=Math.hypot(pos.x-p.x,pos.z-p.z)
 yaw=Math.atan2(pos.x-p.x,pos.z-p.z)
 stickZ=!flight?-1:id===27&&flight==='land'?T.MathUtils.clamp((7-3*d/Math.max(1,pos.y-p.y))/5,-1,1):0
 if(!jumped&&pos.z< -5){buffer=.16;jumped=true}
 if(!flight&&jumped&&pos.y-below()>10)(id===27?toggleGlider:toggleSuit)()
 tick()
 assert(!wipe&&!crash,'course '+id+' target '+nextGate+' flight '+flight)
 }
 assert(won&&score===5,'finish '+id+' '+score)
 results.push([id,elapsed,passed,score])
 }
 build(11)
 for(const test of ['glide','respawn','chute','keyboard','late']){
 if(test!=='glide')build(11)
 let jumped=false,restored=false,delay=0
 for(let n=0;n<12000&&!won;n++){
 const p=route[nextGate/4-1]
 const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz),drop=pos.y-p.y
 const keyboard=test==='keyboard'||test==='late'
 if(!keyboard)yaw=Math.atan2(-dx,-dz)
 else if(n%18===0){
 const turn=Math.atan2(-dx,-dz)-yaw
 const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
 stickX=Math.abs(angle)>.13?-Math.sign(angle):0
 }
 stickZ=flight?keyboard&&p.hoop?-1:0:-1
 if(!jumped&&pos.z< -5){buffer=.15;jumped=true}
 if(!flight&&jumped&&pos.y-below()>10&&(test!=='late'||++delay>50))toggleSuit()
 if(flight==='glide'&&(!p.hoop&&d<drop*2.15+14||test==='chute'&&passed>0))toggleGlider()
 if(flight==='land')stickZ=T.MathUtils.clamp((7-3*d/Math.max(1,drop))/5,-1,1)
 tick()
 assert(!crash&&!wipe,'lost '+test+' '+nextGate+' '+flight+' '+drop)
 if(test==='respawn'&&passed===2&&!restored){
 requestRespawn();tick(120)
 assert(flight==='glide'&&nextGate===20&&!ground,'air respawn')
 restored=true
 }
 }
 assert(won&&passed===3,'incomplete '+test)
 if(test==='keyboard'||test==='late')assert(score===7,'air collections '+test)
 results.push([test,elapsed,passed,score])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
