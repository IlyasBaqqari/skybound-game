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
 resetInput();spawn();pos.set(x,y,z);ground=p;grace=p?.14:0
 }
 function trial(sprint,edge){
 const base=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge?base.y:0,edge?-6.95:21,edge?base:fieldFloor)
 keys.add('KeyW');if(sprint)keys.add('ShiftLeft')
 vz=sprint?-15:-9
 const z=pos.z,y=pos.y
 let peak=0;buffer=.15
 for(let i=0;i<160;i++){
 tick();peak=Math.max(peak,pos.y-y)
 if(pos.y<=y&&vy<=0)break
 }
 return [z-pos.z,peak]
 }
 const groups=[...areas,trails]
 assert(groups.length===14&&groups.every(a=>a.total>0),'location rings')
 assert(groups.reduce((n,a)=>n+a.total,0)===rings.length,'ring totals')
 assert(new Set(groups.map(a=>a.material.color.getHex())).size===groups.length&&trails.material===gold,'unique colors and yellow trails')
 for(const a of groups){
 const sample=rings.find(r=>r.area===a)
 assert(sample.material===a.material,'material '+a.name)
 pos.copy(sample.position);pos.y-=1.13
 collectRings();collectRings()
 assert(a.found===1,'collection '+a.name)
 }
 assert(score===groups.length,'no double count')
 results.push(['locations',groups.length,'rings',rings.length,'trails',trails.total])
 build(0)
 assert(!score&&groups.every(a=>a.found===0),'counter reset')
 hud();const local=radar.getImageData(0,0,460,460).data
 $("map").click();hud();const overview=radar.getImageData(0,0,460,460).data
 assert(local.some((v,i)=>v!==overview[i]),"map toggle")
 $("map").click()
 const fov=camera.fov
 speedEffects(15,1)
 assert(camera.fov>fov+12&&airflow>.7,'sprint effects')
 speedEffects(0,1)
 assert(Math.abs(camera.fov-fov)<.1&&airflow<.005,'slowdown')
 const normal=trial(false,false),fast=trial(true,false)
 assert(fast[0]>normal[0]&&fast[1]<normal[1],'sprint arc')
 results.push({normal,fast})
 setup(46,0,0);keys.add('ShiftLeft');keys.add('KeyW')
 tick(610);assert(tired&&energy<.1,'exhaustion')
 tick(550);assert(!tired,'recovery')
 const base=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,base.y,-7,base);vz=-9;keys.add('KeyW');buffer=.15;tick()
 assert(vy>12&&vz< -10,'edge')
 setup(22.65,2,-10,null);keys.add('KeyW');vz=-10;tick(65)
 assert(runTime>.45&&vy> -1,'wall run')
 buffer=.15;tick(8);assert(kicked&&vx< -7&&vy>9,'wall leap')
 setup(22.65,2,-10,null);keys.add('KeyD');tick(5);buffer=.1;tick(8)
 assert(kicked&&vx< -7,'kick')
 setup(0,.4,-4.41,null);keys.add('KeyW');tick(45)
 assert(ground===base,'climb')
 // Running downhill at the lip of High Peak should also prime an edge jump.
 let ridge=false
 for(let z=-204;z<-150;z+=2){
 setup(-38,height(-38,z),z);vz=9
 if(edgeReady(9)){ridge=true;break}
 }
 assert(ridge,'terrain edge')
 setup(0,0,21);keys.add('KeyW');vz=-9;buffer=.15;tick()
 for(let n=0;n<150&&!ground;n++)tick()
 buffer=.15;tick();assert(chain===1&&-vz>10,'momentum chain')
 // A pivot needs a new direction, two distinct taps and a live surface.
 setup(0,0,21);vz=-9
 tapDirection('KeyW',100);tapDirection('KeyW',270)
 assert(!pivot,'straight double-tap')
 tapDirection('KeyS',300);tapDirection('KeyS',480)
 assert(pivot,'pivot armed')
 tick(10);assert(Math.hypot(vx,vz)<9,'pivot braking')
 tick(10);assert(vz>9,'pivot exit')
 setup(0,3,21,null);vz=-9;tapDirection('KeyS',500);tapDirection('KeyS',630)
 assert(!pivot,'air pivot')
 const charge=bolts.find(b=>b.o.position.x===19)
 setup(19,1.5,-7,platforms.find(p=>p.x===19&&p.z===-6));tick()
 assert(power>8&&charge.cooldown>20,'charge')
 keys.add('KeyW');keys.add('ShiftLeft');tick(600)
 assert(energy===1,'free sprint')
 tick(490);assert(!power,'charge expiry')
 setup(0,.4,-4.41,null);keys.add('KeyW');vz=-12;tick(25)
 assert(ground===base&&-vz>9,'vault carries speed')
 setup(0,0,28);tick();const origin=pos.clone()
 ground=null;pos.y=18;apex=18
 tick(160);assert(crash,'hard fall')
 tick(180);assert(!crash&&pos.distanceTo(origin)<.01,'safe return')
 setup(0,10,27,null);deployGear();assert(!flight,'at minimum')
 setup(0,10.1,27,null);deployGear();assert(flight==='opening','over minimum')
 tick(130);hud();assert(crash&&$('boost').classList.contains('injured'),'failed suit')
 tick(180);hud();assert(!crash&&!$('boost').classList.contains('injured'),'clear red')
 setup(0,64,27,null);deployGear()
 tick(179);assert(flight==='opening','1.5 second delay')
 tick();assert(flight==='glide','wingsuit')
 for(let i=0;i<900&&!crash;i++)tick()
 assert(crash,'unsafe landing')
 setup(0,33,27,null);deployGear();tick(181);deployGear()
 for(let i=0;i<230&&!crash;i++)tick()
 assert(crash,'late chute')
 setup(22.65,2,-10,null);keys.add('KeyD');vx=12;tick(15)
 assert(!runTime,'head on collision')
 // An early release resets the fall origin, not the landing tolerance.
 for(const h of [15.9,16.1]){
 setup(0,h,27,null);apex=120;flight='land';vy=-3
 hud();assert($('zone').textContent.includes(h<16?'SAFE':'RISK'),'drop gauge')
 deployGear();assert(!flight&&cutAway&&apex===h,'cut away')
 for(let i=0;i<240&&!ground&&!crash;i++)tick()
 assert(h<16?!!ground:!!crash,'cutaway landing '+h)
 }
 // Each generated water vertex lies on or above the rendered bed, and
 // belongs to one of the two connected water bodies.
 const water=waterMesh.geometry.attributes.position
 for(let i=0;i<water.count;i++){
 const x=water.getX(i),z=water.getZ(i)
 assert(height(x,z)<=waterline+.001,'shore clip '+x+' '+z)
 assert(Math.hypot(x-62,z-120)<61||Math.abs(x-riverX(z))<15&&Math.abs(z-135)<70,'stray water '+x+' '+z)
 }
 assert(routes.every(path=>path.every(p=>!wet(p.x,p.z)||platforms.some(q=>q.kind==='bridge'&&Math.abs(q.x-p.x)<q.w/2&&Math.abs(q.z-p.z)<q.d/2))),'submerged road')
 results.push(['shore vertices',water.count])
 const depths=[]
 for(const drop of [3,75]){
 setup(60,waterline+drop,106,null);apex=pos.y
 for(let n=0;n<500&&!swimming&&!crash;n++)tick()
 assert(swimming&&!crash,'lake entry')
 keys.add('KeyD');let min=pos.y
 for(let n=0;n<450;n++){tick();min=Math.min(min,pos.y)}
 assert(swimming&&pos.x>73&&pos.y>=4&&pos.y<5,'swim and rise')
 depths.push(waterline-min)
 keys.clear();keys.add('KeyW')
 for(let i=0;i<1300&&swimming;i++)tick()
 assert(ground&&!swimming,'exit beach')
 }
 assert(depths[1]>depths[0]+2,'depth scaling')
 results.push(['swimming',depths])
 setup(riverX(112),72,112,null);apex=72
 for(let i=0;i<500&&!swimming&&!crash;i++)tick()
 assert(swimming&&!crash,'canyon splash')
 for(const [x,z,y,length] of [[-250,137,24,70]]){
 setup(x,height(x,z),z);keys.add('KeyD')
 for(let i=0;i<(length+5)*120/9;i++)tick()
 assert(!swimming&&pos.x>=x+length,'cross bridge '+z)
 }
 for(const name of ['Breakwater','Switchyard']){
 const run=runs.find(r=>r.name===name)
 const first=run.points[0]
 setup(first.x,first.y,first.z,first);land(first)
 for(const target of run.points.slice(1)){
 let jumped=false
 for(let n=0;n<260;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 stickX=dx/Math.max(1,d);stickZ=dz/Math.max(1,d)
 if(!jumped&&d<8.5){buffer=.18;jumped=true}
 tick()
 if(ground===target&&d<1.1)break
 }
 assert(ground===target,'miss '+name+' '+target.stage)
 }
 assert(!attempt,'did not finish '+name)
 results.push([name,run.points.length])
 }
 const court=runs.find(r=>r.name==='Sunken Court')
 for(const k of [1,-1]){
 const i=k===1?0:2,p=court.points[i]
 setup(153+k*7.45,p.y,14+11*k,p)
 if(i===0)land(p)
 vz=-k*14;buffer=.14;keys.add('ShiftLeft')
 let longest=0
 for(let j=0;j<360;j++){
 const dz=court.points[i+1].z-pos.z
 stickZ=Math.sign(dz)*Math.min(1,Math.abs(dz)*.45)
 tick();longest=Math.max(longest,runTime)
 if(ground===court.points[i+1])break
 }
 assert(longest>.5&&ground===court.points[i+1],'court '+k+' wall '+longest)
 }
 const board=platforms.find(p=>p.x===66&&p.z===173)
 setup(66,board.y,178,board);keys.add('KeyW')
 for(let n=0;n<320&&pos.z>164;n++)tick()
 buffer=.16
 for(let n=0;n<440&&!swimming&&!crash;n++)tick()
 assert(swimming,'jump into lake')
 setup(-255,46,-221)
 const climbRoute=runs.find(r=>r.name==='Hollow Keep').points
 for(const target of climbRoute){
 let jumped=false
 for(let i=0;i<350;i++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 stickX=dx/Math.max(1,d);stickZ=dz/Math.max(1,d)
 if(!jumped&&d<7.45){buffer=.15;jumped=true}
 tick()
 if(ground===target&&d<1.3)break
 }
 assert(ground===target,'castle '+target.x+' '+target.z)
 }
 results.push(['keep',pos.y])
 // Use real movement from the forest trailhead up to the last overlook.
 setup(-148,38,-98)
 let s=0
 for(let n=0;n<22000&&summitStage<5;n++){
 const point=highland.getPointAt(Math.min(1,(s+2)/pathLength))
 const dx=point.x-pos.x,dz=point.z-pos.z,d=Math.hypot(dx,dz)
 stickX=dx/Math.max(.5,d);stickZ=dz/Math.max(.5,d)
 s=highlandDetail(pos.x,pos.z).t*pathLength
 if(ground&&breaks.some((t,i)=>Math.abs(t*pathLength-s-(i%3===2?11:i%3===0?8:7.2))<.12))buffer=.16
 if(ground&&ground!==fieldFloor&&ground.kind!=='pad'&&contact>.08&&breaks.some((t,i)=>i%3!==2&&Math.abs(t*pathLength-s)<5))buffer=.16
 tick()
 assert(!crash,'mountain fall '+s)
 }
 assert(summitStage===5,'climb '+s+'/'+pathLength+' stage '+summitStage)
 results.push(['summit',s,pos.y])
 resetInput();spawn()
 ground=fieldFloor
 yaw=-2.32;keys.add('KeyW');keys.add('ShiftLeft');tick(22);buffer=.18
 for(let n=0;n<140&&pos.y-below()<12;n++)tick()
 deployGear();assert(flight==='opening','summit launch')
 tick(181);assert(flight==='glide','flight')
 keys.clear();tick(320)
 deployGear();tick(239);assert(flight==='chute','two second deployment')
 tick(2);assert(flight==='land','open chute')
 for(let n=0;n<8000&&flight;n++)tick()
 assert(!crash&&ground&&!canopy.visible&&!suit.visible,'safe landing')
 results.push(['landing',pos.toArray()])
 for(const sprint of [false,true])for(let l=1;l<=3;l++){
 build(l);if(sprint)keys.add("ShiftLeft")
 for(const target of route){
 let jumped=false
 for(let n=0;n<420;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 stickX=dx/Math.max(1,d);stickZ=dz/Math.max(1,d)
 if(!jumped&&d<(tired||!sprint?9.8:12.3)){buffer=.14;jumped=true}
 tick()
 if(ground===target)break
 }
 assert(ground===target,'miss '+l+' '+target.order)
 }
 assert(won&&passed===3,'no win')
 results.push([l,score,passed,elapsed])
 won=false;resume();pos.set(0,23,2);ground=null;vx=vy=vz=0;apex=23
 for(let i=0;i<500&&!ground;i++)tick()
 assert(ground===checkpoint,'checkpoint respawn')
 }
 for(const l of [4,5]){
 build(l);resume()
 for(const target of route){
 let jumped=false
 for(let n=0;n<3000;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 const drop=pos.y-target.y
 yaw=Math.atan2(-dx,-dz);stickX=0;stickZ=-1
 if(target.aerial){
 const prev=route[target.order-2]
 if(!jumped&&Math.max(Math.abs(pos.x-prev.x),Math.abs(pos.z-prev.z))>4){buffer=.16;jumped=true}
 if(!ground&&!flight&&pos.y-below()>10)deployGear()
 if(flight)stickZ=0
 if(flight==='glide'&&d<drop*2.15+14)deployGear()
 if(flight==='land')stickZ=T.MathUtils.clamp((7-3*d/Math.max(1,drop))/5,-1,1)
 }else if(!jumped&&d<9.8){buffer=.14;jumped=true}
 tick()
 assert(!crash,'fall '+l+' '+target.order)
 if(ground===target)break
 }
 assert(ground===target,'miss '+l+' '+target.order+' '+JSON.stringify(target))
 }
 assert(won&&passed===3,'no win '+l)
 results.push([l,score,passed,elapsed])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
