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
 await route.fulfill({response,body:await response.text()+'\nwindow.traverseIsles='+traverseIsles.toString()})
 })
 await page.addInitScript(()=>{
 localStorage.setItem('skybound-highland-jigsaw-v1','255')
 localStorage.setItem('skybound-rift-jigsaw-v1','255')
 })
 await page.goto('http://localhost:3000')
 const result=await page.evaluate(()=>window.traverseIsles())
 console.log(JSON.stringify(result))
 assert.equal(result.failed.length,0)
}finally{await browser.close()}

function traverseIsles(){
 selectedWorld=2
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
 const hold=charging==='dash'?.1+.65*(d-8)/22:3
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
 function wallRun(a,b){
 resetInput();checkpoint=a;spawn()
 const {side,alongX}=a.wallLine
 const dir=Math.sign(alongX?b.x-a.x:b.z-a.z)
 const axis=alongX?'x':'z',across=alongX?'z':'x'
 pos[across]+=side*2.34
 pos[axis]+=dir*2.72
 setTouchSprint(true);pace=1
 yaw=Math.atan2(alongX?-dir:0,alongX?0:-dir)
 keys.add('KeyW');vx=alongX?dir*15:0;vz=alongX?0:dir*15
 pressJump()
 let ran=false
 for(let i=0;i<270;i++){
 step(1/120);if(runTime>.05)ran=true
 if(ground===b)return ran
 if(crash)break
 }
 return false
 }
 const trips=islandRoutes.map(line=>[line[0].climbRoute||line.at(-1).peakName||runs.find(r=>r.points===line)?.name,line])
 const crown=islandRoutes.find(line=>line.at(-1).peakName==='Solstice').at(-1)
 const shrine=[crown,...platforms.filter(p=>p.sundialStep!==undefined),platforms.find(p=>p.temple===8)]
 trips.push(['Sun Temple crown',shrine],['Sun Temple return',shrine.slice().reverse()])
 for(const run of runs){
 if(run.points[0].wave)continue
 if(!islandRoutes.includes(run.points))trips.push([run.name,run.points])
 trips.push([run.name+' back',run.points.slice().reverse()])
 }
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
 walk('Clock',islandRoutes[2][25],[-219.8,-149],[-216.8,-146],[-215,-151])
 walk('Port ship',[437,95],[432.8,91],[425,83])
 walk('Gale light',islandRoutes[12][17],[-342,336],[-350,341],[-351,351])
 walk('Gangway',islandRoutes[13][10],[-392,143],[-394,134],[-397,111])
 walk('Behind falls',islandRoutes[8][9],[-105,-324],[-106,-330])
 walk('Nest',islandRoutes[9].at(-1),[12,-61])
 walk('Lava balcony',islandRoutes[1][7],[-264,-291])
 walk('Market roof',islandRoutes[18][2],[120,112],[124,111],platforms.find(p=>p.z===islandRoutes[18][3].z&&p.y>10&&p.w===8.25))
 walk('West fort',islandRoutes[6][10],[-420,-316])
 const steps=Array.from({length:8},(_,j)=>[144-10*Math.cos(j*Math.PI/7),-242-7*Math.sin(j*Math.PI/7)])
 walk('Sundial',shrine.at(-2),...steps,[151,-239],[144,-235])
 for(const [name,track] of trips){
 for(let j=1;j<track.length;j++){
 const a=track[j-1],b=track[j]
 const d=Math.hypot(a.x-b.x,a.z-b.z)
 if(a.wallLine){
 if(wallRun(a,b))passed++
 else failed.push([name,'wall',j-1,pos.toArray().map(Math.round),runTime])
 continue
 }
 if(a.launch&&(d>17||b.y-a.y>6)&&launch(a,b,0,0,true)){passed++;continue}
 if([[15,.85],[12,.65],[9,.55],[15,0],[9,0],[15,.18],[13,1.6],[6,0],[4,0],[2,0]].some(([speed,offset])=>launch(a,b,speed,offset))){passed++;continue}
 failed.push([name,j-1,+d.toFixed(1),+(b.y-a.y).toFixed(1)])
 }
 }
 // Take off from both high shelves and steer through every hoop.
 for(const name of ['Firebird','Tailwind']){
 checkpoint=platforms.find(p=>p.sailRun===name)
 resetInput();spawn()
 yaw=-Math.PI/2
 keys.add('KeyW');setTouchSprint(true)
 for(let i=0;i<3200;i++){
 if(!ground&&!flight)toggleSuit()
 if(descent.target){
 const t=descent.target
 const error=yaw-Math.atan2(pos.x-t.x,pos.z-t.z)
 stickX=Math.max(-1,Math.min(1,Math.atan2(Math.sin(error),Math.cos(error))*3.9))
 }
 step(1/120)
 if(localStorage.getItem('skybound-isles-run-'+name))break
 if(crash||swimming)break
 }
 if(localStorage.getItem('skybound-isles-run-'+name))passed++
 else failed.push([name,pos.toArray(),descent.label])
 }
 return {passed,failed}
}
