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
 const run=(k,...params)=>page.evaluate(([key,args])=>window.qa[key](...args),[k,params])
 const shot=async n=>{
 if(!process.env.SHOTS)return
 await page.waitForTimeout(210)
 await page.screenshot({path:'/tmp/sky-'+n+'.jpg',quality:88})
 }
 await page.goto('http://localhost:3000')
 console.log('Highland',await run('start'))
 await run('course');await shot('launch-deck')
 console.log('First Tidal Lift',await run('surfrace',true))
 await page.reload()
 await run('ui','levels')
 assert.equal(await page.locator('#choices button:enabled').count(),1)
 await shot('series')
 await run('ui','progress');await shot('overview')
 await run('jump')
 await run('open');await shot('blue')
 await page.locator('#closePuzzle').click()
 await page.reload()
 console.log('Rift',await run('rift'))
 await run('open');await shot('purple')
 await page.locator('#closePuzzle').click()
 await page.reload()
 console.log('Isles',await run('isles'))
 await shot('surfride')
 console.log('Tidal Lift',await run('surfrace'))
 await run('course');await shot('watercourse')
 await run('awards')
 await shot('rewards')
 await page.locator('#outfits').click()
 await page.selectOption('#collection','3')
 assert.equal(await page.locator('#looks button').count(),6)
 for(const i of [0,1,2,3,4,5]){
 await page.locator('#looks button').nth(i).click()
 await page.click('#equip')
 await shot('master'+i)
 }
 await page.click('#gearTab')
 const patterns=page.locator('#patterns button')
 assert.equal(await patterns.count(),29)
 await patterns.nth(28).click();await page.click('#equip')
 await page.click('#canopyView');await shot('flightgear')
 await page.reload()
 assert(await run('equipped'))
 await run('ui','progress');await shot('overview-complete')
 await page.setViewportSize({width:360,height:640})
 await shot('mobile-progress')
 await run('ui','levels');await shot('mobile-series')
 assert.deepEqual(errors,[])
 console.log('Campaign, inventory, world puzzles, level rewards, storage and UI passed')
}finally{await browser.close()}

