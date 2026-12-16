import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:960,height:590}})
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 const source=await response.text()
 await route.fulfill({response,body:source+'\nwindow.look='+look.toString()})
})
function look([x,y,z,angle,pitchVal,level,gear]){
 if(mode!==level)build(level);
 if(y===null)y=height(x,z)
 if(gear==='trail'){const v=highland.getPointAt(x),d=highland.getTangentAt(x);x=v.x;z=v.z;y=height(x,z);angle=Math.atan2(-d.x,-d.z);gear=null}
 paused=true;pos.set(x,y,z);camY=y;yaw=runner.rotation.y=angle;pitch=pitchVal
 clearFlight()
 if(gear){flight=gear;ground=null;deploy=3;suit.visible=true;canopy.visible=gear==='land';fly(.001,0,0)}
 frame(performance.now())
}
try{
 await page.goto('http://localhost:3000')
 const shots={vista:[-38,162,-211,-2.25,.5,0],ridge:[.395,0,0,0,.24,0,'trail'],mountain:[-41,54,-66,0,-.19,0],canyon:[-214,34,110,Math.PI,.49,0],launch:[0,368.813,-36,-.21,.41,4]}
 for(const [name,args] of Object.entries(shots)){
  await page.evaluate(args=>window.look(args),args)
 await page.screenshot({path:'/tmp/'+name+'3.jpg'})
 }
}finally{await browser.close()}
