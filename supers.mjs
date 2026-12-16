import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage()
page.on('pageerror',console.error)
await page.route('**/main.js*',async route=>{
const response=await route.fetch()
const source=await response.text()
await route.fulfill({response,body:source+'\nwindow.test='+run.toString()})
})
function run(){
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx,vy,vz,contact,ground,climb,wallTime}))}
 function setup(x,y,z,p=fieldFloor){
 resetInput();spawn();yaw=0;pos.set(x,y+(Math.hypot(x,z)<54&&(!p||p===fieldFloor)?14:0),z);ground=p;grace=p?.14:0
 }
 const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 const tap=code=>{key(code);key(code,true)}
 const pad=()=>setup(35,0,23)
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
 chain=n
 hud()
 assert(abilities.points===bank&&document.querySelectorAll('#cells .on').length===bank,'bank '+n)
 assert(document.querySelectorAll('#cells .pending').length===pending,'pending '+n)
 }
 abilities.link(1);bars(1,0,1)
 abilities.link(2);bars(2,0,2)
 tick();assert(chain===0,'stopped chain');bars(chain,0,0)
 abilities.link(3);bars(3,3,0)
 abilities.link(1);bars(1,3,1)
 abilities.link(2);bars(2,3,2)
 bars(0,3,0)
 for(let i=4;i<17;i++)abilities.link(i)
 abilities.draw(0)
 assert(!paused&&abilities.points===12&&!$('pick').hidden,'full')
 key('KeyW');tick(40);tap('Space');tick(18)
 assert(!ground&&vy>0&&pos.z<21&&abilities.points===12&&!paused,'normal play')
 // Selection never fires a power, even when one is already stored.
 pad()
 const select=code=>{abilities.points=12;tap(code)}
 select('Digit1')
 item.cooldown=0
 abilities.tick(0,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 assert(abilities.stack.length===2&&abilities.armed===item.kind,'pickup stacks on flow')
 select('Digit2');select('Digit1');select('Digit2')
 assert(!hover&&!dash&&!boostJump&&abilities.stack.join()==='dash,jump,dash','three slot cap')
 const hold=()=>key('ShiftLeft')
 const release=()=>key('ShiftLeft',true)
 // Several taps in a frame, near-threshold presses, and buffered landings
 // must all leave the entire stack untouched.
 tap('Space');tap('Space');tick()
 assert(!ground&&vy>0&&!dash&&!hover,'immediate normal jump')
 let rebounds=0
 for(let i=0;i<420;i++){
 if(i%10===0)key('Space')
 if(i%10===7)key('Space',true)
 const wasDown=vy<0
 tick()
 if(wasDown&&vy>=0)rebounds++
 assert(!hover&&!dash&&!boostJump&&abilities.stack.length===3,'rapid jumps keep powers')
 }
 assert(rebounds>=4,'buffered jumps on landing')
 // Run through Basecamp with all slots full and tap before each landing.
 setup(0,0,21);keys.add('KeyW');vz=-9
 tap('Space');tick()
 for(let i=1;i<=2;i++){
 for(let n=0;n<135&&!ground;n++){if(vy<0&&n%8===0)tap('Space');tick()}
 assert(ground&&buffer>0,'pre-landing jump buffered')
 tick()
 assert(!ground&&chain===i&&abilities.stack.length===3,'chain with powers on standby')
 }
 pad()
 key('Space');tick(145);key('Space',true)
 assert(!hover&&!dash&&abilities.stack.length===3,'holding jump leaves powers untouched')
 pad();hold()
 assert(hover&&abilities.charge===0,'instant Shift activation')
 release();assert(dash&&abilities.armed==='jump','dash on hold release')
 tap('Space');tick()
 assert(!powerHold,'tap during dash does not queue a power')
 while(dash)tick()
 hold();release()
 assert(boostJump&&vy>0&&abilities.armed==='dash','second held power after dash')
 tick(8);hold();release();assert(dash&&!abilities.armed,'last charge used in air')
 while(dash)tick()
 tap('Space');tick(3);assert(!hover&&vy<0,'no free midair power')
 for(const duration of [10,360]){
 pad();select('Digit1')
 hold()
 const baseY=pos.y
 tick(duration)
 assert(hover&&Math.abs(pos.y-baseY)<.001&&vy===0,'jump hover')
 showDashAim();assert(!guide.visible,'jump hides dash marker')
 release()
 while(vy>0)tick()
 assert(Math.abs(pos.y-baseY-(duration===360?35:4.42))<.05,'jump height')
 results.push(['jump',pos.y-baseY])
 tap('KeyQ');tick();assert(duration===360?flight==='land':!flight,'glider requires clearance')
 pad();select('Digit2')
 hold()
 key('KeyW');tick(duration);key('KeyW',true)
 assert(hover&&Math.abs(pos.z-23)<.001,'dash anchor')
 release()
 while(dash)tick()
 assert(Math.abs(23-pos.z-(duration===360?30:8))<.01,'dash length')
 results.push(['dash',23-pos.z])
 }
 pad();select('Digit2')
 hold();tick(10)
 speedEffects(0,10/120);const early=camera.fov
 tick(350);speedEffects(0,1)
 assert(early<40&&early>28&&camera.fov<22,'progressive zoom')
 const fixed=pos.clone()
 assert(hover&&fixed.y-14>4.1&&fixed.y-14<4.4,'stationary apex')
 key('KeyW');key('KeyA');key('KeyX');tick(60)
 assert(hover&&fixed.equals(pos)&&vy===0&&vx===0&&vz===0,'no hover drift')
 keys.clear();yaw=0
 showDashAim()
 const end=guide.position.clone()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible&&d.position.z<pos.z&&d.position.z>end.z),'dotted aim path')
 const torso=body.children.find(part=>part.isMesh)
 const ghostTorso=guide.children.find(part=>part.isMesh&&part.geometry===torso.geometry)
 assert(guide.visible&&ghostTorso,'runner ghost')
 assert(ghostTorso.material.transparent&&ghostTorso.material.color.b>.9,'translucent purple')
 assert(Math.abs(pos.distanceTo(end)-30)<.001,'charged destination')
 release();assert(dash&&abilities.armed===null,'air dash')
 yaw=1.1
 while(dash){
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
 pad();select('Digit2');ground=null;grace=0;pos.y=14+h;apex=90;vy=-40
 hold();release();assert(dash&&apex===pos.y&&Math.abs(apex-14-h)<.2,'dash resets damage height')
 for(let n=0;n<300&&!ground&&!crash;n++)tick()
 assert(h<16?!!ground:!!crash,'dash fall '+h)
 }
 pad();select('Digit1');hold();tick(360);release();tap('KeyQ')
 assert(autoChute&&!flight,'queued ascent')
 tick(210);assert(flight==='land'&&canopy.visible,'open at apex')
 for(const key of ['KeyE','KeyQ']){
 pad();ground=null;grace=0;pos.y=24;apex=24;tap(key)
 assert(!flight,'low deployment refused at 10 m')
 pos.y=24.01;tap(key)
 assert(!!flight,'high deployment accepted')
 }
 pad();ground=null;grace=0;pos.y=110;apex=115
 tap('KeyQ');tick(240);assert(flight==='land'&&!suit.visible,'independent glider')
 tap('KeyQ');assert(!flight&&apex===pos.y,'release glider')
 tap('KeyE');tick(84);assert(flight==='glide','independent suit')
 tap('KeyE');assert(!flight,'fold suit')
 tap('KeyQ');tick(4);tap('KeyE');assert(flight==='opening'&&!canopy.visible,'switch gear')
 tap('KeyQ');tick(240);assert(flight==='land'&&!suit.visible,'land configuration')
 const edge=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge.y,-7,edge);vz=-15;pace=1;keys.add('KeyW');tap('Space');tick()
 assert(vy>10&&vz< -16,'edge launch')
 keys.clear();keys.add('KeyA');tick(23)
 assert(vz< -15&&vx< -1&&vx> -4,'edge correction')
 for(const boost of [0,5]){
 pad();vz=-15;pace=1;flowFlash=boost;keys.add('KeyW');tap('Space');tick(2)
 keys.clear();keys.add('KeyD');tick(30)
 assert(vz< -13&&vx>1&&vx<5,'steering')
 keys.clear();keys.add('KeyS');tick(22)
 assert(vz< -10,'braking')
 }
 // Test isolated pickups at a known height above the playground.
 function airPad(kind){
 pad();pos.y=50;apex=50;ground=null;abilities.store(kind);grace=0;hold()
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
 const found=upper.area.found,initial=score
 collectRings()
 assert(upper.visible&&lower.visible&&last.visible,'no preview collection')
 release()
 while(dash)tick()
 assert(!upper.visible&&!lower.visible&&!last.visible&&high.visible&&wide.visible,'dash reach')
 assert(score===initial+3&&upper.area.found===found+3,'count once per ring and area')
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
 release();while(dash)tick()
 assert(pos.equals(blocked),'solid wall arrival')
 platforms.pop()
 for(const l of [14,15,6,7,8,9,10,12,13]){
 build(l);setTouchSprint(true)
 assert(!bolts.length,'no level bolts')
 if(l===8){
 assert(!abilities.armed,'empty launch deck inventory')
 stickZ=-1;tick(48);stickZ=0;tick(48)
 assert(abilities.armed==='surf','picked up Super Run')
 tap('ShiftLeft')
 for(let n=0;n<1600&&ground!==route[7];n++)tick()
 assert(ground===route[7],'power relay launch')
 }
 for(const t of route.slice(l===8?8:0)){
 let jumped=false
 const prev=ground
 if(prev.railSide){
 // Line up parallel to the glowing rail before the edge jump.
 for(let n=0;n<170;n++){
 const dx=prev.x-pos.x,dz=prev.z+prev.railSide*2.35-pos.z
 yaw=Math.atan2(-dx,-dz);stickZ=-Math.min(.7,Math.hypot(dx,dz)/3)
 tick()
 }
 stickZ=0;tick(40)
 }
 if(t.required){
 const dir=prev.heading
 const reach=t.required==='dash'?4.3:0
 const x=prev.x-reach*Math.sin(dir),z=prev.z-reach*Math.cos(dir)
 for(let n=0;n<220;n++){
 const dx=x-pos.x,dz=z-pos.z
 yaw=Math.atan2(-dx,-dz);stickZ=-Math.min(.8,Math.hypot(dx,dz)/3)
 tick()
 }
 stickZ=0;yaw=dir;tick(45)
 assert(ground===prev&&abilities.armed===t.required,'takeoff '+l+' '+t.order)
 const code='ShiftLeft'
 const range=Math.hypot(t.x-prev.x,t.z-prev.z)-reach
 hold()
 if(t.required==='dash')tick(Math.round(12+78*(range-8)/22))
 else tick(Math.min(150,Math.max(20,Math.ceil(12+(t.y-prev.y-4)*138/30.58))))
 key(code,true);jumped=true
 while(dash)tick()
 }
 for(let n=0;n<3600;n++){
 const dx=t.x-pos.x,dz=t.z-pos.z,d=Math.hypot(dx,dz)
 yaw=Math.atan2(-dx,-dz)
 stickZ=-Math.min(1,d/4)
 if(t.aerial){
 const drop=pos.y-t.y
 if(!jumped&&Math.hypot(pos.x-prev.x,pos.z-prev.z)>4&&d<145){tap('Space');jumped=true}
 if(jumped&&!flight&&pos.y-below()>10)toggleSuit()
 if(flight)stickZ=0
 if(flight==='glide'&&d<drop*2.15+14)toggleGlider()
 if(flight==='land')stickZ=T.MathUtils.clamp((7-3*d/Math.max(1,drop))/5,-1,1)
 }else if(prev.railSide){
 yaw=Math.atan2(-dx,-(dz+(d>6?prev.railSide*2.34:0)))
 if(!jumped&&d<21){tap('Space');jumped=true}
 }else if(!jumped&&d<(Math.hypot(vx,vz)>12?12.5:10.7)){tap('Space');jumped=true}
 tick()
 if(ground===t||crash)break
 }
 assert(ground===t,'miss '+l+' '+t.order+' '+JSON.stringify(t))
 }
 assert(won&&passed===checkpoints(),'win '+l+' '+nextGate)
 results.push([l,passed,elapsed])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.addInitScript(()=>{
 localStorage.setItem('skybound-highland-jigsaw-v1','255')
 localStorage.setItem('skybound-rift-jigsaw-v1','255')
 })
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