function harness(){
 const ok=(condition,msg)=>{if(!condition)throw Error(msg+' '+JSON.stringify({x:pos.x,y:pos.y,z:pos.z,ground:ground?.kind,armed:abilities.armed,time:surfTime,vy,nextGate}))}
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 const tap=code=>{key(code);key(code,true)}
 const findAll=n=>{
 const list=tide.items.filter(o=>o.piece&&o.root.visible)
 ok(list.length===n,'piece count')
 for(const o of list){
 const v=o.root.position
 ok(height(v.x,v.z)<v.y-1.11,'piece above terrain '+o.i)
 ok(!platforms.some(p=>p.y>v.y-1.3&&p.y<v.y+1.45&&inside(p,v)),'piece buried '+o.i)
 pos.copy(v);pos.y-=1.5
 tide.step(.01,pos,false,false,true,startSurf)
 ok(!o.root.visible,'collect piece '+o.i)
 }
 ok(paused&&$('puzzle').open,'paused on completion')
 $('puzzle').close();resume()
 }
 const spawnAt=p=>{
 resetInput();checkpoint=p;spawn()
 }
 return {
 ui(type){menu(type)},
 open(){resume();openChart()},
 start(){
 hud()
 ok($('points').hidden&&!abilities.capacity,'no starting Flow')
 ok(abilities.items.length===3&&abilities.items.every(o=>o.kind==='jump'),'only blue pickups')
 const o=abilities.items[0]
 abilities.tick(0,new T.Vector3(o.x,o.y-1.55,o.z),null,true)
 ok(!abilities.armed&&vy>20&&vy<26,'instant small jump')
 spawn()
 const b=bolts[0];pos.copy(b.o.position);pos.y--
 pickups(.01);tide.draw(0,pos,yaw,0,null)
 ok(!abilities.points&&tide.scan===10&&tide.items[0].beam.visible&&tide.items[0].beam.material.color.getHex()===0x36ff70,'green reveal')
 tide.step(10.01,pos,false,false,false,startSurf);ok(!tide.scan,'end reveal')
 return tide.stats.map(p=>p.count)
 },
 jump(){
 resume();spawn();findAll(8);spawn()
 ok(abilities.capacity===1,'jump slots')
 abilities.gain(12);abilities.gain(12);hud()
 ok(abilities.stack.join()==='jump'&&abilities.points===12&&$('aura').hidden&&$('pick').hidden,'auto bank and no veil')
 key('ShiftLeft');tick(149);ok(abilities.fraction<.9999,'jump timing')
 tick();ok(abilities.fraction>.999,'full jump')
 tap('Space');key('ShiftLeft',true)
 ok(!hover&&abilities.stack.length===1&&!boostJump,'cancel jump')
 tap('ShiftLeft');ok(boostJump&&abilities.stack.length===0,'tap jump')
 },
 rift(){
 selectedWorld=1;build(0)
 ok(abilities.capacity===1,'jump persisted')
 const pads=abilities.items.filter(o=>o.kind==='dash')
 const misses=[]
 for(const o of pads){
 const target=o.pad.dashTo
 ok(target,'auto aim')
 spawnAt(o.pad);o.claimed=false;o.cooldown=0
 tick();ok(!!hover&&abilities.auto,'automatic charge')
 tick(90);ok(!!dash,'automatic release')
 while(dash)tick()
 if(Math.hypot(pos.x-target.x,pos.z-target.z)>3.8||pos.y<target.y)misses.push([o.x,o.z,target.x,target.z,pos.x,pos.z,pos.y,target.y])
 }
 console.log('Automatic targets',JSON.stringify(misses))
 ok(!misses.length,'missed auto dash '+JSON.stringify(misses))
 spawn();findAll(8)
 ok(abilities.capacity===1,'dash does not grant storage')
 abilities.gain(12);tap('Digit2');key('ShiftRight');tick(89)
 ok(abilities.fraction<.9999,'dash timing')
 tick();ok(abilities.fraction>.999,'full dash')
 tap('Space');key('ShiftRight',true)
 ok(!dash&&!hover&&abilities.armed==='dash','cancel dash')
 return pads.length
 },
 isles(){
 selectedWorld=2;build(0)
 ok(abilities.capacity===1,'dash persisted')
 findAll(12)
 ok(abilities.capacity===2,'second puzzle storage reward')
 for(const code of ['Digit1','Digit2','Digit1','Digit3']){abilities.gain(12);tap(code)}
 ok(abilities.stack.join()==='jump,surf','two newest stored powers')
 spawn();ground=seaFloor;pos.set(315,5,454);apex=camY=5;yaw=1.57
 tap('ShiftLeft')
 for(let j=0;j<20;j++){tick(4);motionTrail(.034,true)}
 frame(previous)
 return tide.stats.map(p=>p.count)
 },
 surfrace(fresh=false){
 build(16)
 ok(!fresh||!abilities.capacity,'no puzzle unlocks')
 const pickups=abilities.items.filter(i=>!i.refill)
 ok(pickups.length===5,'a token per deck')
 abilities.link(3);abilities.gain(12);hud()
 ok(!abilities.points&&!abilities.armed&&$('points').hidden&&$('pick').hidden&&!bolts.length,'course has no Flow')
 for(let k=0;k<5;k++){
 const goal=route[k*8+7],r=park.ramps[k===4?3:k]
 const origin=ground,points=route.slice(k*8,k*8+7)
 const item=pickups[k]
 const collect=()=>{
 hud()
 ok(ground.waterStart&&!abilities.armed&&item.root.visible,'pickup waiting on deck '+k)
 tap('ShiftLeft');ok(!surfTime,'no free run')
 for(let n=0;n<240&&!abilities.armed;n++){
 yaw=Math.atan2(pos.x-item.x,pos.z-item.z);stickZ=-1;tick()
 }
 stickZ=0;tick(60);yaw=ground.heading;hud()
 ok(abilities.stack.join()==='surf'&&!item.root.visible&&!surfTime&&!$('activate').hidden,'stored run '+k)
 }
 collect()
 if(fresh&&k===1){
 tap('KeyR');tick(122)
 ok(ground===origin,'checkpoint return')
 collect()
 }
 const climbAttempt=skip=>{
 if(skip)skip.cooldown=Infinity
 tap('ShiftLeft')
 ok(surfTime===10.5&&!abilities.armed,'full duration')
 let j=0,peak=0,launched=false,kick=false
 const dx=k===3?0:r.dx,dz=k===3?-1:r.dz
 for(let n=0;n<1900;n++){
 while(j<7&&(points[j].x-pos.x)*dx+(points[j].z-pos.z)*dz<2)j++
 const t=points[j]||(k===3?goal:r)
 if(!park.riding&&!park.flying&&!kick)yaw=Math.atan2(pos.x-t.x,pos.z-t.z)
 if(k===4&&park.tilt>1.15&&!kick){tap('Space');kick=true}
 tick()
 if(park.flying||superKicked){launched=true;peak=Math.max(peak,vy)}
 if(!skip&&k===3)ok(ground&&!wipe&&!crash,'continuous grip on ascent')
 if(won||ground===goal||wipe||crash)break
 }
 if(skip){
 ok(wipe&&ground!==goal&&checkpoint===origin,'missing either refill ends the run')
 tick(120)
 ok(!wipe&&ground===origin,'return to mountain start')
 return
 }
 if(k===3)ok(ground===goal&&abilities.items.filter(i=>i.refill&&i.cooldown>0).length===2,'two mountain refills')
 else ok(launched&&peak>19&&(won||ground===goal),'ramp '+k)
 if(k===4)ok(kick&&won,'kick onto bridge')
 }
 if(fresh&&k===3)for(const item of abilities.items.filter(i=>i.refill)){
 climbAttempt(item)
 collect()
 }
 climbAttempt()
 }
 ok(won&&passed===4,'finish water level')
 ok(score===33&&score===rings.length,'all mountain, lake and kick rings')
 if(fresh)clearTimes()
 return elapsed
 },
 course(){build(16);frame(previous)},
 awards(){
 build(1)
 for(let n=0;n<gateCount();n++){
 const p=gateAt()
 pos.set(p.x,p.y,p.z);ground=p;checkProgress()
 }
 for(let n=0;n<200&&!paused;n++)step(1/120)
 ok(best(1)>0&&canEnter(2)&&!canEnter(14),'gate unlock')
 for(let i=2;i<=28;i++)finish(i,30+i)
 selectedWorld=0;build(0);frame(previous)
 },
 equipped(){
 return paint.shell.color.getHex()===0x262451&&suit.children[0].material.map&&completed()===28&&abilities.capacity===2
 }
 }
}
