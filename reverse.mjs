import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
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
 for(const sprint of [true,false])for(const {name} of courses){
 const run=runs.find(r=>r.name===name)
 const track=run.points.slice().reverse()
 const first=track[0]
 const second=track[1]
 const angle=Math.atan2(second.x-first.x,second.z-first.z)
 setup(first.x-3*Math.sin(angle),first.y,first.z-3*Math.cos(angle),first)
 if(sprint)setTouchSprint(true)
 else bolts.forEach(b=>b.cooldown=200)
 land(first);assert(attempt?.dir===-1,'reverse start '+name)
 let slow=100
 for(const target of track.slice(1)){
 let jumped=false
 for(let n=0;n<300;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 const prev=run.points[target.stage+1],length=Math.hypot(target.x-prev.x,target.z-prev.z)
 const aimX=dx+6*(target.x-prev.x)/length,aimZ=dz+6*(target.z-prev.z)/length
 stickX=aimX/Math.hypot(aimX,aimZ);stickZ=aimZ/Math.hypot(aimX,aimZ)
 if(ground&&!jumped&&edgeReady(Math.hypot(vx,vz))){buffer=.14;jumped=true}
 tick()
 if(target!==track[1])slow=Math.min(slow,Math.hypot(vx,vz))
 if(ground===target)break
 if(crash||swimming)break
 }
 assert(ground===target,name+' stage '+target.stage)
 }
 assert(!attempt,'incomplete '+name)
 
 results.push([name,Math.round(slow)])
 }

 for(const name of ['Breakwater','Switchyard','Hollow Keep']){
 const run=runs.find(r=>r.name===name)
 const track=run.points.slice().reverse(),first=track[0]
 setup(first.x,first.y,first.z,first);land(first);assert(attempt?.dir===-1,'reverse start '+name)
 for(const target of track.slice(1)){
 let jumped=false
 for(let n=0;n<260;n++){
 const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz)
 const scale=Math.min(8.5/(WALK), d/3)/Math.max(.01,d)
 stickX=dx*scale;stickZ=dz*scale
 if(!jumped&&d<8.4){buffer=.18;jumped=true}
 tick()
 if(ground===target&&d<1.1){stickX=stickZ=0;tick(35);break}
 }
 assert(ground===target,name+' stage '+target.stage)
 }
 assert(!attempt,'incomplete '+name)
 results.push([name,run.points.length])
 }
 const court=runs.find(r=>r.name==='Sunken Court')
 for(const dir of [1,-1]){
 const path=dir>0?court.points:court.points.slice().reverse()
 const first=path[0]
 setup(first.x,first.y,first.z,first);land(first)
 assert(attempt?.dir===dir,'court direction')
 setTouchSprint(true)
 for(let i=1;i<4;i++){
 const a=path[i-1],b=path[i],wall=i!==2
 const x=wall?153+Math.sign(a.x-153)*7.45:b.x
 if(!wall){stickX=stickZ=0;setTouchSprint(false);tick(60)}else setTouchSprint(true)
 if(wall){
 for(let j=0;j<180;j++){
 stickX=T.MathUtils.clamp((x-pos.x)/3,-.6,.6)
 stickZ=T.MathUtils.clamp((a.z-pos.z)/3,-.6,.6);tick()
 }
 }
 let jumped=false
 for(let j=0;j<450;j++){
 const dx=x-pos.x,dz=b.z-pos.z,d=Math.hypot(dx,dz)
 stickX=dx/Math.max(2,d);stickZ=dz/Math.max(2,d)
 if(!jumped&&d<(wall?24:10)){buffer=.14;jumped=true}
 tick()
 if(ground===b)break
 }
 assert(ground===b,'court '+dir+' stage '+i)
 }
 assert(!attempt,'court complete')
 results.push([court.name,dir])
 }
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
