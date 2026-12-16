import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:640}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const res=await route.fetch()
 await route.fulfill({response:res,body:await res.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 await page.evaluate(()=>window.qa.fresh())
 for(const [width,height] of [[360,640],[390,844],[740,360],[844,390]]){
 await page.setViewportSize({width,height})
 await page.evaluate(()=>window.qa.draw())
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/sky-token'+width+'.jpg',quality:88})
 assert.equal(await page.isVisible('#activate'),false)
 }
 await page.evaluate(()=>window.qa.walk())
 assert.equal(await page.isVisible('#activate'),true)
 const b=await page.locator('#activate').boundingBox()
 await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
 assert.equal(await page.evaluate(()=>window.qa.timer()),10.5)
 await page.evaluate(()=>window.qa.otherCourses())
 assert.deepEqual(errors,[])
 console.log('All levels, fresh inventory, touch pickup and return to open world passed')
}finally{await browser.close()}

function harness(){
 const check=(v,label)=>{if(!v)throw Error('Level '+mode+' · '+label)}
 const tick=n=>{for(let j=0;j<n;j++)step(1/120)}
 return {
 fresh(){build(16);check(!abilities.capacity,'fresh save');tick(90)},
 draw(){resize();frame(previous)},
 walk(){
 stickZ=-1;tick(60);stickZ=0;tick(60);frame(previous)
 check(!surfTime&&abilities.armed==='surf'&&ground===start,'stored run')
 },
 timer(){return surfTime},
 otherCourses(){
 build(8)
 // Land on the pads in order with no powers unlocked in the playground.
 for(const p of abilities.items.filter(i=>i.pad)){
 ground=null;pos.set(p.x,p.pad.y,p.z);finishLanding(p.pad)
 check(!abilities.auto&&abilities.armed===p.kind,'pickup '+p.kind)
 }
 check(abilities.stack.join()==='dash,jump,dash,jump','four slots')
 for(const kind of ['jump','dash']){
 pressPower();tick(150)
 check(Math.abs(abilities.distance-(kind==='jump'?35:30))<1e-6,'full '+kind+' at '+abilities.distance)
 releasePower()
 check(kind==='jump'?boostJump:dash,'release '+kind)
 }
 for(let l=1;l<=names.length;l++){
 build(l)
 abilities.link(3);abilities.gain(12);hud()
 check(!bolts.length&&!abilities.points&&!abilities.armed,'pickup only')
 check($('points').hidden&&$('pick').hidden,'hidden Flow')
 }
 build(0)
 check(bolts.length&&!abilities.capacity&&!abilities.armed,'return to Highland')
 }
 }
}
