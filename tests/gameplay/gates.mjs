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
 // Reach every platform directly. No approach markers, gear, takeoff, wall
 // contact or power release should be necessary. Test entering from either side.
 for(const l of [1,4,9,10,11,12,13]){
 build(l)
 for(let order=4;order<=gateCount()*4;order+=4){
 const p=gateAt()
 assert(p.order===order,'target '+l+' '+order)
 if(p.hoop){
 const side=order%8?1:-1
 pos.set(p.x+side*p.nx,p.y-1,p.z+side*p.nz)
 player.ground=null;player.vy=-1;player.apex=pos.y
 for(const state of ['', 'opening']){
 player.flight=state;player.deploy=0
 checkProgress()
 assert(race.nextGate===order,'freefall or deploying '+order)
 }
 player.flight=order%8?'glide':'land'
 player.deploy=player.flight==='glide'?OPEN_SUIT:OPEN_CHUTE
 }else if(order%8===0){
 pos.set(p.x,p.y,p.z);player.ground=p;player.apex=pos.y;player.vy=0
 }else{
 pos.set(p.x+p.w/2+1,p.y+.6,p.z)
 player.ground=null;player.apex=pos.y;player.vy=1
 }
 if(p.wave){
 checkProgress()
 assert(race.nextGate===order,'water gate needs Super Run')
 startSurf(20)
 }
 player.vx=player.vz=0
 tick()
 if(p.wave)endSurf()
 assert(race.nextGate===order+4,'proximity '+l+' '+order)
 player.flight=''
 if(p.kind==='check')assert(race.checkpoint===p,'checkpoint '+l+' '+order)
 }
 assert(race.passed===checkpoints()&&race.won,'finish '+l)
 results.push(l)
 }
 build(9)
 const target=gateAt()
 pos.set(target.x,target.y+6,target.z);player.ground=null;player.apex=pos.y
 tick()
 assert(race.nextGate===4,'too high')
 pos.y=target.y;abilities.store('dash');pressPower()
 tick(6)
 assert(powerState.hover&&race.nextGate===8,'register during charge exactly once')
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
