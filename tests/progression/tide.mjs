import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:900,height:595},hasTouch:true})
 await page.addInitScript(existingPlayer,{puzzles:'jumpDash'})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,320))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const run=(key,...args)=>page.evaluate(([k,a])=>window.qa[k](...a),[key,args])
 const shot=async(name,...args)=>{
 if(!process.env.SHOTS)return
 await run('render',...args)
 await page.waitForTimeout(185)
 await page.screenshot({path:'test-artifacts/wave-'+name+'.jpg',quality:91})
 }
 console.log('arch',await run('arches'))
 console.log('surfaces',await run('surfaces'))
 await shot('village',-246,67,-43,.11,.475)
 await shot('fog',325,33,168,.85,.1)
 await shot('summit',-217,205,-277,-1.64,.34)
 await shot('temple',91,143,-198,-.98,.56)
 await run('pieces',0,6)
 await run('landing')
 await page.tap('#puzzleButton');await shot('half')
 await page.tap('#closePuzzle');await page.waitForTimeout(80)
 await page.reload();await run('resume')
 await run('pieces',6,12)
 await page.waitForSelector('#puzzle[open]');await page.waitForTimeout(1400);await shot('full')
 await page.tap('#closePuzzle');await page.waitForTimeout(80)
 console.log('surf',await run('surf'))
 await shot('surf')
 await run('expire')
 await run('burn');await shot('splash')
 await run('sink');await shot('sink')
 await run('respawn')
 await page.reload();await run('resume')
 await page.setViewportSize({width:390,height:844})
 await run('fill')
 await shot('buttons')
 await run('power','surf')
 await page.tap('#activate');assert.equal((await run('state')).surf,20)
 for(const [w,h] of [[360,640],[844,390]]){
 await page.setViewportSize({width:w,height:h})
 await run('power','dash')
 await shot('charge'+w)
 await page.tap('#jump');await run('tick',4)
 const state=await run('state')
 assert.equal(state.ground,false);assert.equal(state.armed,'dash')
 await run('hold');assert((await run('state')).dash)
 await run('power','jump');await run('hold');assert((await run('state')).jump)
 await page.tap('#map');assert(await page.locator('#map.large').count());await page.tap('#map')
 }
 assert.deepEqual(errors,[])
 console.log('12 pieces, reload, Super Run, lava, arches, Sun Temple, touch power controls passed')
}finally{await browser.close()}

