// Flies the wingsuit into walls and hillsides in every world. A crash may slide a long way downhill,
// but it can't throw the player, and neither they nor the camera may end up under the ground.
// Then drops them from a height and checks they stand on flat feet again after respawning.
import assert from 'node:assert/strict'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'

const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:480,height:300}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(existingPlayer,{gear:true})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.crashes=('+harness.toString()+')();window.standing='+standing.toString())
 await page.goto(baseURL)
 for(const world of [0,1,2]){
 const runs=await page.evaluate(world=>window.crashes(world,120),world)
 const crashed=runs.filter(r=>r.crashed)
 assert(crashed.length>40,'enough crashes in world '+world+': '+crashed.length)
 assert.deepEqual(runs.filter(r=>r.thrown>60),[],'thrown in world '+world)
 // On a cliff face the hips can dip in for a moment, by less than a body's width.
 assert.deepEqual(runs.filter(r=>r.follow<-1),[],'player under the ground in world '+world)
 assert.deepEqual(runs.filter(r=>r.camera<0),[],'camera under the ground in world '+world)
 console.log('world',world,crashed.length,'crashes, furthest',Math.max(...runs.map(r=>r.thrown)).toFixed(1)+' m')
 }
 const feet=await page.evaluate(()=>window.standing(60))
 assert.deepEqual(feet.filter(f=>Math.abs(f.pitch)>5),[],'feet left bent after a crash')
 console.log(feet.length/2,'respawns standing on flat feet')
 assert.deepEqual(errors,[])
}finally{await browser.close()}

function harness(){
 let seed
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const spread=n=>(random()-.5)*2*n
 // Half start over open ground, half pointed at a wall from a few metres out.
 const launch=(i,walls)=>{
 const yaw=random()*Math.PI*2
 let x=spread(region.limit*.8),z=spread(region.limit*.8),y=height(x,z)+3+random()*22
 if(i%2){
 const wall=walls[Math.floor(random()*walls.length)],away=Math.max(wall.w,wall.d)/2+3+random()*5
 x=wall.x+Math.sin(yaw)*away+spread(1);z=wall.z+Math.cos(yaw)*away+spread(1)
 y=Math.max(wall.y+1.5-random()*4,height(x,z)+1.5)
 }
 spawn();clearFlight()
 pos.set(x,y,z)
 Object.assign(player,{ground:null,crash:null,yaw,pitch:.225,camY:y,apex:y,flight:'glide',deploy:3,prepared:true,vx:-Math.sin(yaw)*25,vz:-Math.cos(yaw)*25,vy:-7})
 suit.visible=true;canopy.visible=false
 }
 return (world,count)=>{
 region.selectedWorld=world;build(0);seed=7+world
 const walls=platforms.filter(p=>p.kind!=='tree'&&p.w>1.5&&p.d>1.5)
 return Array.from({length:count},(_,i)=>{
 launch(i,walls)
 const run={i,crashed:false,thrown:0,follow:9,camera:9}
 let landed,since=0
 for(let t=0;t<900&&since<300;t++){
 step(1/120)
 if(transition.wipe||player.swimming)break
 if(!player.flight)landed??=pos.clone()
 if(t%2===0)chase.follow(1/60,{pos,camY:player.camY,yaw:player.yaw,pitch:player.pitch,impact:player.impact,flight:player.flight,pull:0,incline:0})
 if(!landed)continue
 since++
 run.crashed||=!!player.crash
 run.thrown=Math.max(run.thrown,Math.hypot(pos.x-landed.x,pos.z-landed.z))
 run.follow=Math.min(run.follow,chase.aim.y-height(pos.x,pos.z))
 run.camera=Math.min(run.camera,camera.position.y-height(camera.position.x,camera.position.z))
 }
 return run
 })
 }
}

// How far each sole is tipped, in degrees, once they've stood still for a second after a crash.
function standing(count){
 let seed=7
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const run=frames=>{for(let t=0;t<frames;t++){step(1/120);step(1/120);view.followPlayer(1/60)}}
 region.selectedWorld=0;build(0)
 return Array.from({length:count},(_,i)=>{
 spawn();run(10)
 const yaw=random()*Math.PI*2,speed=random()*25
 pos.y+=1+random()*3
 Object.assign(player,{ground:null,yaw,vx:-Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,vy:-10-random()*20})
 recovery.wreck();run(90)
 spawn(true);run(60)
 runner.updateWorldMatrix(true,true)
 return avatar.limbs.map(({foot,k})=>{
 const toe=new T.Vector3(0,0,-1).transformDirection(foot.matrixWorld)
 return {i,k,pitch:Math.round(T.MathUtils.radToDeg(Math.asin(toe.y)))}
 })
 }).flat()
}
