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
 for(const [id,line] of routes.entries())for(const dir of [-1,1]){
 const road=dir===1?line:line.slice().reverse()
 spawn();resetInput();yaw=0
 const {x,z}=road[0]
 pos.set(x,height(x,z),z);apex=pos.y;ground=fieldFloor
 setTouchSprint(true);let j=1
 for(let n=0;n<road.length*26&&j<road.length;n++){
 const p=road[j],dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz)
 if(d<1.5){j++;continue}
 stickX=dx/d;stickZ=dz/d
 step(1/120)
 if(crash||swimming)break
 }
 if(j<road.length)results.push([id,dir,j,...pos.toArray().map(Math.round),ground?.kind,swimming])
 }
 return results

}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 const failures=await page.evaluate(()=>window.test())
 if(failures.length)throw Error(JSON.stringify(failures))
 console.log('Every road passed in both directions')
}finally{await browser.close()}