function harness(){
 const assert=(cond,msg)=>{if(!cond)throw Error(msg+' '+JSON.stringify({pos,vy:player.vy,surfTime:powerState.surfTime,ground:player.ground,swimming:player.swimming}))}
 const tick=n=>{for(let i=0;i<n;i++)step(1/120)}
 function place(x,y,z){
 resetInput();spawn();player.ground=null;player.grace=0;pos.set(x,y,z)
 player.camY=player.apex=y;player.vx=player.vy=player.vz=0;player.pitch=.23;player.yaw=0
 }
 const key=code=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code}))}
 return {
 tick,
 // Hold the on-screen button until the first stage is ready.
 hold(){
 const at={pointerId:1,bubbles:true},btn=$('activate')
 btn.setPointerCapture=()=>{}
 btn.dispatchEvent(new PointerEvent('pointerdown',at));tick(80);btn.dispatchEvent(new PointerEvent('pointerup',at))
 },
 state(){return {surf:powerState.surfTime,armed:abilities.armed,dash:!!powerState.dash,jump:powerState.boostJump,ground:!!player.ground}},
 fill(){abilities.points=9;hud()},
 power(kind){spawn();abilities.stack.length=0;abilities.store(kind);abilities.points=9;hud()},
 render(x,y,z,a,b){
 if(x!=null){place(x,y,z);player.yaw=runner.rotation.y=a;player.pitch=b}
 resize();frame(previous)
 },
 arches(){
 region.selectedWorld=1;build(0)
 const arch=platforms.find(p=>p.arch&&p.x===-227)
 place(arch.x,arch.y+.91,arch.z);tick(46)
 assert(player.ground===arch,'land on arch')
 place(-230,52,256);player.ground=fieldFloor;player.yaw=-Math.PI/2;keys.add('KeyW');tick(85)
 assert(pos.x>-226,'pass through arch')
 return platforms.filter(p=>p.arch).length
 },
 resume(){region.selectedWorld=2;build(0);hud()},
 surfaces(){
 this.resume()
 const top=platforms.filter(p=>p.temple!==undefined)
 assert(top.length===9,'temple tiers')
 for(const p of top){
 place(p.x+p.w/2-.8,p.y+1,p.z);tick(46)
 assert(player.ground===p,'land tier '+p.temple)
 }
 const issues=[]
 for(const o of tide.items){
 const {x,y,z}=o.root.position
 if(height(x,z)>y-1.4||platforms.some(p=>p.y>y-1.4&&p.y<y+1.8&&inside(p,{x,z})))issues.push(o.i)
 }
 assert(!issues.length,'obstructed pickups '+issues)
 const {root,beam}=tide.items[0]
 const strength={}
 for(const d of [450,200,120,74,48]){
 tide.draw(0,root.position.clone().add(new T.Vector3(d,0,0)),0,0,null,false,0,powerState.tip,0)
 strength[d]=beam.visible?beam.material.opacity:0
 }
 // Gone up close, faint from a distance and strong from far away.
 assert(!strength[48]&&strength[74]>0&&strength[74]<strength[120]&&strength[120]===strength[200]&&strength[200]<.35&&strength[450]>.8,'beacon '+JSON.stringify(strength))
 let shoal=false
 for(let x=400;x<480;x+=.28){
 const y=height(x,401)
 if(y>4.3&&y<4.96){
 place(x,y+.5,401);tick(47)
 assert(!player.swimming&&player.ground===fieldFloor,'stand in shallows');shoal=true;break
 }
 }
 assert(shoal,'shoal fixture')
 assert(!abilities.armed&&!abilities.owns('surf'),'locked puzzle')
 const p=tide.items[12].root.position
 place(p.x,p.y-1.5,p.z);tick(1)
 assert(!powerState.surfTime&&abilities.borrowed?.kind==='surf','held before the badge')
 key('ShiftRight');key('ShiftRight',true)
 assert(powerState.surfTime===20&&!abilities.armed,'full level I run')
 tick(55);assert(Math.abs(Math.hypot(player.vx,player.vz)-22.5)<.1,'pickup speed')
 place(460,5,425);tick(2)
 assert(player.swimming,'deep water')
 return [top.length,issues,player.swimming]
 },
 pieces(start,end){
 for(const o of tide.items.slice(start,end)){
 const p=o.root.position
 assert(o.root.visible,'piece '+o.i)
 place(p.x,p.y-1.5,p.z);tick(1)
 assert(!o.root.visible,'collect '+o.i)
 }
 // The last piece spins up before the picture opens. Opening it sooner celebrates at once, and
 // only then.
 if(end===12){
 tick(20);assert(!session.paused,'spin up');key('KeyJ')
 assert($('puzzle').open&&$('puzzle').classList.contains('celebrate'),'opened early')
 const {bits}=tide.current;assert(bits===4095,'all pieces')
 $('puzzle').close();session.paused=false;tick(130);assert(!$('puzzle').open,'celebrated once')
 tide.show()
 }
 assert(tide.unlocked===(end===12),'completion')
 assert(tide.items.filter(o=>o.piece&&o.root.visible).length===12-end,'saved pieces')
 },
 // The sixth piece is saved, but isn't counted until it lands on the board.
 landing(){
 const shown=()=>$('puzzleButton').querySelector('span').textContent
 const draw=()=>tide.draw(1,pos,0,0,null,false,0,0,0)
 assert(shown()==='5','counted too soon')
 tide.step(1.6,pos,false,false,false,()=>{});draw()
 assert(shown()==='6'&&!$('puzzleProgress').hidden,'landed')
 assert($('puzzleProgress').textContent.includes('6 / 12'),'board count')
 },
 surf(){
 place(458,5,421);tick(1);abilities.stack=['surf']
 assert(abilities.armed==='surf','stored')
 key('ShiftRight');assert(powerState.surfTime===20&&!abilities.armed&&!player.swimming,'start while swimming')
 tick(40);assert(player.ground===seaFloor&&Math.abs(player.vz+22.5)<.01,'surface')
 key('Space');tick(12);assert(pos.y>5.5&&!player.ground,'water jump')
 tick(87);assert(player.ground===seaFloor,'back on surface')
 keys.add('KeyA');tick(12);keys.clear();assert(player.vx<0&&player.vz<0,'heavy steering')
 tick(72);assert(player.ground===seaFloor&&Math.hypot(player.vx,player.vz)>22.49,'no input still running')
 return [powerState.surfTime,Math.hypot(player.vx,player.vz)]
 },
 expire(){
 // Measure the flat-water duration clear of the coast and recharge buoys.
 pos.set(168,5,290);player.yaw=powerState.surfYaw=0;player.ground=seaFloor
 const remaining=Math.round(powerState.surfTime*120)
 for(let i=0;i<remaining-1;i++){player.yaw+=2*1/120;tick(1)}
 assert(powerState.surfTime>0,'still running')
 tick(2);assert(!powerState.surfTime&&player.swimming,'timer expiration')
 },
 burn(){
 const p=region.islandRoutes[1][4]
 place(-276,15,-278);land(p);player.ground=null;player.vy=-10;player.apex=80;tick(45)
 assert(player.crash?.burning&&!player.swimming,'burning')
 },
 sink(){tick(134);assert(player.crash?.burning&&avatar.body.position.y<-.55,'sinking')},
 respawn(){tick(180);assert(!player.crash&&player.ground===region.islandRoutes[1][4],'volcano respawn')}
 }
}
