import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:960,height:640}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await injectMain(page,'window.probe=('+harness.toString()+')()')
 await page.goto(baseURL)
 const run=(id,arg)=>page.evaluate(([key,x])=>window.probe[key](x),[id,arg])
 const shot=async id=>{if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/finish-'+id+'.jpg',quality:90})}
 await run('lesson')
 await shot('lesson')
 // teach() records the lesson in the queued close event, after .open turns false.
 const dismiss=()=>page.evaluate(()=>new Promise(resolve=>{
  const lesson=document.querySelector('#lesson')
  lesson.addEventListener('close',()=>resolve(),{once:true})
  lesson.querySelector('button').click()
 }))
 await dismiss()
 await run('again')
 await dismiss()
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
 const tick=n=>{for(let i=0;i<n&&!session.paused;i++)step(1/120)}
 function ok(pass,reason){
 if(!pass)throw Error(reason+' '+JSON.stringify({nextGate:race.nextGate,won:race.won,ground:player.ground?.order,pos,flight:player.flight,vy:player.vy,wipe:transition.wipe,paused:session.paused}))
 }
 return {
 lesson(){
 build(15)
 ok(newLesson(session.mode),'fresh card')
 session.paused=true;teach(session.mode,names[session.mode-1],resume)
 },
 again(){
 ok(!newLesson(session.mode),'card repeated')
 menu();$('review').click()
 ok($('lesson').open&&$('lesson').textContent.includes('Switch before landing'),'review')
 },
 landing(){
 build(1)
 const g=gateAt()
 pos.set(g.x,g.y+4.6,g.z);player.ground=null;checkProgress()
 ok(race.nextGate===8,'high pass')
 const c=gateAt()
 pos.set(c.x,c.y+4.6,c.z);checkProgress()
 ok(race.checkpoint===c,'high checkpoint')
 const p=route.at(-1)
 race.nextGate=p.order
 pos.set(p.x,p.y+.45,p.z)
 player.ground=null;checkProgress()
 ok(!race.won,'won in air')
 pos.set(p.x+p.w/2+1,p.y,p.z)
 ok(!gateLanding(p.y+1),'snapped to finish')
 pos.set(p.x,p.y+.35,p.z);player.vy=-4;player.apex=player.camY=p.y+2;race.started=true;race.elapsed=44
 tick(15)
 ok(race.won&&!session.paused&&player.ground===p,'solid landing')
 const z=pos.z,clock=race.elapsed
 keys.add('KeyW');tick(30);keys.clear()
 ok(Math.abs(z-pos.z)>.3&&race.elapsed===clock&&best(1)===clock&&$('overlay').hidden,'controllable celebration')
 frame(previous)
 ok(!$('finishBurst').hidden,'confetti')
 },
 results(){
 tick(185);ok(session.paused&&!$('overlay').hidden,'results')
 },
 dive(){
 build(5)
 race.checkpoint=gateAt(40);spawn()
 const hoop=gateAt()
 player.flight='glide'
 pos.set(hoop.x,hoop.y+hoop.radius+1.5,hoop.z)
 checkProgress()
 ok(!hoop.bonus.visible&&race.nextGate===48,'high flight')
 spawn();frame(previous)
 },
 steer(order){
 race.won=false;resume()
 race.checkpoint=gateAt(order);spawn();race.passed=order/8
 if(order===40){controls.stickZ=-1;player.buffer=.16}
 for(let i=0;i<3400&&!race.won;i++){
 const t=gateAt()
 if(!player.flight&&pos.y-below()>10)toggleSuit()
 if(player.flight){
 controls.stickZ=0
 if(i%13===0){
 const a=Math.atan2(pos.x-t.x,pos.z-t.z)-player.yaw
 const turn=Math.atan2(Math.sin(a),Math.cos(a))
 controls.stickX=Math.abs(turn)>.095?-Math.sign(turn):0
 }
 }
 tick(1)
 ok(!transition.wipe&&!player.crash,'missed hoop at '+order)
 }
 ok(race.won&&player.swimming,'no water finish')
 const start=pos.clone(),clock=race.elapsed
 controls.stickX=0;controls.stickZ=-1;tick(60)
 ok(pos.distanceTo(start)>2&&race.elapsed===clock&&!session.paused,'swimming during celebration')
 tick(160);ok(session.paused,'water results')
 return Math.round(Math.hypot(start.x-214,start.z-109))
 }
 }
}
