import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// Exercise the real controller from each takeoff. Do not mutate the player's save.
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.addInitScript(existingPlayer)
 page.on('pageerror',console.error)
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+'\nwindow.traverseRift='+traverseRift.toString()})
 })
 await page.addInitScript(()=>{
 localStorage.setItem('skybound-highland-jigsaw-v1','255')
 localStorage.setItem('skybound-rift-jigsaw-v1','255')
 })
 await page.goto('http://localhost:3000')
 const result=await page.evaluate(()=>window.traverseRift())
 console.log(JSON.stringify(result))
 assert.equal(result.failed.length,0)
}finally{await browser.close()}

function traverseRift(){
 selectedWorld=true
 build(0)
 let passed=0
 const failed=[]
 function launch(a,b,speed,offset,boost=false){
 resetInput()
 checkpoint=a;spawn()
 abilities.stack.length=0;flowFlash=0
 for(const item of abilities.items){item.cooldown=0;item.claimed=false}
 const d=Math.hypot(b.x-a.x,b.z-a.z)
 const x=(b.x-a.x)/d,z=(b.z-a.z)/d
 yaw=Math.atan2(-x,-z)
 const edge=Math.min(a.w/Math.abs(x),a.d/Math.abs(z))*.5
 const start=offset===0?0:edge-offset
 pos.x+=x*start;pos.z+=z*start
 if(boost){
 abilities.tick(.001,pos,a,true)
 const charging=abilities.armed
 if(!charging)return false
 pressPower()
 const hold=charging==='dash'?.1+.65*(d-8)/22:2.93
 for(let i=0;i<hold*120;i++)step(1/120)
 releasePower()
 }else{
 keys.add('KeyW')
 if(speed>9){setTouchSprint(true);pace=(speed-11)/4}
 vx=speed*x;vz=speed*z
 if(!edgeReady(speed)&&offset===0)contact=.13
 pressJump()
 }
 for(let i=0;i<440;i++){
 if(boost&&a.launch.includes('Jump')){
 if(vy<15&&Math.hypot(b.x-pos.x,b.z-pos.z)>1)keys.add('KeyW')
 else keys.delete('KeyW')
 }
 step(1/120)
 if(ground===b)return true
 if(crash||swimming||ground&&ground!==a||pos.y<a.y-6)break
 }
 return false
 }
 const ledges=platforms.filter(p=>p.summit)
 const trips=[['Sunspire',ledges],['Starwatch',platforms.filter(p=>p.gallery!==undefined)]]
 for(const run of runs){
 trips.push([run.name,run.points],[run.name+' back',run.points.slice().reverse()])
 }
 for(const [name,track] of trips){
 for(let j=1;j<track.length;j++){
 const a=track[j-1],b=track[j]
 const d=Math.hypot(a.x-b.x,a.z-b.z)
 if(a.launch&&(d>17||b.y-a.y>6)&&launch(a,b,0,0,true)){passed++;continue}
 if([[15,.85],[12,.65],[9,.55],[15,0],[9,0],[15,.18],[13,1.6]].some(([speed,offset])=>launch(a,b,speed,offset))){passed++;continue}
 failed.push([name,j-1,+d.toFixed(1),+(b.y-a.y).toFixed(1)])
 }
 }
 // Start from rest, sprint off the cantilever, deploy and bank down to Sailport.
 for(const name of ['Sunwake','Starlight']){
 checkpoint=platforms.find(p=>p.sailRun===name)
 resetInput();spawn()
 yaw=name==='Sunwake'?-Math.PI/2:Math.PI/2
 keys.add('KeyW');setTouchSprint(true)
 for(let i=0;i<3200;i++){
 if(!ground&&!flight)toggleSuit()
 if(descent.target){
 const t=descent.target
 const error=yaw-Math.atan2(pos.x-t.x,pos.z-t.z)
 stickX=Math.max(-1,Math.min(1,Math.atan2(Math.sin(error),Math.cos(error))*3.9))
 }
 step(1/120)
 if(localStorage.getItem('skybound-rift-run-'+name))break
 if(crash||swimming)break
 }
 if(localStorage.getItem('skybound-rift-run-'+name))passed++
 else failed.push([name,pos.toArray(),descent.label])
 }
 return {passed,failed}
}
