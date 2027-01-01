import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
// Exercise the real controller from each takeoff. Do not mutate the player's save.
const browser=await launchBrowser()
try{
 const page=await browser.newPage()
 await page.addInitScript(existingPlayer,{puzzles:'jumpDash'})
 page.on('pageerror',console.error)
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await injectMain(page,'window.traverseRift='+traverseRift.toString())
 await page.goto(baseURL)
 const result=await page.evaluate(()=>window.traverseRift())
 console.log(JSON.stringify(result))
 assert.equal(result.failed.length,0)
 assert.equal(result.passed,359)
}finally{await browser.close()}

function traverseRift(){
 region.selectedWorld=true
 equipment.find('wingsuit');build(0)
 let passed=0
 const failed=[]
 function launch(a,b,speed,offset,boost=false){
 resetInput()
 race.checkpoint=a;spawn()
 abilities.clear();effects.flowFlash=0
 for(const item of abilities.items){item.cooldown=0;item.claimed=item.held=false}
 const d=Math.hypot(b.x-a.x,b.z-a.z)
 const x=(b.x-a.x)/d,z=(b.z-a.z)/d
 player.yaw=Math.atan2(-x,-z)
 const edge=Math.min(a.w/Math.abs(x),a.d/Math.abs(z))*.5
 const start=offset===0?0:edge-offset
 pos.x+=x*start;pos.z+=z*start
 if(boost){
 abilities.tick(.001,pos,a,true)
 const charging=abilities.armed
 if(!charging)return false
 pressPower()
 const hold=charging==='dash'?(d>19?.95:.5):1.3
 for(let i=0;i<hold*120;i++)step(1/120)
 releasePower()
 }else{
 keys.add('KeyW')
 if(speed>9){setTouchSprint(true);player.pace=(speed-11)/4}
 player.vx=speed*x;player.vz=speed*z
 if(!edgeReady(speed)&&offset===0)player.contact=.13
 pressJump()
 }
 for(let i=0;i<440;i++){
 if(boost&&a.launch.includes('Jump')){
 const off=Math.hypot(b.x-pos.x,b.z-pos.z)
 // Drift beside the ledge on the way up, then push over once above it.
 player.yaw=Math.atan2(pos.x-b.x,pos.z-b.z)
 if(off>(pos.y>b.y-1?1:b.w*.5+1.8))keys.add('KeyW')
 else keys.delete('KeyW')
 }
 step(1/120)
 if(player.ground===b)return true
 if(player.crash||player.swimming||player.ground&&player.ground!==a||pos.y<a.y-6)break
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
 race.checkpoint=platforms.find(p=>p.sailRun===name)
 resetInput();spawn()
 player.yaw=name==='Sunwake'?-Math.PI/2:Math.PI/2
 keys.add('KeyW');setTouchSprint(true)
 for(let i=0;i<3200;i++){
 if(player.ground&&!player.prepared)useEquipment()
 if(trials.descent.target){
 const t=trials.descent.target
 const error=player.yaw-Math.atan2(pos.x-t.x,pos.z-t.z)
 controls.stickX=Math.max(-1,Math.min(1,Math.atan2(Math.sin(error),Math.cos(error))*2))
 // Forward dives once the suit is open. Do that with height to spare, and hold back without it.
 if(player.flight){
 keys.delete('KeyW')
 const spare=pos.y-t.y-Math.hypot(pos.x-t.x,pos.z-t.z)*.32
 controls.stickZ=spare>8?-1:spare<0?1:0
 }
 }
 step(1/120)
 if(localStorage.getItem('skybound-rift-run-'+name))break
 if(player.crash||player.swimming)break
 }
 if(localStorage.getItem('skybound-rift-run-'+name))passed++
 else failed.push([name,pos.toArray(),trials.descent.label])
 }
 return {passed,failed}
}
