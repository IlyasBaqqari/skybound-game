import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer,{gear:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 const run=(k,...params)=>page.evaluate(([key,args])=>window.qa[key](...args),[k,params])
 const shot=async n=>{
 if(!process.env.SHOTS)return
 await page.waitForTimeout(210)
 await page.screenshot({path:'test-artifacts/sky-'+n+'.jpg',quality:88})
 }
 await page.goto(baseURL)
 console.log('Highland',await run('start'))
 await run('course');await shot('launch-deck')
 console.log('First Tidal Lift',await run('surfrace',true))
 await page.reload()
 await run('ui','levels')
 assert.equal(await page.locator('#choices [data-level]:enabled').count(),1)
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
 await page.click('#lookTab')
 const masters=page.locator('#looks > div').filter({hasText:'Levels'}).locator('button')
 assert.equal(await masters.count(),6)
 for(const i of [0,1,2,3,4,5]){
 await masters.nth(i).click()
 await shot('master'+i)
 }
 await page.click('#gearTab')
 const patterns=page.locator('#patterns > div').filter({hasText:'Levels'}).locator('button')
 assert.equal(await patterns.count(),28)
 await patterns.last().click()
 await shot('flightgear')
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
 const ok=(condition,msg)=>{if(!condition)throw Error(msg+' '+JSON.stringify({x:pos.x,y:pos.y,z:pos.z,ground:player.ground?.kind,armed:abilities.armed,time:powerState.surfTime,vy:player.vy,nextGate:race.nextGate}))}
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
 ok(!session.paused&&!$('puzzle').open,'last piece spins up first')
 tide.step(1,pos,false,false,false,startSurf)
 ok(session.paused&&$('puzzle').open,'paused on completion')
 $('puzzle').close();resume()
 }
 const spawnAt=p=>{
 resetInput();race.checkpoint=p;spawn()
 }
 return {
 ui(type){menu(type)},
 open(){resume();openChart()},
 start(){
 hud()
 ok(!abilities.capacity,'no starting slots')
 ok(abilities.items.length>1&&abilities.items.every(o=>o.kind==='jump'),'only blue pickups')
 const o=abilities.items[0]
 abilities.tick(0,new T.Vector3(o.x,o.y-1.55,o.z),null,true)
 const {borrowTime,borrowReturn,borrowClose}=mechanics.pickups
 ok(abilities.armed==='jump'&&abilities.borrowed.left===borrowTime&&player.vy<=0,'held, not fired')
 ok(abilities.level('jump')===1&&!abilities.twoStage,'level I before the badge')
 ok(!abilities.items.some(i=>abilities.ready(i)),'one of each kind')
 const air=new T.Vector3(0,900,0),wait=s=>abilities.tick(s,air,null,true)
 // The case starts lit and pulses faster over three stretches of its time.
 const lit=fifths=>{abilities.borrowed.left=fifths*borrowTime/5;hud();return Number($('ready').style.getPropertyValue('--pulse'))}
 ok([5,4,3,2.5,2,1.75,1,.25].every(t=>lit(t)>.99)&&[4.5,3.5,2.75,2.25,1.875,.125].every(t=>lit(t)<.01),'pulse pace')
 abilities.borrowed.left=2
 wait(.5);abilities.charge=0;wait(3);ok(abilities.borrowed.left===1.5,'charging stops the clock')
 abilities.charge=null;wait(1);ok(abilities.borrowed.left===.5,'cancelling carries on')
 wait(.5);hud()
 ok(!abilities.armed&&!$('ready').hidden&&$('ready').classList.contains('lost'),'time runs out')
 wait(borrowClose);hud();ok($('ready').hidden,'case closes')
 ok(!abilities.ready(o),'pickup rests');wait(borrowReturn);ok(abilities.ready(o),'pickup returns')
 abilities.borrow('jump',()=>{});abilities.spend();hud()
 ok(!abilities.armed&&$('ready').hidden,'used without the closing animation')
 spawn()
 const b=bolts[0];pos.copy(b.o.position);pos.y--
 pickups(.01);tide.draw(0,pos,player.yaw,0,null,false,0,powerState.tip,0)
 ok(abilities.points===4&&tide.scan===10&&tide.items[0].beam.visible&&tide.items[0].beam.material.color.getHex()===0x36ff70,'green reveal')
 const beamNow=()=>{tide.draw(0,pos,player.yaw,0,null,false,0,powerState.tip,0);const {scale,material}=tide.items[0].beam;return [scale.x,material.color.getHex()]}
 tide.step(10.01,pos,false,false,false,startSurf);ok(!tide.scan&&beamNow()[0]>2.8,'end reveal')
 tide.step(1,pos,false,false,false,startSurf);const [width,colour]=beamNow()
 ok(width>2&&width<2.8&&colour!==0x36ff70&&colour!==tide.stats[0].tint,'reveal fades')
 tide.step(1.1,pos,false,false,false,startSurf);ok(beamNow()[0]===1.9&&beamNow()[1]===tide.stats[0].tint,'reveal settles')
 return tide.stats.map(p=>p.count)
 },
 jump(){
 resume();spawn();findAll(8);spawn()
 ok(abilities.capacity===1,'jump slots')
 abilities.gain(12);abilities.gain(12);hud()
 ok(!abilities.stack.length&&abilities.points===9&&$('aura').hidden,'Flow grants no powers')
 abilities.store('jump');abilities.badges.set('jump',2)
 key('ShiftLeft');tick(149);ok(abilities.fraction<.9999,'jump timing')
 tick();ok(abilities.fraction>.999,'full jump')
 tap('Space');key('ShiftLeft',true)
 ok(!powerState.hover&&abilities.stack.length===1&&!powerState.boostJump,'cancel jump')
 tap('ShiftLeft');ok(!powerState.boostJump&&abilities.stack.length===1,'a tap is too short')
 key('ShiftLeft');tick(76);key('ShiftLeft',true)
 ok(powerState.boostJump&&abilities.stack.length===0,'stage one jump')
 // Newest first, whether it's stored or borrowed, and the oldest makes way.
 spawn();abilities.charge=null
 const air=new T.Vector3(0,900,0),wait=s=>abilities.tick(s,air,null,true)
 const slots=()=>{hud();return [...$('stack').children].filter(i=>!i.hidden).map(i=>i.dataset.power).join()}
 const {sliceCount}=abilities,{borrowTime}=mechanics.pickups,back=[]
 const lend=kind=>abilities.borrow(kind,()=>back.push(kind)),shut=()=>$('ready').classList.contains('lost')
 lend('dash');ok(slots()==='dash','borrowing fills the only slot')
 wait(borrowTime);ok(slots()==='empty'&&!shut()&&back.join()==='dash','its time runs out, and only the orb goes')
 ok($('stack').querySelector('.going path, .going svg')&&!$('stack').querySelector('.coming'),'zipping shut')
 abilities.store('jump');ok(!abilities.turnsAway('dash')&&lend('dash')&&slots()==='dash','it takes over a full slot')
 ok(abilities.store('jump')&&slots()==='jump'&&!abilities.borrowed&&back.length===2,'and gives it up again')
 ok(!abilities.store('jump')&&abilities.turnsAway('jump'),'one of each kind')
 abilities.sliceCount=()=>450
 lend('dash');ok(slots()==='dash,jump','the older one moves along')
 lend('surf');ok(slots()==='surf,jump'&&back.at(-1)==='dash','a borrowed one goes instead')
 abilities.stack=['dash','jump'];abilities.borrowed=null;lend('surf');ok(slots()==='surf,dash','the oldest makes way')
 abilities.stack=['surf','dash'];abilities.store('jump');ok(slots()==='jump,dash'&&!abilities.borrowed&&back.at(-1)==='surf','a stored one wipes a borrowed one')
 abilities.stack=['jump'];lend('dash');wait(borrowTime);ok(slots()==='jump,empty','the other moves back')
 {const [first,second]=$('stack').children
 ok(first.querySelector('.going+.coming')&&second.querySelector('.going')&&!second.querySelector('.coming'),'out of one slot and into the next')
 ok(first.querySelector('.coming.wait'),'once it has gone')}
 lend('dash');spawn();ok(abilities.stack.join()==='jump'&&!abilities.borrowed,'a respawn ends it too')
 // A banked jump keeps its place, and its slot when there's only one.
 abilities.stack=['jump','dash'];powerState.banked=5;lend('surf');ok(abilities.stack.join()==='jump,surf','behind a banked jump')
 abilities.loseBorrow();abilities.sliceCount=sliceCount
 ok(abilities.turnsAway('dash')&&!lend('dash')&&abilities.armed==='jump','a banked jump keeps its slot')
 powerState.banked=0;abilities.stack.length=0
 },
 rift(){
 region.selectedWorld=1;build(0)
 ok(abilities.capacity===1,'jump persisted')
 const pads=abilities.items.filter(o=>o.kind==='dash')
 const misses=[]
 for(const o of pads){
 const target=o.pad.dashTo
 ok(target,'pad has a target')
 spawnAt(o.pad);o.claimed=false;o.cooldown=0
 tick();ok(abilities.borrowed?.kind==='dash'&&!powerState.hover,'pad lends a dash')
 player.yaw=Math.atan2(pos.x-target.x,pos.z-target.z)
 key('ShiftLeft');tick(110);ok(abilities.chargeStage===2,'pad lends the full charge')
 key('ShiftLeft',true);ok(!!powerState.dash&&!abilities.borrowed,'dash spends it')
 while(powerState.dash)tick()
 tick(150)
 if(player.ground!==target)misses.push([o.x,o.z,target.x,target.z,pos.x,pos.z,pos.y,target.y])
 }
 console.log('Missed pad dashes',JSON.stringify(misses))
 ok(!misses.length,'missed pad dash '+JSON.stringify(misses))
 spawn();findAll(8)
 ok(abilities.capacity===1,'dash does not grant storage')
 abilities.store('dash');key('ShiftRight');tick(107)
 ok(abilities.fraction<.9999,'dash timing')
 tick();ok(abilities.fraction>.999,'full dash')
 tap('Space');key('ShiftRight',true)
 ok(!powerState.dash&&!powerState.hover&&abilities.armed==='dash','cancel dash')
 return pads.length
 },
 isles(){
 region.selectedWorld=2;build(0)
 ok(abilities.capacity===1,'dash persisted')
 findAll(12)
 ok(abilities.capacity===1,'run does not grant storage')
 for(const kind of ['jump','surf','dash'])abilities.store(kind)
 ok(abilities.stack.join()==='dash','the newest takes the only slot')
 spawn();abilities.stack=['surf'];player.ground=seaFloor;pos.set(315,5,454);player.apex=player.camY=5;player.yaw=1.57
 tap('ShiftLeft')
 for(let j=0;j<20;j++)tick(4)
 frame(previous)
 return tide.stats.map(p=>p.count)
 },
 surfrace(fresh=false){
 build(16)
 ok(!fresh||!abilities.capacity,'no puzzle unlocks')
 const pickups=abilities.items.filter(i=>!i.refill)
 ok(pickups.length===5,'a token per deck')
 hud()
 ok(!abilities.armed&&!bolts.length,'course lends its own powers')
 for(let k=0;k<5;k++){
 const goal=route[k*8+7],r=park.ramps[k===4?3:k]
 const origin=player.ground,points=route.slice(k*8,k*8+7)
 const item=pickups[k]
 const collect=()=>{
 hud()
 ok(player.ground.waterStart&&!abilities.armed&&item.root.visible,'pickup waiting on deck '+k)
 tap('ShiftLeft');ok(!powerState.surfTime,'no free run')
 for(let n=0;n<240&&!abilities.armed;n++){
 player.yaw=Math.atan2(pos.x-item.x,pos.z-item.z);controls.stickZ=-1;tick()
 }
 controls.stickZ=0;tick(60);player.yaw=player.ground.heading;hud()
 ok(abilities.stack.join()==='surf'&&(item.claimed||item.cooldown>0)&&!powerState.surfTime&&!$('activate').hidden,'stored run '+k)
 }
 collect()
 if(fresh&&k===1){
 tap('KeyR');tick(122)
 ok(player.ground===origin,'checkpoint return')
 collect()
 }
 const climbAttempt=skip=>{
 if(skip)skip.cooldown=Infinity
 tap('ShiftLeft')
 ok(powerState.surfTime===10.5&&!abilities.armed,'full duration')
 let j=0,peak=0,launched=false
 const dx=k===3?0:r.dx,dz=k===3?-1:r.dz
 for(let n=0;n<1900;n++){
 while(j<7&&(points[j].x-pos.x)*dx+(points[j].z-pos.z)*dz<2)j++
 const t=points[j]||(k===3?goal:r)
 if(!park.riding&&!park.flying)player.yaw=Math.atan2(pos.x-t.x,pos.z-t.z)
 tick()
 if(park.flying){launched=true;peak=Math.max(peak,player.vy)}
 if(!skip&&k===3)ok(player.ground&&!transition.wipe&&!player.crash,'continuous grip on ascent')
 if(race.won||player.ground===goal||transition.wipe||player.crash)break
 }
 if(skip){
 ok(transition.wipe&&player.ground!==goal&&race.checkpoint===origin,'missing either refill ends the run')
 tick(120)
 ok(!transition.wipe&&player.ground===origin,'return to mountain start')
 return
 }
 if(k===3)ok(player.ground===goal&&abilities.items.filter(i=>i.refill&&i.cooldown>0).length===2,'two mountain refills')
 else ok(launched&&peak>19&&(race.won||player.ground===goal),'ramp '+k)
 if(k===4)ok(race.won,'ramp onto bridge')
 }
 if(fresh&&k===3)for(const item of abilities.items.filter(i=>i.refill)){
 climbAttempt(item)
 collect()
 }
 climbAttempt()
 }
 ok(race.won&&race.passed===4,'finish water level')
 ok(race.score===33&&race.score===rings.length,'all mountain, and lake rings')
 if(fresh)clearTimes()
 return {id:session.mode,time:race.elapsed}
 },
 course(){build(16);frame(previous)},
 awards(){
 build(1)
 for(let n=0;n<gateCount();n++){
 const p=gateAt()
 pos.set(p.x,p.y,p.z);player.ground=p;checkProgress()
 }
 for(let n=0;n<200&&!session.paused;n++)step(1/120)
 ok(best(1)>0&&canEnter(2)&&!canEnter(14),'gate unlock')
 for(let i=2;i<=28;i++)finish(i,30+i)
 region.selectedWorld=0;build(0);frame(previous)
 },
 equipped(){
 return paint.shell.color.getHex()===0x262451&&suit.children[0].material.map&&completed()===28&&abilities.capacity===2
 }
 }
}
