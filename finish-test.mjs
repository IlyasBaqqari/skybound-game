import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:960,height:640}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.route('**/main.js*',async r=>{
 const response=await r.fetch()
 await r.fulfill({response,body:await response.text()+'\nwindow.probe=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 const run=(id,arg)=>page.evaluate(([key,x])=>window.probe[key](x),[id,arg])
 const shot=async id=>{if(process.env.SHOTS)await page.screenshot({path:'/tmp/finish-'+id+'.jpg',quality:90})}
 await run('lesson')
 await shot('lesson')
 await page.evaluate(()=>document.querySelector('#lesson button').click())
 await page.waitForFunction(()=>!document.querySelector('#lesson').open,{},{polling:100})
 await run('again')
 await page.evaluate(()=>document.querySelector('#lesson button').click())
 await run('landing')
 await shot('burst')
 await run('results')
 await run('dive')
 await shot('gorge')
 for(const order of [40,48,56,64])console.log('Flight from',order,await run('steer',order))
 assert.deepEqual(errors,[])
 console.log('Lesson, finish contact, free movement, stopped clock, water finish and checkpoint retries passed')
}finally{await browser.close()}
function harness(){
 const tick=n=>{for(let i=0;i<n&&!paused;i++)step(1/120)}
 function ok(pass,reason){
 if(!pass)throw Error(reason+' '+JSON.stringify({nextGate,won,ground:ground?.order,pos,flight,vy,wipe,paused}))
 }
 return {
 lesson(){
 build(15)
 ok(newLesson(mode),'fresh card')
 paused=true;teach(mode,names[mode-1],resume)
 },
 again(){
 ok(!newLesson(mode),'card repeated')
 menu();$('review').click()
 ok($('lesson').open&&$('lesson').textContent.includes('Switch before landing'),'review')
 },
 landing(){
 build(1)
 const g=gateAt()
 pos.set(g.x,g.y+4.6,g.z);ground=null;checkProgress()
 ok(nextGate===8,'high pass')
 const c=gateAt()
 pos.set(c.x,c.y+4.6,c.z);checkProgress()
 ok(checkpoint===c,'high checkpoint')
 const p=route.at(-1)
 nextGate=p.order
 pos.set(p.x,p.y+.45,p.z)
 ground=null;checkProgress()
 ok(!won,'won in air')
 pos.set(p.x+p.w/2+1,p.y,p.z)
 ok(!gateLanding(p.y+1),'snapped to finish')
 pos.set(p.x,p.y+.35,p.z);vy=-4;apex=camY=p.y+2;started=true;elapsed=44
 tick(15)
 ok(won&&!paused&&ground===p,'solid landing')
 const z=pos.z,clock=elapsed
 keys.add('KeyW');tick(30);keys.clear()
 ok(Math.abs(z-pos.z)>.3&&elapsed===clock&&best(1)===clock&&$('overlay').hidden,'controllable celebration')
 frame(previous)
 ok(!$('finishBurst').hidden,'confetti')
 },
 results(){
 tick(185);ok(paused&&!$('overlay').hidden,'results')
 },
 dive(){
 build(5)
 checkpoint=gateAt(40);spawn()
 const hoop=gateAt()
 flight='glide'
 pos.set(hoop.x,hoop.y+hoop.radius+1.5,hoop.z)
 checkProgress()
 ok(!hoop.bonus.visible&&nextGate===48,'high flight')
 spawn();frame(previous)
 },
 steer(order){
 won=false;resume()
 checkpoint=gateAt(order);spawn();passed=order/8
 if(order===40){stickZ=-1;buffer=.16}
 for(let i=0;i<3400&&!won;i++){
 const t=gateAt()
 if(!flight&&pos.y-below()>10)toggleSuit()
 if(flight){
 stickZ=0
 if(i%13===0){
 const a=Math.atan2(pos.x-t.x,pos.z-t.z)-yaw
 const turn=Math.atan2(Math.sin(a),Math.cos(a))
 stickX=Math.abs(turn)>.095?-Math.sign(turn):0
 }
 }
 tick(1)
 ok(!wipe&&!crash,'missed hoop at '+order)
 }
 ok(won&&swimming,'no water finish')
 const start=pos.clone(),clock=elapsed
 stickX=0;stickZ=-1;tick(60)
 ok(pos.distanceTo(start)>2&&elapsed===clock&&!paused,'swimming during celebration')
 tick(160);ok(paused,'water results')
 return Math.round(Math.hypot(start.x-214,start.z-109))
 }
 }
}
