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
 const icons=()=>{hud();return [...$('stack').children].filter(i=>!i.hidden).map(i=>i.dataset.power).join()}
 ok(icons()==='surf','a run keeps its icon')
 abilities.stack=['jump'];ok(icons()==='surf,jump','a stored power sits behind the run')
 abilities.charge=0;ok(icons()==='jump,surf','the power charging comes first')
 abilities.charge=null;abilities.stack=[]
 powerState.surfTime=0;ok(icons()==='empty','the icon goes with the run');powerState.surfTime=20
 const charger=tide.items.filter(o=>o.orb)[1]
 pos.copy(charger.root.position);pos.y-=1.5;player.ground=seaFloor;powerState.surfTime=5;tick()
 ok(!abilities.armed&&powerState.surfTime>19.9&&charger.rest>29,'another pickup starts the run again')
 // The same with one already stored, and before the badge, when nothing is left to borrow.
 abilities.stack=['surf'];charger.rest=0;powerState.surfTime=5;tick()
 ok(abilities.stack.join()==='surf'&&powerState.surfTime>19.9,'a stored run is kept')
 powerState.surfTime=5;pressPower();ok(!abilities.armed&&powerState.surfTime===20,'manual recharge')
 tide.stats[2].bits=0;charger.rest=0;powerState.surfTime=5;tick()
 ok(!abilities.borrowed&&powerState.surfTime>19.9&&charger.rest<2,'starts again without the badge')
 tide.stats[2].bits=4095;build(0)
 const land=abilities.items.find(i=>i.kind==='surf')
 place(land.x,land.z,0,land.y-1.5,null);startSurf(20);powerState.surfTime=5;tick()
 ok(!abilities.stack.length&&powerState.surfTime>19.9&&land.cooldown>29,'and on land')
 // A crash goes back to where the latest run began, even one started during another.
 place(land.x,land.z,0);startSurf(20);powerState.surfTime=5
 place(land.x+3,land.z,0);abilities.stack=['surf'];pressPower()
 ok(powerState.surfTime===20&&powerState.runStart.x===land.x+3,'a second run moves the start')
 powerState.surfTime=20
 // Badge level I burns out partway up a hill, where level II climbs on. Some of
 // these lines meet a tree or a bridge, so compare the clear ones.
 const climb=level=>{const clear=[]
 for(let a=0;a<6.28;a+=.16){
 abilities.badges.set('surf',level);place(-276+119*Math.sin(a),-278+119*Math.cos(a),a);startSurf(20)
 const from=pos.y;let top=0,n=0
 while(powerState.surfTime&&!player.crash&&n++<950){tick();top=Math.max(top,pos.y-from)}
 if(!player.crash)clear.push([top,n])}
 return clear.sort((a,b)=>b[0]-a[0])}
 const [first,second]=[climb(1),climb(2)]
 ok(first.length>=10&&first[0][0]<60&&second[0][0]>98,'hill drain '+first[0]+' '+second[0])
 // Jumping off a steep hill costs part of the run, and level III leaps farther. Add
 // up several spots, because the hills vary.
 const hops=[2,3].map(level=>{let far=0
 for(const a of [.4,2,2.4,3.2,5.2]){
 abilities.badges.set('surf',level);place(-276+80*Math.sin(a),-278+80*Math.cos(a),a);startSurf(20)
 const x=pos.x,z=pos.z;pressJump();tick();if(!powerState.leap)continue
 ok(powerState.surfTime<17.1,'slope jump cost')
 for(let i=0;i<900&&!player.ground&&!player.crash&&!player.swimming;i++)tick()
 ok(!player.crash,'slope landing '+level);far+=Math.hypot(pos.x-x,pos.z-z)}return far})
 ok(hops[0]>10&&hops[1]>hops[0]*1.5,'long leap '+hops);abilities.badges.set('surf',2)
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
 const colour=()=>$('ready').style.getPropertyValue('--live'),gold=colour()
 powerState.grade=3;hud()
 ok(gold!==colour()&&$('ready').classList.contains('running')&&!$('stack').textContent.trim()&&getComputedStyle($('chargeStage')).opacity==='0','slope colour and no countdown')
 console.log('Stored pickups, steep climbs and descent passed')
 },
 tidal(){
 build(16)
 const cp=route[31]
 race.checkpoint=cp
 // A sheer platform has no transition, even if approached at speed or in the air.
 const wallTest={x:50,y:lakeLevel+42,z:-274,w:6,d:20,kind:'house'}
 platforms.push(wallTest);collision.indexPlatforms()
 for(const jump of [false,true]){
 place(30,-274,-Math.PI/2,lakeLevel,seaFloor);startSurf(20)
 for(let i=0;i<130&&!player.crash;i++){
 if(i===40&&jump)pressJump()
 tick();ok(pos.y<lakeLevel+3&&pos.x<47,'flat wall traversal')
 }
 // Any solid wall ends the run in flames, and jumping at it is no way out.
 ok(player.crash?.burst&&!powerState.surfTime,'fatal wall')
 tick(400);ok(!player.crash&&!transition.wipe,'respawn after wall')
 }
 platforms.pop();collision.indexPlatforms()
 },
 scene(name,x,z,a){
 race.checkpoint=route[name==='base'||name==='climb'?23:31]
 const floor=name==='base'||name==='lake'?race.checkpoint:name==='climb'?fieldFloor:seaFloor
 place(x,z,a,floor===fieldFloor?height(x,z):floor===seaFloor?lakeLevel:floor.y,floor)
 if(floor!==race.checkpoint){
 startSurf(20)
 if(name==='climb'){powerState.grade=2.2;chase.bankPitch=Math.atan(powerState.grade)}
 if(name==='return'){pos.y=player.camY=lakeLevel+22;player.ground=null}
 }
 race.nextGate=name==='climb'?28:name==='lake'?36:name==='base'?28:40
 toast('');frame(previous)
 }
 }
}
