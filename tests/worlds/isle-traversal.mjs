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
 await injectMain(page,'window.traverseIsles='+traverseIsles.toString())
 await page.goto(baseURL)
 const result=await page.evaluate(()=>window.traverseIsles())
 console.log(JSON.stringify(result))
 assert.equal(result.failed.length,0)
 assert.equal(result.passed,1291)
}finally{await browser.close()}

function traverseIsles(){
 region.selectedWorld=2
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
 const hold=charging==='dash'?(d>19?.95:.5):b.y-a.y>12?1.3:.8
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
 function wallRun(a,b){
 resetInput();race.checkpoint=a;spawn()
 const {side,alongX}=a.wallLine
 const dir=Math.sign(alongX?b.x-a.x:b.z-a.z)
 const axis=alongX?'x':'z',across=alongX?'z':'x'
 pos[across]+=side*2.34
 pos[axis]+=dir*2.72
 setTouchSprint(true);player.pace=1
 player.yaw=Math.atan2(alongX?-dir:0,alongX?0:-dir)
 keys.add('KeyW');player.vx=alongX?dir*15:0;player.vz=alongX?0:dir*15
 pressJump()
 let ran=false
 for(let i=0;i<270;i++){
 step(1/120);if(player.runTime>.05)ran=true
 if(player.ground===b)return ran
 if(player.crash)break
 }
 return false
 }
 const trips=region.islandRoutes.map(line=>[line[0].climbRoute||line.at(-1).peakName||runs.find(r=>r.points===line)?.name,line])
 const crown=region.islandRoutes.find(line=>line.at(-1).peakName==='Solstice').at(-1)
 const shrine=[crown,...platforms.filter(p=>p.sundialStep!==undefined),platforms.find(p=>p.temple===8)]
 trips.push(['Sun Temple crown',shrine],['Sun Temple return',shrine.slice().reverse()])
 for(const run of runs){
 if(run.points[0].wave)continue
 if(!region.islandRoutes.includes(run.points))trips.push([run.name,run.points])
 trips.push([run.name+' back',run.points.slice().reverse()])
 }
 // The market's low awning is the way back over the stalls.
 const market=trips.find(([name])=>name==='Night Market back')[1]
 market.splice(15,0,platforms.find(p=>p.x===120&&p.z===112&&p.w===4.6))
 for(let id=0;id<35;id++){
 const line=platforms.filter(p=>p.lane===id)
 if(!line[0].practice)trips.push(['Sea lane '+(id+1),line],['Sea lane '+(id+1)+' back',line.slice().reverse()])
 }
 // Last jumps onto the puzzle landmarks, including the optional high paths.
 function at(x,z){
 const deck=platforms.filter(p=>Math.hypot(p.x-x,p.z-z)<.9).sort((p,q)=>q.y-p.y)[0]
 if(!deck)throw Error('Missing ledge at '+[x,z])
 return deck
 }
 const walk=(name,...steps)=>trips.push([name,steps.map(q=>Array.isArray(q)?at(...q):q)])
 walk('Clock',region.islandRoutes[2][25],[-219.8,-149],[-216.8,-146],[-215,-151])
 walk('Port ship',[437,95],[432.8,91],[425,83])
 walk('Gale light',region.islandRoutes[12][17],[-342,336],[-350,341],[-351,351])
 walk('Gangway',region.islandRoutes[13][10],[-392,143],[-394,134],[-397,111])
 walk('Behind falls',region.islandRoutes[8][9],[-105,-324],[-106,-330])
 walk('Nest',region.islandRoutes[9].at(-1),[12,-61])
 walk('Lava balcony',region.islandRoutes[1][7],[-264,-291])
 walk('Market roof',region.islandRoutes[18][2],[120,112],[124,111],platforms.find(p=>p.z===region.islandRoutes[18][3].z&&p.y>10&&p.w===8.25))
 walk('West fort',region.islandRoutes[6][10],[-420,-316])
 const steps=Array.from({length:8},(_,j)=>[144-10*Math.cos(j*Math.PI/7),-242-7*Math.sin(j*Math.PI/7)])
 walk('Sundial',shrine.at(-2),...steps,[151,-239],[144,-235])
 for(const [name,direct] of trips){
 // Tall inner climbs go by way of a halfway ledge.
 const track=direct.flatMap((p,j)=>p.halfway&&direct[j+1]?.y>p.y+30?[p,p.halfway]:[p])
 for(let j=1;j<track.length;j++){
 const a=track[j-1],b=track[j]
 const d=Math.hypot(a.x-b.x,a.z-b.z)
 if(a.wallLine){
 if(wallRun(a,b))passed++
 else failed.push([name,'wall',j-1,pos.toArray().map(Math.round),player.runTime])
 continue
 }
 if(a.launch&&(d>17||b.y-a.y>6)&&launch(a,b,0,0,true)){passed++;continue}
 if([[15,.85],[12,.65],[9,.55],[15,0],[9,0],[15,.18],[13,1.6],[6,0],[4,0],[2,0]].some(([speed,offset])=>launch(a,b,speed,offset))){passed++;continue}
 failed.push([name,j-1,+d.toFixed(1),+(b.y-a.y).toFixed(1)])
 }
 }
 // Take off from both high shelves and steer through every hoop.
 for(const name of ['Firebird','Tailwind']){
 race.checkpoint=platforms.find(p=>p.sailRun===name)
 resetInput();spawn()
 player.yaw=-Math.PI/2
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
 if(localStorage.getItem('skybound-isles-run-'+name))break
 if(player.crash||player.swimming)break
 }
 if(localStorage.getItem('skybound-isles-run-'+name))passed++
 else failed.push([name,pos.toArray(),trials.descent.label])
 }
 return {passed,failed}
}
