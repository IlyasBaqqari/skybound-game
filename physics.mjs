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
