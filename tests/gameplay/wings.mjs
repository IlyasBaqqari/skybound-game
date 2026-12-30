import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx:player.vx,vy:player.vy,vz:player.vz,contact:player.contact,ground:player.ground,climb:player.climb,wallTime:player.wallTime}))}
 for(const id of [27,28]){
 build(id);wear(id===27?'glider':'wingsuit')
 let jumped=false
 for(let n=0;n<8000&&!race.won;n++){
 const p=gateAt(),d=Math.hypot(pos.x-p.x,pos.z-p.z)
 player.yaw=Math.atan2(pos.x-p.x,pos.z-p.z)
 controls.stickZ=!player.flight?-1:id===27&&player.flight==='land'?T.MathUtils.clamp((7-3*d/Math.max(1,pos.y-p.y))/5,-1,1):0
 if(!jumped&&pos.z< -5){player.buffer=.16;jumped=true}
 if(!player.flight&&jumped&&pos.y-below()>10){if(id===27)openGlider();else readySuit()}
 tick()
 assert(!transition.wipe&&!player.crash,'course '+id+' target '+race.nextGate+' flight '+player.flight)
 }
 assert(race.won&&race.score===5,'finish '+id+' '+race.score)
 results.push([id,race.elapsed,race.passed,race.score])
 }
 // Each way of holding the suit trades speed for height, and turns differently.
 const fly=(z,x=0,pitch=mechanics.flight.steepView[0])=>{
 build(0);clearFlight();pos.set(0,400,0)
 Object.assign(player,{ground:null,grace:0,yaw:0,vx:0,vz:-mechanics.flight.wingsuitSpeed,vy:-mechanics.flight.wingsuitSink,flight:'glide',deploy:3,prepared:true})
 suit.visible=true;player.pitch=pitch;controls.stickZ=z;tick(240)
 const speed=Math.hypot(player.vx,player.vz),sink=-player.vy,yaw=player.yaw
 controls.stickX=x;tick(120)
 const turn=yaw-player.yaw
 controls.stickX=controls.stickZ=0;tick(240)
 assert(Math.abs(Math.hypot(player.vx,player.vz)-mechanics.flight.wingsuitSpeed)<.1&&Math.abs(player.vy+mechanics.flight.wingsuitSink)<.1,'levels out from '+z)
 clearFlight()
 return {speed,sink,turn,radius:speed/turn}
 }
 const level=fly(0,1),dive=fly(-1,1),back=fly(1,1)
 assert(dive.speed>level.speed+8&&dive.sink>level.sink*2,'dive '+JSON.stringify(dive))
 assert(back.speed<level.speed-4&&back.sink<level.sink-2,'pull back '+JSON.stringify(back))
 assert(dive.sink/dive.speed>level.sink/level.speed&&level.sink/level.speed>back.sink/back.speed,'speed costs height')
 assert(dive.radius>level.radius*1.5&&back.radius<level.radius*.7,'turns '+[dive,level,back].map(f=>f.radius))
 // Looking down steepens a dive, and does nothing without one.
 {const {steepView,steepSpeed,steepSink}=mechanics.flight,down=steepView[1]+.05
 const steep=fly(-1,0,down),calm=fly(0,0,down)
 assert(Math.abs(steep.speed-steepSpeed)<.5&&Math.abs(steep.sink-steepSink)<1,'steep dive '+JSON.stringify(steep))
 assert(Math.abs(calm.speed-level.speed)<.1&&Math.abs(calm.sink-level.sink)<.1,'looking down '+JSON.stringify(calm))}
 // A bank builds up and comes back through level, rather than switching from side to side.
 for(const flight of ['glide','land']){
 build(0);clearFlight();pos.set(0,400,0)
 Object.assign(player,{ground:null,grace:0,yaw:0,vx:0,vz:-7,vy:-3,flight,deploy:3,prepared:true})
 suit.visible=flight==='glide';canopy.visible=!suit.visible
 const turned=n=>{const yaw=player.yaw;tick(n);return yaw-player.yaw}
 controls.stickX=1
 const first=turned(12);tick(168)
 const full=turned(12)
 assert(first>0&&first<full*.3&&player.bank>.95,'bank builds '+[flight,first,full])
 controls.stickX=-1
 assert(turned(12)>full*.5,'bank carries on '+flight)
 tick(168)
 assert(turned(12)<-full*.9&&player.bank<-.95&&player.bank>=-1.01,'bank reverses '+flight)
 controls.stickX=0;clearFlight()
 assert(!player.bank&&!player.bankRate,'bank clears '+flight)
 }
 results.push(['suit',...[level,dive,back].map(f=>[f.speed,f.sink,f.radius].map(n=>+n.toFixed(1)))])
 build(11)
 for(const test of ['glide','respawn','keyboard','late']){
 if(test!=='glide')build(11)
 let jumped=false,restored=false,delay=0
 for(let n=0;n<12000&&!race.won;n++){
 const p=route[race.nextGate/4-1]
 const dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz),drop=pos.y-p.y
 const keyboard=test==='keyboard'||test==='late'
 if(!keyboard)player.yaw=Math.atan2(-dx,-dz)
 else if(n%18===0){
 const turn=Math.atan2(-dx,-dz)-player.yaw
 const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
 controls.stickX=Math.abs(angle)>.13?-Math.sign(angle):0
 }
 // Dive while there's height to spare, and hold the suit back when there isn't.
 const spare=drop-d*.3
 controls.stickZ=player.flight?keyboard&&p.hoop?spare>8?-1:spare<0?1:0:0:-1
 if(!jumped&&pos.z< -5){player.buffer=.15;jumped=true}
 if(!player.flight&&jumped&&pos.y-below()>10&&(test!=='late'||++delay>50))readySuit()
 if(player.flight==='glide'&&!p.hoop&&d<parachuteCarry(Math.hypot(player.vx,player.vz))+1)useEquipment()
 if(player.flight==='land')controls.stickZ=-Math.min(1,d/4)
 tick()
 assert(!player.crash&&!transition.wipe,'lost '+test+' '+race.nextGate+' '+player.flight+' '+drop)
 if(test==='respawn'&&race.passed===2&&!restored){
 requestRespawn();tick(120)
 assert(player.flight==='glide'&&race.nextGate===20&&!player.ground,'air respawn')
 restored=true
 }
 }
 assert(race.won&&race.passed===3,'incomplete '+test)
 if(test==='keyboard'||test==='late')assert(race.score===7,'air collections '+test)
 results.push([session.mode,test,race.elapsed,race.passed,race.score])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 const results=await page.evaluate(()=>window.test())
 console.log('Flight finishes',JSON.stringify(results))
}finally{await browser.close()}
