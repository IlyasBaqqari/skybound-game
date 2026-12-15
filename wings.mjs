import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage()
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
 build(11)
 for(const test of ['glide','respawn','chute']){
 if(test!=='glide')build(11)
 let jumped=false,restored=false
 for(let n=0;n<12000&&!won;n++){
 const p=route[nextGate/4-1]
 const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz),drop=pos.y-p.y
 yaw=Math.atan2(-dx,-dz)
 stickZ=flight?0:-1
 if(!jumped&&pos.z< -5){buffer=.15;jumped=true}
 if(!flight&&jumped&&pos.y-below()>10)deployGear()
 if(flight==='glide'&&(!p.hoop&&d<drop*2.15+14||test==='chute'&&passed>0))deployGear()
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
 results.push([test,elapsed,passed])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
