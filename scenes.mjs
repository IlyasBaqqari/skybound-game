import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:960,height:590}})
page.on('pageerror',console.error)
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 const source=await response.text()
 await route.fulfill({response,body:source+'\nwindow.look='+look.toString()})
})
function look([x,y,z,angle,pitchVal,level,gear]){
 if(mode!==level)build(level)
 paused=true;pos.set(x,y,z);camY=y;yaw=runner.rotation.y=angle;pitch=pitchVal
 clearFlight()
 if(gear){flight=gear;ground=null;deploy=3;suit.visible=true;canopy.visible=gear==='land';fly(.001,0,0)}
 frame(performance.now())
}
try{
 await page.goto('http://localhost:3000')
 const shots={peak:[-19,175.5,-221,-2.32,.47,0],glide:[15,146,-185,-2.32,.48,0,'glide'],town:[155,26,-43,-.18,.4,0,'land'],forest:[-126,38,-107,.7,.34,0],level:[0,0,0,0,.24,1],roofs:[63,7.7,-21,-1.57,.34,1]}
 for(const [name,args] of Object.entries(shots)){if(!["peak","glide","level"].includes(name))continue
 await page.evaluate(args=>window.look(args),args)
 await page.screenshot({path:'/tmp/'+name+'3.jpg'})
 }
}finally{await browser.close()}
