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
 assert(abilities.items.length===6,'rare pickups')
 const item=abilities.items[0]
 abilities.tick(.01,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 assert(item.cooldown===90&&abilities.armed===item.kind,'pickup')
 abilities.armed=null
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
 for(const duration of [10,360]){
 pad();abilities.points=12;tap('Digit1')
 assert(abilities.points===0&&abilities.armed==='jump','select jump')
 key('Digit1');tick(duration);key('Digit1',true)
 while(vy>0)tick()
 assert(Math.abs(pos.y-14-(duration===360?35:4.42))<.05,'jump height')
 results.push(['jump',pos.y-14])
 tap('KeyQ');tick();assert(flight==='land','chute')
 pad();abilities.points=12;tap('Digit2')
 key('Digit1');assert(Math.abs(pos.y-14.6)<.001,'tap lift')
 key('KeyW');tick(duration);tap('Space');tick(1);key('KeyW',true)
 assert(hover&&Math.abs(pos.z-23)<.001&&pos.y<=16.768,'grounded charge anchor')
 if(duration===360)assert(pos.y>16.76,'full lift')
 key('Digit1',true)
 while(dash)tick()
 assert(Math.abs(23-pos.z-(duration===360?30:8))<.01,'dash length')
 results.push(['dash',23-pos.z])
 }
 pad();abilities.points=12;tap('Digit2')
 tap('Space');tick(20);assert(vy>0&&abilities.armed==='dash','jump while armed')
 key('Digit1');tick(308);tap('Space');tick(52)
 assert(!ground&&abilities.fraction>.999&&abilities.armed==='dash','jump during charge')
 tick(5);const fixed=pos.clone()
 assert(hover&&fixed.y-14>4.3&&fixed.y-14<4.4,'stationary apex')
 key('KeyW');key('KeyA');key('KeyE')
 for(let i=0;i<10;i++){tap('Space');tick(24)}
 assert(hover&&fixed.equals(pos)&&vy===0&&vx===0&&vz===0,'no hover drift')
 keys.clear();yaw=0
 speedEffects(0,1);assert(camera.fov<36.1,'narrow fov')
 showDashAim()
 const end=guide.position.clone()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible&&d.position.z<pos.z&&d.position.z>end.z),'dotted aim path')
 const torso=body.children.find(part=>part.isMesh)
 const ghostTorso=guide.children.find(part=>part.isMesh&&part.geometry===torso.geometry)
 assert(guide.visible&&ghostTorso,'runner ghost')
 assert(ghostTorso.material.transparent&&ghostTorso.material.color.b>.9,'translucent purple')
 assert(Math.abs(pos.distanceTo(end)-30)<.001,'charged destination')
 key('Digit1',true);assert(dash&&abilities.armed===null,'air dash')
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
 pad();abilities.points=12;tap('Digit2')
 ground=null;pos.y=27;vy=-18;vx=12;vz=-6
 key('Digit1');tick(180)
 assert(hover&&pos.x===35&&pos.z===23&&pos.y>28&&pos.y<28.2,'fall arrested and lifted')
 tick(250);assert(Math.abs(pos.y-29.1675)<.001,'air lift cap')
 key('Digit1',true);while(dash)tick()
 assert(vy===0&&Math.abs(pos.y-29.1675)<.001,'dash holds altitude')
 pad();abilities.points=12;tap('Digit1');tap('Digit1');tap('KeyQ')
 assert(autoChute&&!flight,'queued ascent')
 tick(80);assert(flight==='land'&&canopy.visible,'open at apex')
 pad();abilities.points=12;tap('Digit1');key('Digit1');tap('Space');tick(52)
 assert(!ground&&abilities.armed==='jump'&&!hover,'jump with jump power')
 const takeoff=pos.y;key('Digit1',true);tick(4)
 assert(vy>10&&boostJump&&pos.y>takeoff&&!abilities.armed,'second jump')
 tap('Space');tick(3);assert(!buffer||!ground,'no free jump')
 const edge=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge.y,-7,edge);vz=-15;pace=1;keys.add('KeyW');tap('Space');tick()
 assert(vy>10&&vz< -16,'edge launch')
 keys.clear();keys.add('KeyA');tick(23)
 assert(vz< -15&&vx< -1&&vx> -4,'edge correction')
 for(const boost of [0,5]){
 pad();vz=-15;pace=1;power=boost;keys.add('KeyW');tap('Space');tick(2)
 keys.clear();keys.add('KeyD');tick(30)
 assert(vz< -13&&vx>1&&vx<5,'steering')
 keys.clear();keys.add('KeyS');tick(22)
 assert(vz< -10,'braking')
 }
 // Test isolated pickups at a known height above the playground.
 function airPad(kind){
 pad();pos.y=50;apex=50;ground=null;abilities.armed=kind;pressPower()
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
 tick(10);showDashAim()
 assert(Math.abs(pos.distanceTo(guide.position)-8)<.001,'tap range')
 const upper=ring(0,4,-3),lower=ring(0,-4,-6),last=ring(0,3.9,-9)
 const high=ring(0,4.1,-5),wide=ring(1.3,3,-5)
 const found=upper.area.found,initial=score
 collectRings()
 assert(upper.visible&&lower.visible&&last.visible,'no preview collection')
 releasePower()
 while(dash)tick()
 assert(!upper.visible&&!lower.visible&&!last.visible&&high.visible&&wide.visible,'dash reach')
 assert(score===initial+3&&upper.area.found===found+3,'count once per ring and area')
 airPad('jump')
 const close=ring(4,0,0),diagonal=ring(-2.8,4,2.8),far=ring(3,4,3)
 collectRings();assert(close.visible,'normal collection unchanged')
 releasePower();assert(!close.visible&&diagonal.visible,'jump launch')
 tick(46);assert(!diagonal.visible&&far.visible,'jump horizontal radius')
 airPad('dash')
 platforms.push({x:35,y:60,z:18,w:8,d:2,kind:'wall'})
 tick(48);showDashAim()
 const blocked=guide.position.clone()
 assert(Math.abs(blocked.z-19.231)<.001,'solid wall preview')
 releasePower();while(dash)tick()
 assert(pos.equals(blocked),'solid wall arrival')
 platforms.pop()
 for(const l of [6,7,8,9,10,12,13]){
 build(l);keys.add('ShiftLeft')
 for(const t of route){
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
 const code='Digit1'
 const range=Math.hypot(t.x-prev.x,t.z-prev.z)-reach
 key(code)
 if(t.required==='dash')tick(Math.round(18+342*(range-8)/22))
 else if(t.airMove){
 tick(Math.max(0,Math.ceil(18+(t.y-prev.y-5)*342/30.58)-51))
 tap('Space');tick(51)
 }else tick(Math.ceil(18+(t.y-prev.y-3)*342/30.58))
 key(code,true);jumped=true
 while(dash)tick()
 }
 for(let n=0;n<2400;n++){
 const dx=t.x-pos.x,dz=t.z-pos.z,d=Math.hypot(dx,dz)
 yaw=Math.atan2(-dx,-dz)
 stickZ=-Math.min(1,d/4)
 if(t.aerial){
 const drop=pos.y-t.y
 if(!jumped&&Math.hypot(pos.x-prev.x,pos.z-prev.z)>4&&d<145){tap('Space');jumped=true}
 if(jumped&&!flight&&pos.y-below()>10)deployGear()
 if(flight)stickZ=0
 if(flight==='glide'&&d<drop*2.15+14)deployGear()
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
 assert(won&&passed===3,'win '+l+' '+nextGate)
 results.push([l,passed,elapsed])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
