import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:900,height:595},hasTouch:true})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,320))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.addInitScript(()=>{
 localStorage.setItem('skybound-highland-jigsaw-v1','255')
 localStorage.setItem('skybound-rift-jigsaw-v1','255')
 })
 await page.goto('http://localhost:3000')
 const run=(key,...args)=>page.evaluate(([k,a])=>window.qa[k](...a),[key,args])
 const shot=async(name,...args)=>{
 if(!process.env.SHOTS)return
 await run('render',...args)
 await page.waitForTimeout(185)
 await page.screenshot({path:'/tmp/wave-'+name+'.jpg',quality:91})
 }
 console.log('arch',await run('arches'))
 console.log('surfaces',await run('surfaces'))
 await shot('village',-246,67,-43,.11,.475)
 await shot('fog',325,33,168,.85,.1)
 await shot('summit',-217,205,-277,-1.64,.34)
 await shot('temple',91,143,-198,-.98,.56)
 await run('pieces',0,6)
 await page.tap('#puzzleButton');await shot('half')
 await page.tap('#closePuzzle');await page.waitForTimeout(80)
 await page.reload();await run('resume')
 await run('pieces',6,12)
 await page.waitForSelector('#puzzle.celebrate[open]');await page.waitForTimeout(1400);await shot('full')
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
 await page.tap('#surfChoice');await run('update')
 await page.tap('#activate');assert.equal((await run('state')).surf,20)
 for(const [w,h] of [[360,640],[844,390]]){
 await page.setViewportSize({width:w,height:h})
 await run('power','dash')
 await shot('charge'+w)
 await page.tap('#jump');await run('tick',4)
 const state=await run('state')
 assert.equal(state.ground,false);assert.equal(state.armed,'dash')
 await page.tap('#activate');assert((await run('state')).dash)
 await run('power','jump');await page.tap('#activate');assert((await run('state')).jump)
 await page.tap('#map');assert(await page.locator('#map.large').count());await page.tap('#map')
 }
 assert.deepEqual(errors,[])
 console.log('12 pieces, reload, Super Run, lava, arches, Sun Temple, touch power controls passed')
}finally{await browser.close()}

function harness(){
 const assert=(cond,msg)=>{if(!cond)throw Error(msg+' '+JSON.stringify({pos,vy,surfTime,ground,swimming}))}
 const tick=n=>{for(let i=0;i<n;i++)step(1/120)}
 function place(x,y,z){
 resetInput();spawn();ground=null;grace=0;pos.set(x,y,z)
 camY=apex=y;vx=vy=vz=0;pitch=.23;yaw=0
 }
 const key=code=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code}))}
 return {
 tick,
 update(){hud()},
 state(){return {surf:surfTime,armed:abilities.armed,dash:!!dash,jump:boostJump,ground:!!ground}},
 fill(){abilities.points=12;hud()},
 power(kind){spawn();abilities.stack.length=0;abilities.store(kind);abilities.points=12;hud()},
 render(x,y,z,a,b){
 if(x!=null){place(x,y,z);yaw=runner.rotation.y=a;pitch=b}
 resize();frame(previous)
 },
 arches(){
 selectedWorld=1;build(0)
 const arch=platforms.find(p=>p.arch&&p.x===-227)
 place(arch.x,arch.y+.91,arch.z);tick(46)
 assert(ground===arch,'land on arch')
 place(-230,52,256);ground=fieldFloor;yaw=-Math.PI/2;keys.add('KeyW');tick(85)
 assert(pos.x>-226,'pass through arch')
 return platforms.filter(p=>p.arch).length
 },
 resume(){selectedWorld=2;build(0);hud()},
 surfaces(){
 this.resume()
 const top=platforms.filter(p=>p.temple!==undefined)
 assert(top.length===9,'temple tiers')
 for(const p of top){
 place(p.x+p.w/2-.8,p.y+1,p.z);tick(46)
 assert(ground===p,'land tier '+p.temple)
 }
 const issues=[]
 for(const o of tide.items){
 const {x,y,z}=o.root.position
 if(height(x,z)>y-1.4||platforms.some(p=>p.y>y-1.4&&p.y<y+1.8&&inside(p,{x,z})))issues.push(o.i)
 }
 assert(!issues.length,'obstructed pickups '+issues)
 const {root,beam}=tide.items[0]
 for(const d of [120,74,48]){
 tide.draw(0,root.position.clone().add(new T.Vector3(d,0,0)),0,0,null)
 assert(d<50?!beam.visible:d>=100?beam.material.opacity>.32:beam.material.opacity>0&&beam.material.opacity<.32,'beacon '+d)
 }
 let shoal=false
 for(let x=400;x<480;x+=.28){
 const y=height(x,401)
 if(y>4.3&&y<4.96){
 place(x,y+.5,401);tick(47)
 assert(!swimming&&ground===fieldFloor,'stand in shallows');shoal=true;break
 }
 }
 assert(shoal,'shoal fixture')
 abilities.points=12;key('Digit3')
 assert(!abilities.armed&&abilities.points===12,'locked puzzle')
 const p=tide.items[12].root.position
 place(p.x,p.y-1.5,p.z);tick(1)
 assert(surfTime===8&&!abilities.armed,'instant eight-second pickup')
 tick(55);assert(Math.abs(Math.hypot(vx,vz)-22.5)<.1,'pickup speed')
 place(460,5,425);tick(2)
 assert(swimming,'deep water')
 return [top.length,issues,swimming]
 },
 pieces(start,end){
 for(const o of tide.items.slice(start,end)){
 const p=o.root.position
 assert(o.root.visible,'piece '+o.i)
 place(p.x,p.y-1.5,p.z);tick(1)
 assert(!o.root.visible,'collect '+o.i)
 }
 assert(tide.unlocked===(end===12),'completion')
 assert(tide.items.filter(o=>o.piece&&o.root.visible).length===12-end,'saved pieces')
 },
 surf(){
 place(458,5,421);tick(1);this.fill()
 key('Digit3');assert(abilities.armed==='surf'&&!abilities.points,'banked')
 key('ShiftRight');assert(surfTime===20&&!abilities.armed&&!swimming,'start while swimming')
 tick(40);assert(ground===seaFloor&&Math.abs(vz+22.5)<.01,'surface')
 key('Space');tick(12);assert(pos.y>5.5&&!ground,'water jump')
 tick(87);assert(ground===seaFloor,'back on surface')
 keys.add('KeyA');tick(12);keys.clear();assert(vx<0&&vz<0,'heavy steering')
 tick(72);assert(ground===seaFloor&&Math.hypot(vx,vz)>22.49,'no input still running')
 return [surfTime,Math.hypot(vx,vz)]
 },
 expire(){
 // Measure the flat-water duration clear of the coast and recharge buoys.
 pos.set(168,5,290);yaw=surfYaw=0;ground=seaFloor
 const remaining=Math.round(surfTime*120)
 for(let i=0;i<remaining-1;i++){yaw+=2*1/120;tick(1)}
 assert(surfTime>0,'still running')
 tick(2);assert(!surfTime&&swimming,'timer expiration')
 },
 burn(){
 const p=islandRoutes[1][4]
 place(-276,15,-278);land(p);ground=null;vy=-10;apex=80;tick(45)
 assert(crash?.burning&&!swimming,'burning')
 },
 sink(){tick(134);assert(crash?.burning&&body.position.y<-.55,'sinking')},
 respawn(){tick(180);assert(!crash&&ground===islandRoutes[1][4],'volcano respawn')}
 }
}
