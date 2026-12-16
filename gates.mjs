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
 ground=null;vy=-1;apex=pos.y
 for(const state of ['', 'opening']){
 flight=state;deploy=0
 checkProgress()
 assert(nextGate===order,'freefall or deploying '+order)
 }
 flight=order%8?'glide':'land'
 deploy=flight==='glide'?OPEN_SUIT:OPEN_CHUTE
 }else if(order%8===0){
 pos.set(p.x,p.y,p.z);ground=p;apex=pos.y;vy=0
 }else{
 pos.set(p.x+p.w/2+1,p.y+.6,p.z)
 ground=null;apex=pos.y;vy=1
 }
 if(p.wave){
 checkProgress()
 assert(nextGate===order,'water gate needs Super Run')
 startSurf(20)
 }
 vx=vz=0
 tick()
 if(p.wave)endSurf()
 assert(nextGate===order+4,'proximity '+l+' '+order)
 flight=''
 if(p.kind==='check')assert(checkpoint===p,'checkpoint '+l+' '+order)
 }
 assert(passed===checkpoints()&&won,'finish '+l)
 results.push(l)
 }
 build(9)
 const target=gateAt()
 pos.set(target.x,target.y+6,target.z);ground=null;apex=pos.y
 tick()
 assert(nextGate===4,'too high')
 pos.y=target.y;abilities.store('dash');pressPower()
 tick(6)
 assert(hover&&nextGate===8,'register during charge exactly once')
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
