// Slides, drops, steep banks, where a crash on them leads back to, and Flow from
// jumping up hills.
import assert from 'node:assert/strict'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer,{puzzles:'jumpDash',gear:true})
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
const errors=[];page.on('pageerror',e=>errors.push(e.message))
await injectMain(page,'window.test='+run.toString())
function run(){
 const {slope,superRun}=mechanics,out={}
 const grade=(x,z,r=1)=>Math.hypot(height(x+r,z)-height(x-r,z),height(x,z+r)-height(x,z-r))/2/r
 const uphill=(x,z)=>{const a=height(x+1,z)-height(x-1,z),b=height(x,z+1)-height(x,z-1),m=Math.hypot(a,b);return[a/m,b/m]}
 const clear=(x,z,m=3)=>!platforms.some(p=>Math.abs(p.x-x)<p.w/2+m&&Math.abs(p.z-z)<p.d/2+m)
 const {wet,deepWater,waterAt}=water
 // Open places that match, always in the same order.
 function find(count,match,cx=0,cz=0,reach=region.limit-40){
 const found=[]
 for(let i=1;i<150000&&found.length<count;i++){
 const x=cx+((i*.754877)%1*2-1)*reach,z=cz+((i*.569841)%1*2-1)*reach
 if(clear(x,z)&&match(x,z))found.push([x,z])
 }
 if(found.length<count)throw Error('Only '+found.length+' places found for '+match)
 return found
 }
 function setup(x,z,heading){
 resetInput();spawn();pos.set(x,height(x,z),z);player.ground=fieldFloor;player.apex=pos.y;player.yaw=heading
 }
 const facing=(x,z)=>Math.atan2(-x,-z)
 function surfUp(x,z,seconds){
 const [ux,uz]=uphill(x,z);setup(x,z,facing(ux,uz));player.vx=ux*20;player.vz=uz*20
 startSurf(seconds);keys.add('KeyW')
 }
 const even=(lo,hi)=>(x,z)=>!wet(x,z)&&[1,.3,2].every(r=>grade(x,z,r)>lo&&grade(x,z,r)<hi)&&highlandDetail(x,z).distance>12
 const {peakX,peakZ}=mountain
 build(0)

 // Steeper hills slide faster. Gentle ground doesn't slide.
 const speed=(lo,hi)=>{
 const top=find(5,even(lo,hi)).map(([x,z])=>{setup(x,z,0);let v=0;for(let i=0;i<90;i++){step(1/120);if(player.sliding)v=Math.max(v,Math.hypot(player.vx,player.vz)*Math.hypot(1,player.fall.grade))}return v})
 return top.sort((a,b)=>a-b)[2]
 }
 out.speeds=[speed(.5,.8),speed(1.3,1.5),speed(2,2.4)]

 // Too steep to slide: fall with their back to the face, and a long drop crashes.
 const sheer=find(24,(x,z)=>height(x,z)>95&&[1,.3].every(r=>grade(x,z,r)>4),peakX,peakZ,70)
 out.drops={slipped:0,facedAway:0,crashed:0}
 for(const [x,z] of sheer){
 setup(x,z,0);step(1/120);if(player.slipping)out.drops.slipped++
 for(let i=0;i<50;i++)step(1/120)
 const r=runner.rotation.y
 if(player.slipping&&-Math.sin(r)*player.fall.x-Math.cos(r)*player.fall.z>.5)out.drops.facedAway++
 for(let i=0;i<400&&!player.crash;i++)step(1/120)
 if(player.crash)out.drops.crashed++
 }

 // A Super Run up rock that gets too steep ends in a drop. It is only a crash
 // when there was no climb before it.
 const climbs=remember=>{
 const keep=superRun.climbMemory;if(!remember)superRun.climbMemory=0
 let hits=0,falls=0
 for(const [x,z] of sheer){
 surfUp(x,z,20)
 for(let i=0;i<360;i++){
 const running=powerState.surfTime>0,solid=!clear(pos.x,pos.z,1.5);step(1/120)
 if(player.crash){if(running&&player.crash.burst&&!solid)hits++;break}
 if(running&&!powerState.surfTime&&player.slipping){falls++;break}
 }
 keys.clear()
 }
 superRun.climbMemory=keep
 return {hits,falls}
 }
 out.climbs=climbs(true);out.withoutMemory=climbs(false)

 // Nothing steep is ever kept as somewhere to come back to.
 out.steepRespawns=0;out.steepStarts=0
 for(const [x,z] of [...sheer,...find(12,even(1.3,2.4))]){
 surfUp(x,z,.4);const start=powerState.runStart
 if(start&&start.x===x&&start.z===z)out.steepStarts++
 for(let i=0;i<120&&!player.crash;i++){
 step(1/120);const s=player.safe
 if(s?.surface===fieldFloor&&grade(s.x,s.z)>=slope.settleGrade)out.steepRespawns++
 }
 keys.clear()
 }

 // Swimmers glide along steep banks without climbing out, and slide off them
 // after a jump.
 const banks=[]
 for(const [x,z] of find(20,(x,z)=>!wet(x,z)&&[1,.3].every(r=>grade(x,z,r)>1.4&&grade(x,z,r)<4)&&height(x,z)-waterAt(x,z)<1.6&&[2,3,4,5].some(d=>{const [a,b]=uphill(x,z);return deepWater(x-a*d,z-b*d)}))){
 const [a,b]=uphill(x,z);let d=1;while(!deepWater(x-a*d,z-b*d))d+=.5
 banks.push([x-a*(d+1),z-b*(d+1),a,b])
 }
 const swim=(angle,jump)=>banks.map(([x,z,a,b])=>{
 const c=Math.cos(angle),s=Math.sin(angle)
 setup(x,z,facing(a*c-b*s,b*c+a*s));keys.add('KeyW')
 let changes=0,was,slid=false,far=0
 for(let i=0;i<240;i++){
 if(jump&&i===70)player.buffer=.19
 const px=pos.x,pz=pos.z;step(1/120)
 if(i>60)far+=Math.hypot(pos.x-px,pos.z-pz)
 const now=player.swimming+'/'+player.sliding;if(was&&now!==was)changes++;was=now
 slid||=player.sliding||player.slipping
 }
 keys.clear();return {changes,slid,speed:far/1.5}
 })
 const middle=(list,key)=>list.map(r=>r[key]).sort((a,b)=>a-b)[list.length>>1]
 const straight=swim(0),angled=swim(.8),jumped=swim(0,true)
 out.water={flicker:middle(straight,'changes'),slid:straight.filter(r=>r.slid).length,glide:middle(angled,'speed'),jumps:jumped.filter(r=>r.slid).length,banks:banks.length}

 // Banks under a bridge don't stop anyone walking over it.
 const decks=platforms.filter(p=>p.kind==='bridge'&&p.w>4&&p.d>4&&deepWater(p.x,p.z)).slice(0,30)
 out.decks={count:decks.length,stuck:0}
 for(const p of decks)for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 setup(p.x,p.z,heading);pos.y=p.y;player.apex=p.y;player.ground=p;player.repelled=true;keys.add('KeyW')
 for(let i=0;i<30;i++)step(1/120)
 if(Math.hypot(pos.x-p.x,pos.z-p.z)<1&&!collision.nearbyWall(-Math.sin(heading),-Math.cos(heading)))out.decks.stuck++
 keys.clear()
 }

 // A kick off a slide lands in a slide, and lets go when a power takes over.
 out.kicks={count:0,landed:0,crashed:0,held:0,survivedFall:0}
 for(const [x,z] of find(12,even(1.4,2.2))){
 const kick=()=>{setup(x,z,0);for(let i=0;i<20;i++)step(1/120);player.buffer=.15;step(1/120);return !!player.slopeKick}
 if(!kick())continue
 out.kicks.count++
 for(let i=0;i<300&&!player.sliding&&!player.crash&&!player.swimming;i++)step(1/120)
 if(player.crash)out.kicks.crashed++;else out.kicks.landed++
 kick();player.vy=30;powerState.boostJump=true;for(let i=0;i<10;i++)step(1/120)
 if(player.slopeKick)out.kicks.held++
 kick();pos.y+=60;player.apex=pos.y;player.slopeKick.y=pos.y
 for(let i=0;i<500&&!player.crash&&!player.ground&&!player.swimming;i++)step(1/120)
 if(!player.crash&&!player.swimming&&player.ground)out.kicks.survivedFall++
 }
 // The camera stops leaning once another move starts.
 {const [x,z]=find(1,even(1.4,2.2))[0];setup(x,z,0);for(let i=0;i<60;i++)step(1/120);out.lean=[player.slidePose]
 player.ground=null;pos.y+=60;player.apex=pos.y;player.flight='glide';for(let i=0;i<120;i++)step(1/120);out.lean.push(player.slidePose)}

 // Holding jump up a hill earns no Flow and ends the chain so far. Normal jumps
 // straight afterwards start a new one.
 const hop=([x,z],chain=0,air=0)=>{
 const flat=grade(x,z)<.1,[a,b]=flat?[1,0]:uphill(x,z)
 setup(x,z,facing(a,b));player.vx=a*13;player.vz=b*13;player.pace=1;player.contact=.05;player.airTime=air;player.chain=chain;abilities.points=0
 keys.add('KeyW');setTouchSprint(true)
 let jumps=0
 for(let i=0;i<(flat?200:60);i++){player.buffer=.1;step(1/120);if(!player.buffer)jumps++}
 keys.clear();setTouchSprint(false);return {jumps,chain:player.chain,points:abilities.points}
 }
 const hills=find(12,(x,z)=>!wet(x,z)&&[0,3,6,9].every(d=>{const [a,b]=uphill(x,z),g=grade(x+a*d,z+b*d);return g>.5&&g<.95}))
 const flats=find(12,(x,z)=>[-3,0,4,8,12,16,20,24,28].every(d=>!wet(x+d,z)&&clear(x+d,z)&&grade(x+d,z)<.08))
 out.flow={jumps:Math.min(...hills.map(p=>hop(p).jumps)),hills:Math.max(...hills.map(p=>hop(p).points)),grown:Math.max(...hills.map(p=>hop(p).chain)),kept:Math.max(...hills.map(p=>hop(p,5).chain)),flats:Math.min(...flats.map(p=>hop(p,5).chain)),carried:Math.max(...flats.map(p=>hop(p,5).chain)),normal:Math.min(...flats.map(p=>hop(p,5,.4).chain))}

 // Turning it off gives back the old footing.
 slope.slides=false
 out.off=sheer.filter(([x,z])=>{setup(x,z,0);for(let i=0;i<60;i++)step(1/120);return player.sliding||player.slipping}).length
 slope.slides=true
 return out
}
try{
 await page.goto(baseURL)
 const r=await page.evaluate(()=>window.test())
 console.log(JSON.stringify(r))
 const [gentle,hill,steep]=r.speeds
 assert.equal(gentle,0,'gentle ground holds');assert(hill>8&&steep>hill*1.25,'steeper slides are faster')
 assert.equal(r.drops.slipped,24,'sheer faces drop');assert(r.drops.facedAway>=20,'back to the face');assert(r.drops.crashed>0,'long drops crash')
 assert.equal(r.climbs.hits,0,'a climb never ends in a wall hit');assert(r.climbs.falls>0,'a climb ends in a drop')
 assert(r.withoutMemory.hits>0,'the climbs reach rock that is too steep')
 assert.equal(r.steepRespawns,0,'respawns are never steep');assert.equal(r.steepStarts,0,'run starts are never steep')
 assert(r.water.flicker<=2,'no flicker at a bank');assert(r.water.glide>5,'glides along a bank');assert(r.water.jumps>r.water.banks*.8,'jumps slide off a bank')
 assert(r.decks.count>0);assert.equal(r.decks.stuck,0,'bridges over banks are clear')
 assert(r.kicks.count>=8,'kicks');assert.equal(r.kicks.crashed,0,'kicks land in a slide');assert.equal(r.kicks.held,0,'a power ends the kick');assert.equal(r.kicks.survivedFall,0,'a kick is no parachute')
 assert(r.lean[0]>.9&&r.lean[1]<.05,'camera lean ends')
 assert(r.flow.jumps>2,'hops uphill');assert.equal(r.flow.hills,0,'no Flow from hopping uphill');assert.equal(r.flow.grown,0,'no chain from hopping uphill')
 assert.equal(r.flow.kept,0,'hopping uphill ends the chain');assert(r.flow.flats>=2&&r.flow.carried<5,'normal jumps then start a new chain');assert(r.flow.normal>=7,'normal jumps carry a chain on')
 assert.equal(r.off,0,'off');assert.deepEqual(errors,[])
}finally{await browser.close()}
