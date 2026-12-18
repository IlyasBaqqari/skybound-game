import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer,{puzzles:'all'})
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 abilities.sliceCount=()=>450
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx:player.vx,vy:player.vy,vz:player.vz,contact:player.contact,ground:player.ground,climb:player.climb,wallTime:player.wallTime}))}
 function setup(x,y,z,p=fieldFloor){
 resetInput();spawn();player.yaw=0;pos.set(x,y+(Math.hypot(x,z)<54&&(!p||p===fieldFloor)?14:0),z);player.ground=p;player.grace=p?.14:0
 }
 const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 const tap=code=>{key(code);key(code,true)}
 const pad=()=>setup(35,0,23)
 for(const source of ['blur','pause']){
 pad();race.started=true
 abilities.stack.push('dash')
 key('ShiftLeft');tick(20)
 assert(powerState.hover&&abilities.charge>0,'charge before '+source)
 if(source==='blur')window.dispatchEvent(new Event('blur'))
 else tap('Escape')
 key('ShiftLeft',true)
 assert(session.paused&&!powerState.hover&&!powerState.powerHold&&abilities.charge===null&&abilities.armed==='dash','cancel on '+source)
 tap('Escape')
 assert(!session.paused&&!keys.size&&!powerState.dash,'resume after '+source)
 abilities.stack.pop()
 }
 race.started=false
 pad()
 for(const p of abilities.items){
 const top=Math.max(height(p.x,p.z),...platforms.filter(q=>Math.abs(q.x-p.x)<q.w/2&&Math.abs(q.z-p.z)<q.d/2).map(q=>q.y))
 assert(Math.abs(top-p.y+1.55)<.01,'floating or buried pickup')
 results.push([p.kind,p.x,p.z,top])
 }
 assert(abilities.items.length===3,'rare pickups')
 const item=abilities.items[0]
 abilities.tick(.01,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 assert(item.cooldown===90&&abilities.armed===item.kind,'pickup')
 abilities.stack.length=0
 function bars(n,bank,pending){
 player.chain=n
 hud()
 assert(abilities.points===bank&&document.querySelectorAll('#cells .on').length===bank,'bank '+n)
 assert(document.querySelectorAll('#cells .pending').length===pending,'pending '+n)
 }
 abilities.link(1);bars(1,0,1)
 abilities.link(2);bars(2,0,2)
 tick();assert(player.chain===0,'stopped chain');bars(player.chain,0,0)
 abilities.link(3);bars(3,3,0)
 abilities.link(1);bars(1,3,1)
 abilities.link(2);bars(2,3,2)
 bars(0,3,0)
 for(let i=4;i<17;i++)abilities.link(i)
 abilities.draw(0)
 assert(!session.paused&&abilities.points===12&&!$('pick').hidden,'full')
 key('KeyW');tick(40);tap('Space');tick(18)
 assert(!player.ground&&player.vy>0&&pos.z<21&&abilities.points===12&&!session.paused,'normal play')
 // Selection never fires a power, even when one is already stored.
 pad()
 const select=code=>{abilities.points=12;tap(code)}
 select('Digit1')
 item.cooldown=0
 abilities.tick(0,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 assert(abilities.stack.length===2&&abilities.armed===item.kind,'pickup stacks on flow')
 select('Digit2');select('Digit1');select('Digit2')
 assert(!powerState.hover&&!powerState.dash&&!powerState.boostJump&&abilities.stack.join()==='dash,jump,dash','three slot cap')
 const hold=()=>key('ShiftLeft')
 const release=()=>key('ShiftLeft',true)
 // Several taps in a frame, near-threshold presses, and buffered landings
 // must all leave the entire stack untouched.
 tap('Space');tap('Space');tick()
 assert(!player.ground&&player.vy>0&&!powerState.dash&&!powerState.hover,'immediate normal jump')
 let rebounds=0
 for(let i=0;i<420;i++){
 if(i%10===0)key('Space')
 if(i%10===7)key('Space',true)
 const wasDown=player.vy<0
 tick()
 if(wasDown&&player.vy>=0)rebounds++
 assert(!powerState.hover&&!powerState.dash&&!powerState.boostJump&&abilities.stack.length===3,'rapid jumps keep powers')
 }
 assert(rebounds>=4,'buffered jumps on landing')
 // Run through Basecamp with all slots full and tap before each landing.
 setup(0,0,21);keys.add('KeyW');player.vz=-9
 tap('Space');tick()
 for(let i=1;i<=2;i++){
 for(let n=0;n<135&&!player.ground;n++){if(player.vy<0&&n%8===0)tap('Space');tick()}
 assert(player.ground&&player.buffer>0,'pre-landing jump buffered')
 tick()
 assert(!player.ground&&player.chain===i&&abilities.stack.length===3,'chain with powers on standby')
 }
 pad()
 key('Space');tick(145);key('Space',true)
 assert(!powerState.hover&&!powerState.dash&&abilities.stack.length===3,'holding jump leaves powers untouched')
 pad();hold()
 assert(powerState.hover&&abilities.charge===0,'instant Shift activation')
 release();assert(powerState.dash&&abilities.armed==='jump','dash on hold release')
 tap('Space');tick()
 assert(!powerState.powerHold,'tap during dash does not queue a power')
 while(powerState.dash)tick()
 hold();release()
 assert(powerState.boostJump&&player.vy>0&&abilities.armed==='dash','second held power after dash')
 tick(8);hold();release();assert(powerState.dash&&!abilities.armed,'last charge used in air')
 while(powerState.dash)tick()
 tap('Space');tick(3);assert(!powerState.hover&&player.vy<0,'no free midair power')
 for(const duration of [10,360]){
 pad();select('Digit1')
 hold()
 const baseY=pos.y
 tick(duration)
 assert(powerState.hover&&Math.abs(pos.y-baseY)<.001&&player.vy===0,'jump hover')
 showDashAim();assert(!guide.visible,'jump hides dash marker')
 release()
 while(player.vy>0)tick()
 assert(Math.abs(pos.y-baseY-(duration===360?35:4.42))<.05,'jump height')
 results.push(['jump',pos.y-baseY])
 tap('KeyQ');tick();assert(duration===360?player.flight==='land':!player.flight,'glider requires clearance')
 pad();select('Digit2')
 hold()
 key('KeyW');tick(duration);key('KeyW',true)
 assert(powerState.hover&&Math.abs(pos.z-23)<.001,'dash anchor')
 release()
 while(powerState.dash)tick()
 assert(Math.abs(23-pos.z-(duration===360?30:8))<.01,'dash length')
 results.push(['dash',23-pos.z])
 }
 pad();select('Digit2')
 hold();tick(10)
 speedEffects(0,10/120);const early=camera.fov
 tick(350);speedEffects(0,1)
 assert(early<40&&early>28&&camera.fov<22,'progressive zoom')
 const fixed=pos.clone()
 assert(powerState.hover&&fixed.y-14>4.1&&fixed.y-14<4.4,'stationary apex')
 key('KeyW');key('KeyA');key('KeyX');tick(60)
 assert(powerState.hover&&fixed.equals(pos)&&player.vy===0&&player.vx===0&&player.vz===0,'no hover drift')
 keys.clear();player.yaw=0
 showDashAim()
 const end=guide.position.clone()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible&&d.position.z<pos.z&&d.position.z>end.z),'dotted aim path')
 const torso=body.children.find(part=>part.isMesh)
 const ghostTorso=guide.children.find(part=>part.isMesh&&part.geometry===torso.geometry)
 assert(guide.visible&&ghostTorso,'runner ghost')
 assert(ghostTorso.material.transparent&&ghostTorso.material.color.b>.9,'translucent purple')
 assert(Math.abs(pos.distanceTo(end)-30)<.001,'charged destination')
 release();assert(powerState.dash&&abilities.armed===null,'air dash')
 player.yaw=1.1
 while(powerState.dash){
 showDashAim()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible===(d.position.z<pos.z-1e-6)),'trim dots behind player')
 assert(guide.visible&&guide.position.equals(end)&&guide.rotation.y===0,'locked ghost')
 tick()
 }
 showDashAim()
 assert(!dashTrail.visible&&!guide.visible&&pos.equals(end),'arrived at ghost')
 speedEffects(0,1);assert(camera.fov>55.9,'restore fov')
 // A low dash clears a previous lethal fall. A high dash still has a lethal drop.
 for(const h of [1,19]){
 pad();select('Digit2');player.ground=null;player.grace=0;pos.y=14+h;player.apex=90;player.vy=-40
 hold();release();assert(powerState.dash&&player.apex===pos.y&&Math.abs(player.apex-14-h)<.2,'dash resets damage height')
 for(let n=0;n<300&&!player.ground&&!player.crash;n++)tick()
 assert(h<16?!!player.ground:!!player.crash,'dash fall '+h)
 }
 pad();select('Digit1');hold();tick(360);release();tap('KeyQ')
 assert(powerState.autoChute&&!player.flight,'queued ascent')
 tick(210);assert(player.flight==='land'&&canopy.visible,'open at apex')
 for(const key of ['KeyE','KeyQ']){
 pad();player.ground=null;player.grace=0;pos.y=24;player.apex=24;tap(key)
 assert(!player.flight,'low deployment refused at 10 m')
 pos.y=24.01;tap(key)
 assert(!!player.flight,'high deployment accepted')
 }
 pad();player.ground=null;player.grace=0;pos.y=110;player.apex=115
 tap('KeyQ');tick(240);assert(player.flight==='land'&&!suit.visible,'independent glider')
 tap('KeyQ');assert(!player.flight&&player.apex===pos.y,'release glider')
 tap('KeyE');tick(84);assert(player.flight==='glide','independent suit')
 tap('KeyE');assert(!player.flight,'fold suit')
 tap('KeyQ');tick(4);tap('KeyE');assert(player.flight==='opening'&&!canopy.visible,'switch gear')
 tap('KeyQ');tick(240);assert(player.flight==='land'&&!suit.visible,'land configuration')
 const edge=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge.y,-7,edge);player.vz=-15;player.pace=1;keys.add('KeyW');tap('Space');tick()
 assert(player.vy>10&&player.vz< -16,'edge launch')
 keys.clear();keys.add('KeyA');tick(23)
 assert(player.vz< -15&&player.vx< -1&&player.vx> -4,'edge correction')
 for(const boost of [0,5]){
 pad();player.vz=-15;player.pace=1;effects.flowFlash=boost;keys.add('KeyW');tap('Space');tick(2)
 keys.clear();keys.add('KeyD');tick(30)
 assert(player.vz< -13&&player.vx>1&&player.vx<5,'steering')
 keys.clear();keys.add('KeyS');tick(22)
 assert(player.vz< -10,'braking')
 }
 // Test isolated pickups at a known height above the playground.
 function airPad(kind){
 pad();pos.y=50;player.apex=50;player.ground=null;abilities.store(kind);player.grace=0;hold()
 }
 function ring(x,y,z){
 collectible(pos.x+x,pos.y+1+y-1.13,pos.z+z)
 return rings.at(-1)
 }
 airPad('dash')
 showDashAim()
 assert(guide.visible&&guide.position.equals(pos),'ghost origin')
 tick(8);showDashAim()
 assert(guide.position.z<pos.z&&guide.position.z>pos.z-8,'ghost moves out')
 tick(4);showDashAim()
 assert(Math.abs(pos.distanceTo(guide.position)-8)<.001,'tap range')
 const upper=ring(0,4,-3),lower=ring(0,-4,-6),last=ring(0,3.9,-9)
 const high=ring(0,4.1,-5),wide=ring(2.4,3,-5)
 const found=upper.area.found,initial=race.score
 collectRings()
 assert(upper.visible&&lower.visible&&last.visible,'no preview collection')
 release()
 while(powerState.dash)tick()
 assert(!upper.visible&&!lower.visible&&!last.visible&&high.visible&&wide.visible,'dash reach')
 assert(race.score===initial+3&&upper.area.found===found+3,'count once per ring and area')
 airPad('jump')
 const close=ring(4,0,0),diagonal=ring(-2.8,4,2.8),far=ring(3,4,3)
 collectRings();assert(close.visible,'normal collection unchanged')
 release();assert(!close.visible&&diagonal.visible,'jump launch')
 tick(46);assert(!diagonal.visible&&far.visible,'jump horizontal radius')
 airPad('dash')
 platforms.push({x:35,y:60,z:18,w:8,d:2,kind:'wall'})
 tick(48);showDashAim()
 const blocked=guide.position.clone()
 assert(Math.abs(blocked.z-19.231)<.001,'solid wall preview')
 release();while(powerState.dash)tick()
 assert(pos.equals(blocked),'solid wall arrival')
 platforms.pop()
 // Full level traversal lives in course-test.mjs (including walls and water).
  return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
