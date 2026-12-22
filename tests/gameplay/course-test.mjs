import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const levels=process.argv.slice(2).map(Number)
 const failed=[]
 for(const level of levels.length?levels:[1,2,3,14,15,4,5,6,10,17,18,7,9,19,12,20,21,8,22,23,24,25,13,26]){
 try{await page.evaluate(args=>window.qa(...args),[level,process.env.TIMING])}catch(e){console.log(e.message.split('\n')[0]);failed.push(level)}
 }
 assert.deepEqual(failed,[])
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function harness(){
 const tick=(n=1)=>{for(let j=0;j<n&&!race.won;j++)step(1/120)}
 const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 const tap=code=>{key(code);key(code,true)}
 const assert=(b,msg)=>{if(!b)throw Error(session.mode+' '+msg+' '+JSON.stringify({pos,vy:player.vy,ground:player.ground?.order||player.ground?.kind,runTime:player.runTime,yaw:player.yaw,flight:player.flight,crash:!!player.crash,wipe:transition.wipe,armed:abilities.armed,nextGate:race.nextGate}))}
 function approach(x,z){
 for(let n=0;n<160;n++){
 const dx=x-pos.x,dz=z-pos.z
 player.yaw=Math.atan2(-dx,-dz);controls.stickZ=-Math.min(.8,Math.hypot(dx,dz)/2)
 tick()
 }
 controls.stickZ=0;tick(40)
 }
 return (l,timing)=>{
 const early=timing==='early',late=timing==='late'
 build(l);setTouchSprint(true)
 let initial=0
 function waterLeg(){
 const origin=player.ground
 const item=abilities.items.find(i=>i.kind==='surf'&&Math.hypot(i.x-pos.x,i.z-pos.z)<8)
 const r=park.ramps[origin.relayLaunch?1:initial/8]
 const pts=route.slice(initial,initial+7),t=route[initial+7]
 approach(item.x,item.z);player.yaw=player.ground.heading
 tap('ShiftLeft')
 let j=0,hopped=false,kick=false
 for(let n=0;n<1600&&player.ground!==t&&!race.won;n++){
 while(j<7&&(pts[j].x-pos.x)*r.dx+(pts[j].z-pos.z)*r.dz<1)j++
 const b=pts[j]||r
 if(!park.riding&&!park.flying&&!kick)player.yaw=Math.atan2(pos.x-b.x,pos.z-b.z)
 const boom=pts[3].boom
 if(boom&&!hopped&&(boom.x-pos.x)*r.dx+(boom.z-pos.z)*r.dz<8.8){tap('Space');hopped=true}
 if(origin.relayLaunch&&park.flying&&player.vy<(early?16:late?-6:6)){
 assert(abilities.armed==='dash','stored launch dash')
 key('ShiftLeft');tick(90);key('ShiftLeft',true)
 while(powerState.dash)tick()
 }
 if(r.bank&&park.tilt>1.13&&!kick){tap('Space');kick=true}
 tick();if(transition.wipe||player.crash)break
 }
 assert(player.ground===t||race.won,'water landing '+t.order)
 initial+=8
 }
 while(player.ground?.waterStart&&!race.won)waterLeg()
 for(const t of route.slice(initial)){
 if(player.ground?.waterStart){initial=player.ground.order;waterLeg();if(race.won)break}
 if(t.dive){
 if(player.ground){player.yaw=player.ground.heading;controls.stickZ=-1;tap('Space')}
 for(let n=0;n<1000&&!race.won&&gateAt()===t;n++){
 player.yaw=Math.atan2(pos.x-t.x,pos.z-t.z)
 if(!player.flight&&pos.y-below()>10)toggleSuit()
 if(player.flight)controls.stickZ=0
 tick()
 assert(!transition.wipe&&!player.crash,'canyon dive '+t.order)
 }
 assert(gateAt()!==t&&(!t.bonus||!t.bonus.visible),'canyon gate '+t.order)
 continue
 }
 let jumped=false
 const prev=player.ground;assert(!!prev,"lost ground before "+t.order)
 const rail=prev.rail||(prev.railSide?{nx:0,nz:prev.railSide}:null)
 if(rail){
 approach(prev.x+rail.nx*2.36,prev.z+rail.nz*2.36)
 player.yaw=prev.heading
 }
 if(t.liftOff){
 assert(abilities.armed==='jump','launch jump')
 player.yaw=prev.heading;key('ShiftLeft');tick(152);key('ShiftLeft',true);jumped=true
 }else if(t.sequence){
 const aim=prev.heading
 approach(prev.x-4*Math.sin(aim),prev.z-4*Math.cos(aim))
 player.yaw=aim
 assert(abilities.stack.length===t.sequence.length&&abilities.trialSlots>=t.sequence.length,'storage at '+t.order)
 for(const [index,kind] of t.sequence.entries()){
 assert(abilities.armed===kind,'chain order '+t.order)
 key('ShiftLeft')
 tick(kind==='jump'?150:90)
 key('ShiftLeft',true)
 if(kind==='dash')while(powerState.dash&&!transition.wipe)tick()
 if(index<t.sequence.length-1)tick(kind==='jump'?(early?68:late?239:118):(early?6:late?52:24))
 }
 assert(!abilities.armed,'charge consumption')
 jumped=true
 }else if(t.required){
 const dir=prev.heading
 const reach=t.required==='dash'?4.2:0
 approach(prev.x-reach*Math.sin(dir),prev.z-reach*Math.cos(dir))
 player.yaw=dir
 assert(player.ground===prev&&abilities.armed===t.required,'takeoff '+t.order)
 const range=Math.hypot(t.x-prev.x,t.z-prev.z)-reach
 key('ShiftLeft')
 if(t.required==='dash')tick(Math.min(90,Math.round(12+78*(range-8)/22)))
 else tick(Math.min(150,Math.max(20,Math.ceil(12+(t.y-prev.y-4)*138/30.58))))
 key('ShiftLeft',true);jumped=true
 while(powerState.dash&&!transition.wipe&&!race.won)tick()
 }
 let ran=0
 for(let n=0;n<4400;n++){
 const guide=t.airLine?.[t.airIndex]||t
 const dx=guide.x-pos.x,dz=guide.z-pos.z,d=Math.hypot(dx,dz)
 if(!rail)player.yaw=Math.atan2(-dx,-dz)
 controls.stickZ=-Math.min(1,d/4)
 if(t.aerial){
 const drop=pos.y-t.y
 if(!jumped&&Math.hypot(pos.x-prev.x,pos.z-prev.z)>4){tap('Space');jumped=true}
 if(jumped&&!player.flight&&(!t.liftOff||player.vy<=1)&&pos.y-below()>10)toggleSuit()
 if(player.flight)controls.stickZ=0
 if(player.flight==='glide'&&guide===t&&d<drop*2.15+14)toggleGlider()
 if(player.flight==='land')controls.stickZ=T.MathUtils.clamp((7-3*d/Math.max(1,drop))/5,-1,1)
 }else if(rail){
 if(!jumped&&Math.hypot(pos.x-prev.x,pos.z-prev.z)>3.42){tap('Space');jumped=true}
 if(d<6)player.yaw=Math.atan2(-dx,-dz)
 }else if(!jumped&&d<(session.mode===2&&[5,17].includes(t.order)?14.35:Math.hypot(player.vx,player.vz)>12?12:10)&&dx*player.vx+dz*player.vz>d*Math.hypot(player.vx,player.vz)*.88){tap('Space');jumped=true}
 tick()
 ran=Math.max(ran,player.runTime)
 if(player.ground===t||player.crash||transition.wipe||race.won)break
 }
 assert(race.won||player.ground===t,'miss '+t.order+' aim '+[t.x,t.y,t.z].map(Math.round))
 if(t.airLine)assert(t.airLine.every(h=>!h.bonus.visible),'air rings '+t.order)
 if(rail)assert(ran>.18,'no wall run '+t.order)
 }
 assert(race.won&&race.passed===checkpoints(),'finish')
 console.log('OK',l,route.length,race.passed,Math.round(race.elapsed))
 }
}
