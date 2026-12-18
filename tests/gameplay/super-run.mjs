import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 await page.evaluate(()=>window.qa.overworld())
 await page.evaluate(()=>window.qa.tidal())
 if(process.env.SHOTS){
 for(const [name,x,z,a] of [
 ['base',1,-150,0],['climb',4,-199,0],['lake',1,-272,-Math.PI/2],
 ['finish',92,-268,-Math.PI/2],['wall',138,-272,-Math.PI/2],['return',161,-272,Math.PI/2]]){
 await page.evaluate(v=>window.qa.scene(...v),[name,x,z,a])
 await page.screenshot({path:process.env.SHOTS+'/'+name+'.jpg',quality:90})
 }
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}

function harness(){
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const ok=(condition,label)=>{if(!condition)throw Error(label+' '+JSON.stringify({pos,ground:player.ground?.kind,yaw:player.yaw,vy:player.vy,surfTime:powerState.surfTime,grade:powerState.grade,wipe:transition.wipe,crash:!!player.crash,nextGate:race.nextGate}))}
 function place(x,z,angle,y=height(x,z),floor=fieldFloor){
 resetInput();spawn()
 player.ground=floor
 if(floor===fieldFloor||floor===seaFloor)floor.y=y
 pos.set(x,y,z);player.yaw=runner.rotation.y=angle
 player.camY=player.apex=y;player.grace=0
 }
 return {
 overworld(){
 region.selectedWorld=2;build(0)
 const p=tide.items[12].root.position
 tide.stats[2].bits=4095;abilities.points=7
 place(p.x,p.z,0,p.y-1.5,null);tick()
 ok(abilities.armed==='surf'&&!powerState.surfTime&&abilities.points===7,'bank on unlock')
 pressPower()
 ok(powerState.surfTime===20&&!abilities.armed,'full run')
 const charger=tide.items.find(o=>o.charger)
 pos.copy(charger.root.position);pos.y-=1.5;player.ground=seaFloor;powerState.surfTime=5;tick()
 ok(abilities.armed==='surf'&&powerState.surfTime<5,'also store while running')
 pressPower();ok(!abilities.armed&&powerState.surfTime===20,'manual recharge')
 // Track individual spokes of the actual Brasa mesh with no steering.
 const samples=[]
 for(let angle=0;angle<6.28;angle+=.16){
 const sx=Math.sin(angle),sz=Math.cos(angle)
 place(-276+sx*119,-278+sz*119,angle)
 const from=pos.clone()
 startSurf(20)
 let max=0
 for(let i=0;i<950;i++){
 tick()
 if(player.ground!==fieldFloor||transition.wipe||player.crash||!powerState.surfTime)break
 max=Math.max(max,powerState.grade)
 if(pos.y-from.y>98){
 samples.push({angle,from,end:pos.clone(),max});break
 }
 }
 }
 console.log("Brasa climbs",samples.length)
 ok(samples.length>=3&&samples.some(s=>s.max>3.4),'steep volcano routes')
 const {angle,from,end}=samples.find(s=>s.max>3.4)
 place(end.x,end.z,angle+Math.PI);startSurf(20)
 let steepest=0
 for(let i=0;i<950&&pos.y>from.y+2;i++){
 tick();steepest=Math.min(steepest,powerState.grade)
 ok(player.ground===fieldFloor&&!player.crash,'lost downhill grip')
 }
 ok(pos.y<=from.y+2&&steepest< -3,'downhill')
 // Check the HUD and the drain rate independently of the length of the hill.
 powerState.grade=-3;const before=powerState.surfTime;pickups(.1)
 ok(before-powerState.surfTime<.095&&before-powerState.surfTime>=.0799,'downhill discount')
 powerState.grade=0;hud()
 const gold=$('charge').style.background
 powerState.grade=3;hud()
 ok(gold!==$('charge').style.background&&$('ready').classList.contains('running')&&!$('ready').textContent.trim(),'slope colour and no countdown')
 place(from.x,from.z,angle);startSurf(20)
 for(let i=0;i<900&&powerState.grade<2;i++)tick()
 pressJump();tick()
 ok(powerState.superKicked&&player.vy>23&&player.vx*Math.sin(angle)+player.vz*Math.cos(angle)>0,'volcano kick')
 console.log('Stored pickups, steep descent and uphill wall kick passed')
 },
 tidal(){
 build(16)
 const cp=route[31]
 race.checkpoint=cp
 // A sheer platform has no transition, even if approached at speed or in the air.
 const wallTest={x:50,y:lakeLevel+42,z:-274,w:6,d:20,kind:'house'}
 platforms.push(wallTest)
 for(const jump of [false,true]){
 place(30,-274,-Math.PI/2,lakeLevel,seaFloor);startSurf(20)
 for(let i=0;i<130;i++){
 if(i===40&&jump)pressJump()
 tick();ok(pos.y<lakeLevel+3&&pos.x<47,'flat wall traversal')
 }
 pressJump();tick()
 ok(powerState.superKicked&&player.vx< -17&&player.vy>23,'flat wall kick')
 }
 platforms.pop()
 // A missed kick must return down the arc even if forward stays held.
 place(137,-272,-Math.PI/2,lakeLevel,seaFloor)
 race.nextGate=40;startSurf(20);keys.add('KeyW')
 let high=0,returned=false
 for(let i=0;i<700;i++){
 tick();high=Math.max(high,pos.y)
 ok(!transition.wipe&&!player.crash,'unassisted launch')
 if(high>lakeLevel+29&&player.ground===seaFloor){returned=true;break}
 }
 ok(returned&&player.vx<0,'vertical return to lake')
 // Sample the lower and upper edges of the painted zone.
 for(const tilt of [.7,.95,1.2,1.54]){
 place(137,-272,-Math.PI/2,lakeLevel,seaFloor)
 race.nextGate=40;startSurf(20)
 for(let i=0;i<290&&park.tilt<tilt;i++)tick()
 ok(park.tilt>=tilt,'enter ramp')
 pressJump();tick()
 for(let i=0;i<35&&park.riding;i++)tick()
 const origin=pos.clone()
 ok(powerState.superKicked&&player.vx< -17&&Math.sin(player.yaw)>.99,'reverse direction')
 let peak=pos.y
 for(let i=0;i<350&&!race.won;i++){
 if(i%12===0&&player.vy>0)pressJump()
 ok(!transition.wipe,"outside on launch")
 tick();peak=Math.max(peak,pos.y)
 }
 console.log('Kick',tilt,peak-origin.y,'m',pos.x)
 ok(race.won&&peak-origin.y>12&&peak-origin.y<16,'kick into finish')
 build(16);race.checkpoint=route[31]
 }
 },
 scene(name,x,z,a){
 race.checkpoint=route[name==='base'||name==='climb'?23:31]
 const floor=name==='base'||name==='lake'?race.checkpoint:name==='climb'?fieldFloor:seaFloor
 place(x,z,a,floor===fieldFloor?height(x,z):floor===seaFloor?lakeLevel:floor.y,floor)
 if(floor!==race.checkpoint){
 startSurf(20)
 if(name==='climb'){powerState.grade=2.2;chase.bankPitch=Math.atan(powerState.grade)}
 if(name==='return'){pos.y=player.camY=lakeLevel+22;player.ground=null;powerState.superKicked=true}
 }
 race.nextGate=name==='climb'?28:name==='lake'?36:name==='base'?28:40
 toast('');frame(previous)
 }
 }
}
