import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:640}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 await page.evaluate(()=>window.qa.fresh())
 for(const [width,height] of [[360,640],[390,844],[740,360],[844,390]]){
 await page.setViewportSize({width,height})
 await page.evaluate(()=>window.qa.draw())
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/sky-token'+width+'.jpg',quality:88})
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
 const check=(v,label)=>{if(!v)throw Error('Level '+session.mode+' · '+label)}
 const tick=n=>{for(let j=0;j<n;j++)step(1/120)}
 return {
 fresh(){build(16);check(!abilities.capacity,'fresh save');tick(90)},
 draw(){resize();frame(previous)},
 walk(){
 controls.stickZ=-1;tick(60);controls.stickZ=0;tick(60);frame(previous)
 check(!powerState.surfTime&&abilities.armed==='surf'&&player.ground===race.start,'stored run')
 },
 timer(){return powerState.surfTime},
 otherCourses(){
 build(8)
 // Land on the pads in order with no powers unlocked in the playground.
 for(const p of abilities.items.filter(i=>i.pad)){
 player.ground=null;pos.set(p.x,p.pad.y,p.z);finishLanding(p.pad)
 check(!abilities.borrowed&&abilities.armed===p.kind,'pickup '+p.kind)
 }
 check(abilities.stack.length===1,'one slot')
 for(const kind of ['jump','dash']){
 build(8)
 const {pad}=abilities.items.find(i=>i.pad&&i.kind===kind)
 player.ground=null;pos.set(pad.x,pad.y,pad.z);finishLanding(pad)
 pressPower();tick(155)
 check(Math.abs(abilities.distance-(kind==='jump'?30:27))<1e-6,'full '+kind+' at '+abilities.distance)
 releasePower()
 check(kind==='jump'?powerState.boostJump:powerState.dash,'release '+kind)
 }
 for(let l=1;l<=names.length;l++){
 build(l)
 hud()
 check(!bolts.length&&!abilities.points&&!abilities.armed,'pickup only')
 }
 build(0)
 check(bolts.length&&!abilities.capacity&&!abilities.armed,'return to Highland')
 }
 }
}
