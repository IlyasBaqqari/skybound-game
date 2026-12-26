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
 function setup(x,y,z,p=fieldFloor){
 resetInput();spawn();player.yaw=0;pos.set(x,y+(Math.hypot(x,z)<54&&(!p||p===fieldFloor)?14:0),z);player.ground=p;player.grace=p?.14:0
 }
 for(const sprint of [true,false])for(const {name} of courses){
 const run=runs.find(r=>r.name===name)
 const track=run.points.slice().reverse()
 const first=track[0]
 const second=track[1]
 const angle=Math.atan2(second.x-first.x,second.z-first.z)
 setup(first.x-3*Math.sin(angle),first.y,first.z-3*Math.cos(angle),first)
 if(sprint)setTouchSprint(true)
 else bolts.forEach(b=>b.cooldown=200)
 land(first);assert(trials.attempt?.dir===-1,'reverse start '+name)
 let slow=100
 for(const target of track.slice(1)){
 let jumped=false
 for(let n=0;n<300;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 const prev=run.points[target.stage+1],length=Math.hypot(target.x-prev.x,target.z-prev.z)
 const aimX=dx+6*(target.x-prev.x)/length,aimZ=dz+6*(target.z-prev.z)/length
 controls.stickX=aimX/Math.hypot(aimX,aimZ);controls.stickZ=aimZ/Math.hypot(aimX,aimZ)
 if(player.ground&&!jumped&&edgeReady(Math.hypot(player.vx,player.vz))){player.buffer=.14;jumped=true}
 tick()
 if(target!==track[1])slow=Math.min(slow,Math.hypot(player.vx,player.vz))
 if(player.ground===target)break
 if(player.crash||player.swimming)break
 }
 assert(player.ground===target,name+' stage '+target.stage)
 }
 assert(!trials.attempt,'incomplete '+name)
 
 results.push([name,Math.round(slow)])
 }

 for(const name of ['Breakwater','Switchyard','Hollow Keep']){
 const run=runs.find(r=>r.name===name)
 const track=run.points.slice().reverse(),first=track[0]
 setup(first.x,first.y,first.z,first);land(first);assert(trials.attempt?.dir===-1,'reverse start '+name)
 for(const target of track.slice(1)){
 let jumped=false
 for(let n=0;n<260;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 const scale=Math.min(8.5/(WALK), d/3)/Math.max(.01,d)
 controls.stickX=dx*scale;controls.stickZ=dz*scale
 if(!jumped&&player.ground&&(edgeReady(Math.hypot(player.vx,player.vz))||d<6)){player.buffer=.18;jumped=true}
 tick()
 if(player.ground===target&&d<1.1){controls.stickX=controls.stickZ=0;tick(35);break}
 }
 assert(player.ground===target,name+' stage '+target.stage)
 }
 assert(!trials.attempt,'incomplete '+name)
 results.push([name,run.points.length])
 }
 const court=runs.find(r=>r.name==='Sunken Court')
 for(const dir of [1,-1]){
 const path=dir>0?court.points:court.points.slice().reverse()
 const first=path[0]
 setup(first.x,first.y,first.z,first);land(first)
 assert(trials.attempt?.dir===dir,'court direction')
 setTouchSprint(true)
 for(let i=1;i<4;i++){
 const a=path[i-1],b=path[i],wall=i!==2
 const x=wall?153+Math.sign(a.x-153)*7.45:b.x
 if(!wall){controls.stickX=controls.stickZ=0;setTouchSprint(false);tick(60)}else setTouchSprint(true)
 if(wall){
 for(let j=0;j<180;j++){
 controls.stickX=T.MathUtils.clamp((x-pos.x)/3,-.6,.6)
 controls.stickZ=T.MathUtils.clamp((a.z-pos.z)/3,-.6,.6);tick()
 }
 }
 let jumped=false
 for(let j=0;j<450;j++){
 const dx=x-pos.x,dz=b.z-pos.z,d=Math.hypot(dx,dz)
 controls.stickX=dx/Math.max(2,d);controls.stickZ=dz/Math.max(2,d)
 if(!jumped&&d<(wall?24:10)){player.buffer=.14;jumped=true}
 tick()
 if(player.ground===b)break
 }
 assert(player.ground===b,'court '+dir+' stage '+i)
 }
 assert(!trials.attempt,'court complete')
 results.push([court.name,dir])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
