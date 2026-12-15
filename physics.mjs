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
 const charge=bolts.find(b=>b.o.position.x===3.5)
 setup(3.5,0,-4);tick()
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
 setup(0,28,27,null);deployGear();assert(!flight,'low flight')
 setup(0,34,27,null);deployGear();assert(flight==='opening','opening suit')
 tick(110);assert(flight==='glide','wingsuit')
 for(let i=0;i<500&&!crash;i++)tick()
 assert(crash,'unsafe landing')
 setup(0,32.1,27,null);vy=-15;deployGear();tick(106);deployGear()
 for(let i=0;i<200&&!crash;i++)tick()
 assert(crash,'late chute')
 // Traverse the complete mountain path from the gravel trail.
 setup(-70,106,-270)
 for(const target of platforms.filter(p=>p.kind==='alpine')){
 let jumped=false
 for(let n=0;n<270;n++){
 const x=target.x-pos.x,z=target.z-pos.z,d=Math.hypot(x,z)
 stickX=x/Math.max(1,d);stickZ=z/Math.max(1,d)
 if(!jumped&&d<7.2){buffer=.14;jumped=true}
 tick()
 if(ground===target)break
 }
 assert(ground===target,'summit '+target.x+' '+target.y)
 }
 setup(-19,175.5,-221,platforms.find(p=>p.y===175.5))
 yaw=-2.32;keys.add('KeyW');keys.add('ShiftLeft');tick(18);buffer=.18
 for(let n=0;n<160&&pos.y-below()<32;n++)tick()
 deployGear();assert(flight==='opening','summit launch')
 tick(120);assert(flight==='glide','flight')
 keys.clear();tick(300)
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
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
