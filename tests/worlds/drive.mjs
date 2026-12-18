import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 const results=[]
 for(const [id,line] of routes.entries())for(const dir of [-1,1]){
 const road=dir===1?line:line.slice().reverse()
 spawn();resetInput();player.yaw=0
 const {x,z}=road[0]
 pos.set(x,height(x,z),z);player.apex=pos.y;player.ground=fieldFloor
 setTouchSprint(true);let j=1
 for(let n=0;n<road.length*26&&j<road.length;n++){
 const p=road[j],dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz)
 if(d<1.5){j++;continue}
 controls.stickX=dx/d;controls.stickZ=dz/d
 step(1/120)
 if(player.crash||player.swimming)break
 }
 if(j<road.length)results.push([id,dir,j,...pos.toArray().map(Math.round),player.ground?.kind,player.swimming])
 }
 return results

}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 const failures=await page.evaluate(()=>window.test())
 if(failures.length)throw Error(JSON.stringify(failures))
 console.log('Every road passed in both directions')
}finally{await browser.close()}
