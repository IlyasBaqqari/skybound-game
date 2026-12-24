import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage({viewport:{width:960,height:590}})
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
await injectMain(page,'window.look='+look.toString())
function look([x,y,z,angle,pitchVal,level,gear]){
 if(session.mode!==level)build(level);
 if(y===null)y=height(x,z)
 if(gear==='trail'){const v=highland.getPointAt(x),d=highland.getTangentAt(x);x=v.x;z=v.z;y=height(x,z);angle=Math.atan2(-d.x,-d.z);gear=null}
 player.swimming=x===68;session.paused=true;pos.set(x,y,z);player.camY=y;player.yaw=runner.rotation.y=angle;player.pitch=pitchVal
 clearFlight()
 if(gear){player.flight=gear;player.ground=null;player.deploy=3;suit.visible=true;canopy.visible=gear==='land';fly(.001,0,0)}
 if(level===1)transition.wipe=.19
 frame(performance.now())
}
try{
 await page.goto(baseURL)
 const shots={mirror:[-152,75,79,.77,.66,0],wake:[-157,9,10,1.57,.24,0],start:[0,14,1,0,.22,0],brook:[-162,37,-23,-1,.48,0],arch:[106,54,-175,-2,.5,0],wetlands:[-102,32,241,-2.86,.64,0],wipe:[0,0,0,0,.25,1]}
 for(const [name,args] of Object.entries(shots)){
  await page.evaluate(args=>window.look(args),args)
 await page.screenshot({path:'test-artifacts/'+name+'3.jpg'})
 }
}finally{await browser.close()}
