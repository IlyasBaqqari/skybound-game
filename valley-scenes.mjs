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
 swimming=x===68;paused=true;pos.set(x,y,z);camY=y;yaw=runner.rotation.y=angle;pitch=pitchVal
 clearFlight()
 if(gear){flight=gear;ground=null;deploy=3;suit.visible=true;canopy.visible=gear==='land';fly(.001,0,0)}
 frame(performance.now())
}
try{
 await page.goto('http://localhost:3000')
 const shots={keep:[-255,46,-213,0,.04,0],lake:[66,40,176,0,.52,0],view:[37,61,168,-.32,.75,0],road:[-18,10,109,-1.9,.33,0],pool:[68,4.1,111,3.14,.1,0],court:[153,12,40,0,.13,0],village:[-218,81,-205,.75,.65,0],cloud:[-38,130,-250,0,.4,0]}
 for(const [name,args] of Object.entries(shots)){
  await page.evaluate(args=>window.look(args),args)
 await page.screenshot({path:'/tmp/'+name+'3.jpg'})
 }
}finally{await browser.close()}
