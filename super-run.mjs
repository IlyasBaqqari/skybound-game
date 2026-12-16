import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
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
 const ok=(condition,label)=>{if(!condition)throw Error(label+' '+JSON.stringify({pos,ground:ground?.kind,yaw,vy,surfTime,grade,wipe,crash:!!crash,nextGate}))}
 function place(x,z,angle,y=height(x,z),floor=fieldFloor){
 resetInput();spawn()
 ground=floor
 if(floor===fieldFloor||floor===seaFloor)floor.y=y
 pos.set(x,y,z);yaw=runner.rotation.y=angle
 camY=apex=y;grace=0
 }
 return {
 overworld(){
 selectedWorld=2;build(0)
 const p=tide.items[12].root.position
 tide.stats[2].bits=4095;abilities.points=7
 place(p.x,p.z,0,p.y-1.5,null);tick()
 ok(abilities.armed==='surf'&&!surfTime&&abilities.points===7,'bank on unlock')
 pressPower()
 ok(surfTime===20&&!abilities.armed,'full run')
 const charger=tide.items.find(o=>o.charger)
 pos.copy(charger.root.position);pos.y-=1.5;ground=seaFloor;surfTime=5;tick()
 ok(abilities.armed==='surf'&&surfTime<5,'also store while running')
 pressPower();ok(!abilities.armed&&surfTime===20,'manual recharge')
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
 if(ground!==fieldFloor||wipe||crash||!surfTime)break
 max=Math.max(max,grade)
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
 tick();steepest=Math.min(steepest,grade)
 ok(ground===fieldFloor&&!crash,'lost downhill grip')
 }
 ok(pos.y<=from.y+2&&steepest< -3,'downhill')
 // Check the HUD and the drain rate independently of the length of the hill.
 grade=-3;const before=surfTime;pickups(.1)
 ok(before-surfTime<.095&&before-surfTime>=.0799,'downhill discount')
 grade=0;hud()
 const gold=$('charge').style.background
 grade=3;hud()
 ok(gold!==$('charge').style.background&&$('ready').classList.contains('running')&&!$('ready').textContent.trim(),'slope colour and no countdown')
 place(from.x,from.z,angle);startSurf(20)
 for(let i=0;i<900&&grade<2;i++)tick()
 pressJump();tick()
 ok(superKicked&&vy>23&&vx*Math.sin(angle)+vz*Math.cos(angle)>0,'volcano kick')
 console.log('Stored pickups, steep descent and uphill wall kick passed')
 },
 tidal(){
 build(16)
 const cp=route[31]
 checkpoint=cp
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
 ok(superKicked&&vx< -17&&vy>23,'flat wall kick')
 }
 platforms.pop()
 // A missed kick must return down the arc even if forward stays held.
 place(137,-272,-Math.PI/2,lakeLevel,seaFloor)
 nextGate=40;startSurf(20);keys.add('KeyW')
 let high=0,returned=false
 for(let i=0;i<700;i++){
 tick();high=Math.max(high,pos.y)
 ok(!wipe&&!crash,'unassisted launch')
 if(high>lakeLevel+29&&ground===seaFloor){returned=true;break}
 }
 ok(returned&&vx<0,'vertical return to lake')
 // Sample the lower and upper edges of the painted zone.
 for(const tilt of [.7,.95,1.2,1.54]){
 place(137,-272,-Math.PI/2,lakeLevel,seaFloor)
 nextGate=40;startSurf(20)
 for(let i=0;i<290&&park.tilt<tilt;i++)tick()
 ok(park.tilt>=tilt,'enter ramp')
 pressJump();tick()
 for(let i=0;i<35&&park.riding;i++)tick()
 const origin=pos.clone()
 ok(superKicked&&vx< -17&&Math.sin(yaw)>.99,'reverse direction')
 let peak=pos.y
 for(let i=0;i<350&&!won;i++){
 if(i%12===0&&vy>0)pressJump()
 ok(!wipe,"outside on launch")
 tick();peak=Math.max(peak,pos.y)
 }
 console.log('Kick',tilt,peak-origin.y,'m',pos.x)
 ok(won&&peak-origin.y>12&&peak-origin.y<16,'kick into finish')
 build(16);checkpoint=route[31]
 }
 },
 scene(name,x,z,a){
 checkpoint=route[name==='base'||name==='climb'?23:31]
 const floor=name==='base'||name==='lake'?checkpoint:name==='climb'?fieldFloor:seaFloor
 place(x,z,a,floor===fieldFloor?height(x,z):floor===seaFloor?lakeLevel:floor.y,floor)
 if(floor!==checkpoint){
 startSurf(20)
 if(name==='climb'){grade=2.2;bankPitch=Math.atan(grade)}
 if(name==='return'){pos.y=camY=lakeLevel+22;ground=null;superKicked=true}
 }
 nextGate=name==='climb'?28:name==='lake'?36:name==='base'?28:40
 toast('');frame(previous)
 }
 }
}
