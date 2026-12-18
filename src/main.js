import {celebrate,drawCelebration,victorySeconds} from './effects/finish.js'
import {waterSpray} from './effects/spray.js'
import {worldTour} from './worlds/shared/tour.js'
import {introduction,hasLesson,newLesson,clearLessons,teach} from './levels/lessons.js'
import {curves,inCurve,contactCurve,slideCurve} from './core/curves.js'
import {waterPark,hasLagoon,lakeLevel} from './worlds/solara-isles/wave-park.js'
import {onboarding,names,levelKey,canEnter,openedTrial,finish,best,clearTimes,nextLevel,courseInfo,levelList,progress,completed} from './levels/campaign.js'
import '../styles/progression.css'
import {createTide} from './progression/tide.js'
import {isleSites,islandEffects,islandFlights,atLava,lavaY} from './worlds/solara-isles/isles.js'
import {makePortal,threshold,worlds} from './worlds/shared/portal.js'
import {riftFlights} from './worlds/saffron-rift/rift.js'
import {flightGear} from './cosmetics/flight-gear.js'
import {showDesign} from './cosmetics/outfits.js'
import {wardrobe} from './ui/wardrobe.js'
import {chargeEffect} from './effects/charge.js'
import {HARD_FALL,MIN_FLIGHT,OPEN_SUIT,OPEN_CHUTE} from './player/flight-limits.js'
import {toast,formatTime,drawProgress,showFlow,hideFlow,drawPowerButton,drawPractice,drawTarget,drawFlight,drawFeedback} from './ui/hud.js'
import {drawMap} from './ui/map.js'
import {Abilities,types} from './player/abilities.js'
import {courses} from './worlds/highland-park/speedways.js'
import {FollowCamera,baseFov} from './core/camera.js'
import {outside,drawWipe} from './core/boundaries.js'
import {roads as routes,nearRoad,riverX,waterline,bankDistance,lakeRadius} from './worlds/highland-park/valley.js'
import * as T from 'three'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/style.css'
import '../styles/tide.css'
import {createRenderer} from './core/renderer.js'
import {createLighting} from './core/lighting.js'
import {createGeometry} from './core/geometry.js'
import {createSky} from './worlds/shared/sky.js'
import {createAvatar} from './cosmetics/avatar.js'
import {createCollections} from './worlds/shared/collections.js'
import {createHighlandTerrain} from './worlds/highland-park/terrain.js'
import {createGrid} from './worlds/shared/grid.js'
import {createWater} from './worlds/shared/water.js'
import {createPaving} from './worlds/shared/paving.js'
import {createVegetation} from './worlds/shared/vegetation.js'
import {createPlatforms} from './worlds/shared/platforms.js'
import {createRoads} from './worlds/highland-park/roads.js'
import {createSettlements} from './worlds/highland-park/settlements.js'
import {createMountain} from './worlds/highland-park/mountain.js'
import {createLandmarks} from './worlds/highland-park/landmarks.js'
import {createMarkers} from './levels/markers.js'
import {createSkyRaces} from './levels/sky-races.js'
import {createRelays} from './levels/relays.js'
import {createFlightSchool} from './levels/flight-school.js'
import {createCourses} from './levels/layout.js'
import {createLandscape} from './worlds/shared/landscape.js'
import {createWorldBuilder} from './worlds/shared/build.js'

const session={mode:0,paused:false}
const airSchool=()=>session.mode===11||session.mode===27||session.mode===28
const $=id=>document.getElementById(id)
const {scene,camera,renderer}=createRenderer()

function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=baseFov(camera.aspect)
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 renderer.setSize(innerWidth,innerHeight)
}
window.onresize=resize;resize()
const {sky,sun}=createLighting({scene,renderer})

const random={seed:11}

const {rand,orange,navy,white,mint,mesh,group,box,rock,batch}=createGeometry({random})

const {scenery,clouds,cloudBatch,tradeClouds}=createSky({group,scene,rand,mesh,white,rock,box,navy,orange,batch,getFocus:()=>runner.position})

const {runner,body,limbs,wear,paint,guide,motionTrail,shadow,shadowCenter}=createAvatar({group,scene})

const world=group(scene),blocks=group(world),rings=[],platforms=[]
const {ringGeometry,gold,regions,areas,trails,coinGeometry,coinAreas,sliceAreas}=createCollections()

const grass=0x91c650,wood=0x99542c,plank=0xd58944,stone=0x9c9991,cream=0xffedca

const region={area:trails,rift:false,isles:false,selectedWorld:0,worldIndex:0,limit:320,islandRoutes:[]}

const drawEruption=islandEffects(scene)
function nearSummit(x,z){return region.isles?Math.hypot(x+276,z+278)<136:region.rift?Math.hypot(x,z)<116:Math.hypot(x-peakX,z-peakZ)<144}

function localArea(){
 if(region.isles){
 for(const r of rings)if(r.position.distanceToSquared(pos)<34)return r.area
 if(atLava(pos.x,pos.z))return sliceAreas[4]
 if(pos.z>430&&pos.x<340&&pos.x>-114)return sliceAreas[22]
 return sliceAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||sliceAreas[21]
 }
 if(region.rift){
 for(const r of rings)if(Math.hypot(pos.x-r.position.x,pos.z-r.position.z)<4)return r.area
 return coinAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||coinAreas.at(-1)
 }
 if(lakeRadius(pos.x,pos.z)<1.12)return areas[13]
 for(const r of rings)if(Math.abs(r.position.x-pos.x)<2&&Math.abs(r.position.z-pos.z)<2)return r.area
 if(pos.z<-99&&highlandDetail(pos.x,pos.z).distance<6)return areas[3]
 if(Math.abs(pos.z-120)<14&&pos.x>=4&&pos.x<=117)return areas[10]
 if(Math.abs(pos.z-135)<65&&Math.abs(pos.x-riverX(pos.z))<25)return areas[5]
 if(Math.hypot(pos.x-66,pos.z-181)<25)return areas[12]
 return areas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||trails
}
const {
 peakX,peakZ,highland,pathLength,traverse,stationDistances,stations,breaks,mountainPath,
 highlandDetail,alpineHeight
}=createHighlandTerrain()

const {wideGrid,localX,localZ,grid,heights,flooded,axisIndex,height}=createGrid({region})

const park=waterPark()
const fieldFloor={kind:'field',y:0}
const route=[]

const {waterMaterial,waterMesh,waterAt,fillWater,wet,deepWater}=createWater({scene,session,region,flooded,grid,heights,axisIndex,wideGrid,height})

const spray=waterSpray(scene)
let swimming=false,cutAway=false,victoryLeft=0

function splash(drop){
 spray.impact(pos,waterAt(pos.x,pos.z),drop)
 hover=powerHold=null;dash=null;boostJump=autoChute=false;abilities.charge=null;abilities.auto=null
 clearFlight();swimming=true;cutAway=false;ground=climb=pivot=null
 buffer=grace=edgeTime=wallTime=runTime=0
 pace=chain=0;hideFlow();vy=-Math.min(17,Math.sqrt(Math.max(0,drop))*1.9)
 pos.y=apex=waterAt(pos.x,pos.z)
 actionTime=0
}
function swim(dt,dx,dz){
 if(buffer>0&&pos.y>=waterline-1){
 swimming=false;buffer=0;vy=8;apex=pos.y;body.position.y=body.rotation.x=0;return
 }
 buffer=0
 vx=dx*WALK;vz=dz*WALK
 move('x',vx*dt);move('z',vz*dt)
 const bed=height(pos.x,pos.z)
 if(!deepWater(pos.x,pos.z)){
 swimming=false;fieldFloor.y=bed;finishLanding(fieldFloor);apex=bed
 body.rotation.x=body.position.y=0
 return
 }
 const surface=waterline-.92
 vy=Math.min(3.8,vy+dt*22)
 pos.y=Math.max(bed,pos.y+vy*dt)
 if(pos.y<=bed)vy=Math.max(0,vy)
 if(vy>=0&&pos.y>=surface){pos.y=Math.max(surface,bed);vy=0}
 camY=T.MathUtils.damp(camY,Math.max(pos.y,waterline-1.6),7,dt)
 if(dx||dz)runner.rotation.y=Math.atan2(-dx,-dz)
 phase+=dt*5
 body.rotation.x=-.58;body.position.y=.17+.07*Math.sin(phase)
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=k*.38*Math.sin(phase)
 arm.rotation.z=k*(.98+.42*Math.sin(phase));arm.rotation.x=.9*Math.cos(phase)
 }
}

const {paving,roads}=createPaving({region,session,traverse,breaks,pathLength,regions})

const {vegetation}=createVegetation({
 group,box,rand,mesh,rock,scene,platforms,session,route,height,wet,region,highlandDetail,
 airSchool,batch,runner
})

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
const trials={descent:riftAir,attempt:null,practiceGate:null}

const runs=[]
// Keep the exact record keys even when a level unloads the playground.
const practiceRecords=new Set()
const practiceKey=(name,dir)=>(region.isles?'skybound-isles-run-':region.rift?'skybound-rift-run-':'valley-')+name+(dir<0?'-reverse':'')

const gateCount=()=>session.mode?(route.at(-1)?.order||0)/4:0
const checkpoints=()=>gateCount()/2-1

function practice(name,skill,points){
 for(const dir of [1,-1])practiceRecords.add(practiceKey(name,dir))
 const run={name,skill,points}
 runs.push(run)
 for(let i=0;i<points.length;i++){
 const p=points[i],end=i===points.length-1
 p.practice=runs.length;p.stage=i
 if(!i||end){
 const neighbor=points[end?i-1:1]
 gate(p,mint,Math.abs(neighbor.x-p.x)>Math.abs(neighbor.z-p.z))
 }
 for(const dir of [1,-1]){
 const q=points[i+dir]
 if(!q)continue
 const g=group(blocks,p.x,p.y+.065,p.z)
 g.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
 for(const k of [-1,1])box(g,mint,k*.3,0,-.52,.78,.05,.21).rotation.y=-k*.54
 }
 }
}
// Trigger both ends on entry, without restarting the timer every tick.
function checkPracticeGates(){
 if(region.isles&&surfTime>0){
 const point=trials.attempt?.run.points[trials.attempt.next]
 if(point?.wave&&nearDeck(point)){practiceLanding(point);return}
 }

 if(trials.practiceGate&&withinDeck(trials.practiceGate))return
 trials.practiceGate=null
 for(const run of runs){
 for(const p of [run.points[0],run.points.at(-1)]){
 if((!p.wave||surfTime>0)&&nearDeck(p)){practiceLanding(p);return}
 }
 }
}
function practiceLanding(p){
 const run=runs[p.practice-1]
 if(!run)return
 const last=run.points.length-1
 if(p.stage===0||p.stage===last){
 if(p===trials.practiceGate)return
 trials.practiceGate=p
 }
 if(trials.attempt?.run===run&&trials.attempt.next===p.stage){
 const {dir,time}=trials.attempt
 trials.attempt.next+=dir
 if(trials.attempt.next<0||trials.attempt.next>last){
 const key=practiceKey(run.name,dir)
 let best=time
 try{best=Math.min(Number(localStorage.getItem(key))||Infinity,best);localStorage.setItem(key,best)}catch{}
 toast(run.name+(dir<0?' ←':' →')+' · '+time.toFixed(2)+'s · Best '+best.toFixed(2)+'s')
 trials.attempt=null
 }
 return
 }
 if(p.stage===0||p.stage===last){
 const dir=p.stage===0?1:-1
 trials.attempt={run,dir,next:p.stage+dir,time:0}
 toast(run.skill)
 }
}

const lowClouds=group(scene)

// Route order determines which gate is active. Only geometry determines
// whether the player is in it, even during a dash, vault or flight.
function gateAt(order=race.nextGate){
 return route.find(p=>p.order===order)
}
function withinDeck(p){
 const dx=Math.max(0,Math.abs(pos.x-p.x)-p.w/2)
 const dz=Math.max(0,Math.abs(pos.z-p.z)-p.d/2)
 return Math.hypot(dx,dz)<=(p.aerial?4:p.kind==='check'||p.kind==='finish'?2.4:1.75)
}
function nearDeck(p){
 // Allow a sprint jump to clear the lintel. Never pick up a gate from below.
 return pos.y>=p.y-1.25&&pos.y<=p.y+4.75&&withinDeck(p)
}
function gateLanding(from){
 if(!session.mode||vy>0)return null
 // The proximity trigger may have already fired just above this deck.
 for(const order of [race.nextGate,race.nextGate-4]){
 const p=gateAt(order)
 // A gate below a departing wingsuit is no longer a landing candidate.
 if(order<race.nextGate&&p?.takeoff&&flight)continue
 if(!p||p.kind==='finish'||p.pool||p.wave||p.hoop||from<p.y||pos.y>p.y||inside(p)||!withinDeck(p))continue
 pos.x=T.MathUtils.clamp(pos.x,p.x-p.w/2+.38,p.x+p.w/2-.38)
 pos.z=T.MathUtils.clamp(pos.z,p.z-p.d/2+.38,p.z+p.d/2-.38)
 return p
 }
 return null
}
function reachGate(p){
 if(!p||p!==gateAt()||race.won)return
 if(p.kind==='finish'){
 // Foot contact, not the expanded gate box or a flight over the deck.
 if(p.pool){
 if(!swimming||Math.hypot(pos.x-p.x,pos.z-p.z)>p.poolRadius)return
 }else if(ground!==p||climb||hover||dash||flight||Math.abs(pos.y-p.y)>.05||
 Math.abs(pos.x-p.x)>p.w/2||Math.abs(pos.z-p.z)>p.d/2)return
 }
 race.nextGate+=4
 if(p.kind==='check'){
 race.checkpoint=p;race.passed++;update()
 toast((p.hoop?'Air checkpoint ':'Checkpoint ')+race.passed+' / '+checkpoints())
 }else if(p.kind==='finish'){
 collectRings()
 race.won=true;victoryLeft=victorySeconds
 hideFlow();toast('')
 $('status').textContent='Finished'
 celebrate()
 const firstClear=!best(session.mode)
 finish(session.mode,race.elapsed)
 if(!journey.ready&&session.mode===journey.last)journey.record(race.score)
 closet.levelReward(courseInfo(session.mode),firstClear)
 }else toast('Gate '+p.order/4+' / '+gateCount())
}
function checkProgress(){
 const p=gateAt()
 if(!p||race.won)return
 const turn=p.airLine?.[p.airIndex]
 if(turn&&flight){
 if(nearHoop(turn))p.airIndex++
 else if((pos.x-turn.x)*turn.nx+(pos.z-turn.z)*turn.nz>3){
 requestRespawn()
 }
 return
 }
 if(p.kind==='finish'){reachGate(p);return}
 if(p.hoop){
 if(nearHoop(p))reachGate(p)
 return
 }
 if((!p.wave||surfTime>0)&&(ground===p||nearDeck(p)))reachGate(p)
}

function nearHoop(p){
 // The wingsuit remains deployed while the parachute opens.
 if(flight!=='glide'&&!(flight==='chute'&&suit.visible)&&flight!=='land')return false
 const dx=pos.x-p.x,dz=pos.z-p.z
 if(Math.abs(dx*p.nx+dz*p.nz)>1.5)return false
 const side=dx*p.nz-dz*p.nx,vertical=pos.y+1-p.y
 if(Math.hypot(side,vertical>0?Math.max(0,vertical-2.75):vertical)>p.radius+(session.mode===27||session.mode===28?2:1))return false
 if(p.bonus)takeRing(p.bonus)
 return true
}

const race={nextGate:4,summitStage:0,summitSave:null,start:undefined,checkpoint:undefined,passed:0,score:0,elapsed:0,started:false,won:false}

const transition={wipe:0,returning:false,pendingLevel:null,pendingGuide:false}
const navigation={portalPad:undefined,atlas:undefined}

function changeMode(level){
 if(tour.active||!journey.ready&&level!==(journey.phase==='tour'?0:journey.next)&&level!==session.mode)return
 if(transition.wipe||level&&level!==session.mode&&!canEnter(level))return
 resume()
 hideFlow()
 transition.pendingLevel=level
 transition.wipe=1/120
}

const pos=runner.position,keys=new Set()
let wallTime=0,kicked=false
let chain=0,impact=0,contact=1
let vx,vz,vy,yaw,pitch,ground,grace,buffer,phase=0,camY,stickX=0,stickZ=0,drag,stickId
function update(){drawProgress(race.score,race.elapsed,race.passed,checkpoints())}

let flight='',deploy=0,apex=0,safe=null,crash=null,flowFlash=0,approach=0
const gear=flightGear(body,runner,paint)
const {suit,canopy}=gear,bolts=[]
function clearFlight(){
 flight='';deploy=0;suit.visible=canopy.visible=false
 body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.setScalar(1)
 for(const {leg,arm} of limbs){leg.rotation.set(0,0,0);arm.rotation.set(0,0,0)}
}
// Static island colliders are shared by the runner, camera and dash preview.
// Preserve insertion order when several decks overlap the same cell.
const cells=new Map(),emptyCell=[]
const cellIndex=(x,z)=>Math.floor(x/16)+128*Math.floor(z/16)
function indexIsles(){
 cells.clear()
 if(!region.isles)return
 for(const p of platforms){
 const w=p.w*.5+1,d=p.d*.5+1
 for(let x=Math.floor((p.x-w)/16);x<=Math.floor((p.x+w)/16);x++){
 for(let z=Math.floor((p.z-d)/16);z<=Math.floor((p.z+d)/16);z++){
 const key=x+128*z
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(p)
 }
 }
 }
}
function localPlatforms(point=pos){
 return region.isles?cells.get(cellIndex(point.x,point.z))||emptyCell:platforms
}
function below(){
 let top=region.isles&&atLava(pos.x,pos.z)?lavaY:wet(pos.x,pos.z)?waterAt(pos.x,pos.z):height(pos.x,pos.z)
 for(const p of localPlatforms())if(p.y<=pos.y&&p.y>top&&inside(p))top=p.y
 return top
}
// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{session.paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}
let surfTime=0,surfYaw=0,surfSpan=20,grade=0
let superKicked=false
abilities.has=kind=>tide.has(kind)
abilities.sliceCount=()=>closet.slices
// Trial pads loan the required move in levels. World pads instead demonstrate
// a locked power without changing the player's inventory.
abilities.trial=item=>{
 // Only the marked fuel gates on Tidal Lift refill a run in progress.
 if(item.refill&&surfTime>0){
 surfTime=Math.min(surfSpan,surfTime+7)
 chargeFX.fire('surf',.6)
 feedback('Run refilled',.55,true)
 return true
 }
 if(session.mode||tide.has(item.kind))return false
 if(item.kind==='jump'){
 ground=null;grace=wallTime=buffer=0;apex=pos.y;boostJump=true
 vy=Math.sqrt(48*(item.pad?35:13))
 abilities.burst('jump');chargeFX.fire('jump',.51)
 return true
 }
 const target=item.pad?.dashTo
 const angle=target?Math.atan2(pos.x-target.x,pos.z-target.z):yaw
 const amount=target?Math.min(30,Math.hypot(target.x-pos.x,target.z-pos.z)):17
 abilities.auto={kind:'dash',amount,angle,target}
 powerHold='auto';abilities.charge=0
 holdPower();hoverStep(0)
 return true
}
function startSurf(seconds){
 surfTime=surfSpan=Math.max(surfTime,seconds)
 surfYaw=Math.hypot(vx,vz)>2?Math.atan2(-vx,-vz):yaw
 if(swimming){
 swimming=false;body.rotation.x=body.position.y=0
 pos.y=apex=seaFloor.y=waterAt(pos.x,pos.z);vy=0;ground=seaFloor
 }
 chargeFX.fire('surf',.75)
}
function collectRun(seconds){
 if(!tide.unlocked){startSurf(seconds);return}
 abilities.store('surf')
 feedback('Super Run stored',.65,true)
}
function endSurf(){
 surfTime=grade=0;park.reset()
 if(ground===seaFloor)ground=null
 const slow=Math.min(1,RUN/Math.max(.001,Math.hypot(vx,vz)))
 vx*=slow;vz*=slow
}

const chargeFX=chargeEffect(runner)
let touchSprint=false,sprintKey='',lastForward=null
let hover=null,dash=null,powerHold=null,boostJump=false,autoChute=false
const JUMP_HEIGHT=2.1675
// Starting a charge arrests a fall. Upward velocity finishes its arc.
function holdPower(){
 park.reset()
 hover={x:pos.x,z:pos.z,base:pos.y,rise:Math.max(0,vy),vx,vz,from:ground}
 ground=null
 vx=vy=vz=wallTime=grace=buffer=edgeTime=kickLock=0
 pivot=null
 autoChute=boostJump=false
 body.rotation.x=body.rotation.z=0
}
function hoverStep(dt){
 const h=hover
 h.rise=Math.max(0,h.rise-24*dt)
 h.base+=h.rise*dt
 const lift=abilities.armed==='dash'?(h.from?.85:0)+(h.from?3.35:JUMP_HEIGHT)*T.MathUtils.smoothstep(abilities.charge,0,abilities.duration):0
 let nextY=h.base+lift
 // A charged rise must respect the same overhead arches as a normal jump.
 for(const p of localPlatforms()){
 if(p.bottom===undefined||!inside(p)||pos.y+HEAD_HEIGHT>p.bottom+.001)continue
 if(nextY+HEAD_HEIGHT>=p.bottom){
 nextY=p.bottom-HEAD_HEIGHT
 h.rise=0
 }
 }
 pos.set(h.x,nextY,h.z)
 apex=Math.max(apex,pos.y)
 runner.rotation.y=yaw
 camY=T.MathUtils.damp(camY,pos.y,9,dt)
 for(const {arm,leg,k} of limbs){
 arm.rotation.set(-.25,0,k*(.68+.38*abilities.fraction))
 leg.rotation.x=k*.26
 }
 collectRings()
}
function choose(kind){
 if(!tide.has(kind))return
 if(!session.paused&&!transition.wipe&&!crash&&!portal.busy&&!powerHold)abilities.choose(kind)
}
function pressJump(){
 if(hover&&!abilities.auto&&!session.paused&&!transition.wipe&&!portal.busy){
 cancelHold();feedback('Cancelled',.42);return
 }
 if(!session.paused&&!transition.wipe&&!crash&&!flight&&!hover&&!portal.busy&&!dash)buffer=.19
}
function pressPower(source='keyboard'){
 if(park.riding||!abilities.armed||session.paused||transition.wipe||crash||climb||flight||dash||hover||portal.busy)return
 if(abilities.armed==='surf'){
 const capacity=session.mode===16?10.5:20
 if(surfTime>=capacity)return
 abilities.stack.pop();race.started=true
 startSurf(capacity)
 return
 }
 if(swimming)return
 powerHold=source
 abilities.charge=0
 holdPower()
 hoverStep(0)
}
function releasePower(source=powerHold){
 if(!hover||source!==powerHold||abilities.charge===null)return
 if(portal.cinematic){deferredRelease=true;return}
 if(session.paused||transition.wipe)return
 powerHold=null
 const kind=abilities.armed,amount=abilities.distance,fraction=abilities.fraction
 const h=hover
 hover=null
 abilities.charge=null
 chargeFX.fire(kind,fraction);abilities.burst(kind)
 const assisted=abilities.auto
 if(session.mode===13&&surfTime)endSurf()
 if(!assisted)abilities.stack.pop()
 else{
 yaw=assisted.angle
 for(const other of abilities.items)if(other.pad&&other.pad===assisted.target)other.receive=true
 abilities.auto=null
 }
 buffer=grace=edgeTime=wallTime=0
 // Each fired move owns a new fall, even during a long drop.
 apex=pos.y
 if(kind==='jump'){
 // Quick releases carry approach momentum. After a long hover take a fresh line.
 const carry=1-T.MathUtils.smoothstep(fraction,0,.65)
 vx=h.vx*carry;vz=h.vz*carry
 vy=Math.sqrt(48*amount)+.1
 boostJump=true
 }else{
 dash=plotDash(amount,yaw)
 runner.rotation.y=yaw
 vy=0
 }
 collectRings()
}
// Static terrain and platforms let us replay the exact path shown on release.
// Reuse the samples while aiming, then leave them untouched until arrival.
const dashPath=[new T.Vector3()]
function plotDash(amount,heading){
 const ticks=Math.ceil(amount*120/43)
 const dx=-Math.sin(heading)*amount/ticks,dz=-Math.cos(heading)*amount/ticks
 dashPath[0].copy(pos)
 let count=0
 while(count<ticks){
 const from=dashPath[count]
 const point=dashPath[count+1]??=new T.Vector3()
 point.copy(from)
 shiftAxis(point,'x',dx,false)
 shiftAxis(point,'z',dz,false)
 const bed=height(point.x,point.z)
 if(bed>point.y+.5)break
 point.y=Math.max(point.y,bed)
 count++
 if(Math.hypot(point.x-from.x,point.z-from.z)<.01)break
 }
 return {heading,count,index:0}
}
function dashStep(){
 if(dash.index<dash.count)pos.copy(dashPath[++dash.index])
 body.rotation.x=-.65
 for(const {arm,k} of limbs){arm.rotation.z=k*.45;arm.rotation.x=-1}
 collectRings()
 if(dash.index===dash.count){
 dash=null
 }
}
function enoughHeight(){
 if(pos.y-below()>MIN_FLIGHT)return true
 feedback('Need over 10 m')
 return false
}
function openQuickChute(){
 autoChute=false
 if(!enoughHeight())return
 if(surfTime)endSurf()
 boostJump=autoChute=false
 flight='land';deploy=OPEN_CHUTE;vy=-3
 canopy.visible=true;suit.visible=false;canopy.scale.setScalar(1)
}
$('jumpChoice').onclick=()=>choose('jump')
$('dashChoice').onclick=()=>choose('dash')
$('surfChoice').onclick=()=>choose('surf')

function canFly(){
 return !ground&&!swimming&&!climb&&!hover&&!dash&&!crash&&!session.paused&&!portal.busy&&!transition.wipe
}
function releaseGear(){
 // Only a fully opened glider brakes a lethal fall.
 if(flight==='land')apex=pos.y
 clearFlight();cutAway=true;grace=wallTime=buffer=0
}
function toggleSuit(){
 if(session.mode===27)return
 if(!canFly())return
 if(flight==='glide'||flight==='opening'){
 releaseGear();feedback('Suit closed');return
 }
 if(!enoughHeight())return
 if(flight)releaseGear()
 if(surfTime)endSurf()
 boostJump=autoChute=cutAway=false
 flight='opening';deploy=0;suit.visible=true
 canopy.visible=false
 if(Math.hypot(vx,vz)>2)yaw=Math.atan2(-vx,-vz)
}
function toggleGlider(){
 if(session.mode===28)return
 if(!canFly())return
 if(flight==='land'||flight==='chute'){
 releaseGear();feedback('Glider closed');return
 }
 if(boostJump&&vy>0){
 if(autoChute){autoChute=false;return}
 // A queued glider still checks the actual surface at the apex.
 if(pos.y-below()+vy*vy/48>MIN_FLIGHT)autoChute=true
 else feedback('Need over 10 m')
 return
 }
 if(!enoughHeight())return
 if(boostJump){openQuickChute();return}
 if(surfTime)endSurf()
 // Q can open the canopy from free fall as well as from the suit.
 cutAway=false;flight='chute';deploy=0;canopy.scale.setScalar(.01);canopy.visible=true
}
$('fly').onpointerdown=toggleSuit
$('glider').onpointerdown=toggleGlider
function fly(dt,x,z){
 deploy+=dt
 if(flight==='opening'&&deploy>=OPEN_SUIT-1e-8)flight='glide'
 if(flight==='chute'&&deploy>=OPEN_CHUTE-1e-8){flight='land';suit.visible=false}
 const open=flight==='opening'?deploy/OPEN_SUIT:1
 const brake=flight==='land'?1:0
 const falling=flight==='chute'&&!suit.visible
 const roll=T.MathUtils.clamp(x,-1,1)
 yaw-=roll*dt*(1.65-brake*.45)
 const fromSuit=suit.visible
 const speed=fromSuit?(25-5*z)*(1-brake)+(7-5*z)*brake:7-5*z
 if(!falling){
 vx=T.MathUtils.damp(vx,-Math.sin(yaw)*speed,5,dt)
 vz=T.MathUtils.damp(vz,-Math.cos(yaw)*speed,5,dt)
 }
 // Reduce sink on low approaches so a late opening or a wide turn
 // doesn't compound into a missed final landing. Never gain altitude.
 let sink=(-7+2*z)*(1-brake)-3*brake

 const airTarget=session.mode&&gateAt()
 if(airTarget&&(airSchool()||airTarget.dive)&&flight!=='opening'){
 const distance=Math.hypot(airTarget.x-pos.x,airTarget.z-pos.z)
 const deficit=airTarget.y+distance*.29-pos.y
 const relief=T.MathUtils.smoothstep(deficit,2,13)
 sink*=1-.5*relief
 }
 vy=falling?vy-24*dt:flight==='opening'?vy-22*dt:T.MathUtils.damp(vy,sink,5,dt)
 const from=pos.y
 move('x',vx*dt);move('z',vz*dt);pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 let surface=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&from>=p.y&&p.y>surface.y)surface=p
 runner.rotation.y=yaw;body.rotation.x=fromSuit?-1.33*open*(1-brake):0
 body.position.y=fromSuit?1.05*open*(1-brake):0;body.rotation.z=-roll*.35
 for(const {leg,arm,k} of limbs){arm.rotation.set(0,0,k*(1.62+brake*.92));leg.rotation.set(.2,0,k*.18)}
 suit.scale.setScalar(Math.max(.001,open*(1-brake)))
 // The gathered canopy stays visibly narrow until the landing check switches.
 if(flight==='land')canopy.scale.setScalar(1)
 else if(flight==='chute'){
 const t=deploy/OPEN_CHUTE,spread=.07+.52*t*t
 canopy.scale.set(spread,.34+.63*Math.sqrt(t),spread)
 }
 camY=T.MathUtils.damp(camY,pos.y,12,dt)
 if(surface.y<pos.y)surface=gateLanding(from)||surface
 const level=waterAt(pos.x,pos.z)
 if(pos.y<=level&&surface.y<level&&deepWater(pos.x,pos.z)){
 splash(Math.max(apex-level,vy*vy/48));return
 }
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(pos.y<=surface.y){
 pos.y=surface.y
 if(flight!=='land'){wreck();return}
 clearFlight();apex=pos.y;finishLanding(surface)
 }
}
// Verlet particles for pelvis, head, hands and feet, constrained to the torso.
function wreck(burning=false){
 if(race.won)return
 chain=0;hover=powerHold=null
 dash=null;boostJump=autoChute=false
 hideFlow()
 const speed=Math.hypot(vx,vz)
 clearFlight();resetInput();ground=null
 const nodes=[[0,.7,0],[0,1.75,0],[-.65,1,0],[.65,1,0],[-.23,.12,0],[.23,.12,0]].map(([x,y,z],i)=>{
 const p=new T.Vector3(x,y,z)
 const v=new T.Vector3((i%2?1:-1)*1.5,1.5+i*.3,-(speed*.14+y*2))
 return {p,old:p.clone().addScaledVector(v,-1/120)}
 })
 crash={nodes,time:0,burning};vx=vy=vz=0;flowFlash=surfTime=0
 feedback(burning?'Lava':'Hard landing',1.45)
}
function tumble(dt){
 const {nodes}=crash
 for(const {p,old} of nodes){
 const delta=p.clone().sub(old).multiplyScalar(.99);old.copy(p)
 p.add(delta);p.y-=24*dt*dt
 }
 for(let i=0;i<6;i++){
 for(const [a,b,length] of [[0,1,1.05],[1,2,.94],[1,3,.94],[0,2,.84],[0,3,.84],[0,4,.68],[0,5,.68],[4,5,.52],[2,3,1.28]]){
 const u=nodes[a].p,v=nodes[b].p,d=v.clone().sub(u)
 d.multiplyScalar(.5*(1-length/Math.max(.001,d.length())))
 u.add(d);v.sub(d)
 }
 nodes.forEach(({p,old},j)=>{
 const min=j<2?.32:.12
 if(p.y<min){p.y=min;old.x+=(p.x-old.x)*.18;old.z+=(p.z-old.z)*.18}
 })
 }
 const up=nodes[1].p.clone().sub(nodes[0].p).normalize()
 body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up)
 body.position.copy(nodes[0].p).addScaledVector(up,-.7)
 const inv=body.quaternion.clone().invert()
 limbs.forEach(({arm,leg},i)=>{
 for(const [joint,end] of [[arm,i+2],[leg,i+4]]){
 const dir=nodes[end].p.clone().sub(body.position).applyQuaternion(inv).sub(joint.position).normalize()
 joint.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir)
 }
 })
 camY=T.MathUtils.damp(camY,pos.y,10,dt)
 crash.time+=dt
 if(crash.burning)body.position.y-=1.58*T.MathUtils.smoothstep(crash.time,.12,1.91)
 if(crash.time>(crash.burning?2.02:.95))transition.wipe=dt
}
const boltShape=new T.Shape()
boltShape.moveTo(.3,.87);for(const [x,y] of [[-.52,-.06],[-.08,-.06],[-.3,-.87],[.54,.15],[.12,.15]])boltShape.lineTo(x,y)
boltShape.closePath()
const boltGeo=new T.ExtrudeGeometry(boltShape,{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:1})
const boltMat=new T.MeshBasicMaterial({color:0x9dff45})
function lightning(x,y,z){
 const o=new T.Mesh(boltGeo,boltMat);o.position.set(x,y+1.15,z);world.add(o)
 bolts.push({o,y:y+1.15,cooldown:0})
}
const WALK=9, JOG=11, RUN=15, SURF_SPEED=RUN*1.5, RAMP_SECONDS=1.65
let pace=0
function runIncline(){
 return park.riding?Math.sin(park.tilt):grade/Math.hypot(1,grade)
}
function pickups(dt){
 flowFlash=Math.max(0,flowFlash-dt)
 if(surfTime>0){
 const downhill=Math.max(0,-runIncline())
 surfTime-=dt*(1-.2*downhill)
 if(surfTime<=1e-8){
 if(session.mode===16&&race.nextGate>24&&!park.flying&&!superKicked)requestRespawn()
 endSurf()
 }
 }
 tide.step(dt,pos,ground===seaFloor,surfTime>0,!session.mode&&!flight&&!dash&&!hover,collectRun)
 for(const b of bolts){
 b.cooldown-=dt
 if(b.cooldown<=0&&Math.abs(pos.y+1-b.y)<1.7&&Math.hypot(pos.x-b.o.position.x,pos.z-b.o.position.z)<1.6){
 abilities.gain(6);tide.reveal();flowFlash=.78;b.cooldown=24
 }
 b.o.visible=b.cooldown<=0
 }
}

function requestRespawn(){
 if(!transition.wipe&&!crash&&!race.won)transition.wipe=1/120
}
function spawn(afterCrash=false){
 victoryLeft=0; spray.clear()
 superKicked=false;chase.bankPitch=0
 park.reset();grade=0;abilities.flash=0
 chargeFX.reset();hover=powerHold=null;deferredRelease=false
 dash=null;boostJump=autoChute=false;abilities.charge=null;abilities.auto=null
 if(session.mode){abilities.stack.length=0;for(const p of abilities.items){p.cooldown=0;p.claimed=false}}
 transition.wipe=0;transition.returning=false
 pivot=null;lastForward=null;sprintKey=''
 trials.attempt=trials.practiceGate=null;swimming=cutAway=false;clearFlight();crash=null;flowFlash=approach=surfTime=0;tide.clearTrail()

 pace=0;hideFlow();climb=wall=null;runTime=edgeTime=kickLock=actionTime=0
 chain=impact=wallTime=0;contact=1;kicked=false
 const p=afterCrash&&!session.mode&&race.summitSave&&nearSummit(pos.x,pos.z)?race.summitSave:afterCrash&&!session.mode&&safe?safe:race.checkpoint
 if(session.mode){race.nextGate=(race.checkpoint.order||0)+4;for(const p of route)if(p.airLine)p.airIndex=0}
 if(p.kind==='portal'||p.surface?.kind==='portal')portal.suppressUntilExit()
 for(const item of abilities.items)item.receive=false
 const heading=session.mode||p.kind==='portal'?p.heading||0:p===race.start?0:yaw
 pos.set(p.x,p.y,p.z+(p===race.start&&!region.worldIndex?1.25:0));camY=p.y
 apex=pos.y
 ground=p.surface||p
 safe={x:pos.x,y:pos.y,z:pos.z,surface:ground}
 vx=vz=vy=buffer=0;yaw=runner.rotation.y=heading;pitch=.225;grace=.11
 if(p.hoop){
 ground=null;grace=0
 if(session.mode===27){canopy.visible=true;canopy.scale.setScalar(1);flight='land';deploy=OPEN_CHUTE;vy=-3;vx=-7*Math.sin(yaw);vz=-7*Math.cos(yaw);return}
 flight='glide';deploy=OPEN_SUIT
 suit.visible=true;suit.scale.setScalar(1)
 vx=-25*Math.sin(yaw);vz=-25*Math.cos(yaw);vy=-7
 }
}
function cancelHold(){
 powerHold=null
 if(hover){
 // Cancelling a charge must not keep the extra height of a dash.
 ground=hover.from
 pos.y=hover.base
 vx=hover.vx;vz=hover.vz;vy=hover.rise;hover=null
 }
 abilities.charge=null;abilities.auto=null
}
function resetInput(){
 setTouchSprint(false)
 cancelHold()
 pivot=null;lastForward=null;sprintKey=''
 keys.clear();stickX=stickZ=buffer=0;drag=stickId=null;$('stick').firstChild.style.transform=''
}
function resume(){session.paused=false;$('overlay').hidden=true;resetInput()}

let autoRun=false
try{autoRun=localStorage.getItem('skybound-auto-run')==='on'}catch{}
function autoAdvancing(){return autoRun&&!flight&&!surfTime}
function showAutoRun(){
 $('sprintKeyHint').textContent=autoRun?'W':'W W'
 $('autorun').setAttribute('aria-pressed',String(autoRun))
 $('autorun').textContent='Auto-run · '+(autoRun?'On  (hold back to stop)':'Off')
}
showAutoRun()
$('autorun').onclick=()=>{
 autoRun=!autoRun
 try{localStorage.setItem('skybound-auto-run',autoRun?'on':'off')}catch{}
 menu()
}
function menu(type){
 if(tour.active||$('lesson').open||type&&!journey.ready)return
 if(race.won)victoryLeft=0
 session.paused=true;resetInput()
 const choose=type==='levels',tracking=type==='progress'
 const finalLesson=race.won&&!journey.ready&&session.mode===journey.last
 const finished=race.won&&!choose&&!tracking&&journey.ready&&$('levelLoot').childElementCount>0
 $('levelLoot').hidden=!finished
 $('overlay').classList.toggle('summary',race.won&&!finished&&!choose&&!tracking)
 $('overlay').classList.toggle('finished',finished)
 $('overlay').classList.toggle('tracking',tracking)
 $('progressView').hidden=!tracking
 $('modes').hidden=!journey.ready||choose||tracking
 $('free').setAttribute('aria-pressed',String(!session.mode))
 $('levels').setAttribute('aria-pressed',String(!!session.mode))
 $('autorun').hidden=choose||tracking||race.won
 showAutoRun()
 $('progress').hidden=!journey.ready||choose||tracking
 $('progress').onclick=()=>menu('progress')
 const guide=hasLesson(session.mode)?session.mode:[1,15,6,7,20,14][courseInfo(session.mode)?.set]
 $('review').hidden=choose||tracking||race.won||!session.mode
 $('review').onclick=()=>teach(guide,names[guide-1],()=>{},autoRun)
 if(tracking)progress(closet.counts,tide.stats,abilities.capacity)
 $('overlay').querySelector('section').scrollTop=0
 $('overlay').classList.toggle('selecting',choose)
 $('overlay').hidden=false;$('choices').replaceChildren()
 $('overlay').querySelector('strong').textContent=session.mode?names[session.mode-1].toUpperCase():'SKYBOUND'
 $('overlay').querySelector('h1').textContent=tracking?'Progress':choose?'Select level':race.won?'Level complete':'Paused'
 const touch=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const powers=touch?'Tap Power next to Jump, or hold and release. Tap Jump to cancel.':'Tap Shift to fire, or hold and release. Space cancels a charge.'
 const flightHelp=touch?'Above 10 m, tap Wingsuit or Glider.':'Above 10 m, E opens the wingsuit and Q opens the glider.'
 const advice=session.mode===1?'Follow the white arrows. Jump on landing to chain Flow.':session.mode===2?'Sprint to the amber takeoff stripes and jump at the edge.':
 session.mode===3?'Link the ridges and bridges. Sprint along the mint wall near the summit.':
 session.mode===13&&race.nextGate>64?'Collect Dash first, then Run. Ride the ramp and charge Dash in the air to reach the pier.':
 session.mode===26&&race.nextGate===16?'Pass below the bridge and jump on the yellow wall to kick back onto it.':
 session.mode===16&&race.nextGate>32?'Weave through the lake flags and pass under the finish bridge. '+(touch?'Tap Jump':'Press Space')+' on the yellow wall to kick back onto the bridge.':
 session.mode===16&&race.nextGate>24?'Activate Super Run and follow the blue trail. Collect yellow pickups along the slope to keep running to the lake.':
 session.mode===16||session.mode===20||session.mode===21||hasLagoon(session.mode)&&race.nextGate<=8?'Collect the floating yellow Super Run on each launch deck. '+(touch?'Tap ≋':'Press Shift')+' to run through the flags and up the ramp.':session.mode===14?'Aim parallel to the mint wall. Sprint, jump near the stripe and lean into the wall. Jump again to kick off.':session.mode===27?'Jump from the ledge and open the glider. Steer through the hoops to the terrace.':session.mode===28?'Open the wingsuit and fly through the hoops. Splash down inside the floating target.':session.mode===15?'Run off the stripe. '+flightHelp+' Open the glider before the large target.':session.mode===11?'Jump from the orange edge. Fly through each hoop and open the glider to land. '+flightHelp:
 session.mode>=6?'Striped pads supply powers for this level. '+powers+'\nDash charges in 0.75s and Jump in 1.25s.':
 session.mode?'Reach the amber gates and mint checkpoints in order. '+flightHelp:
 (touch?'Toggle Sprint to run. ':autoRun?'Press W to toggle sprint. ':'Double-tap W to sprint. ')+flightHelp+'\n'+
 (abilities.flowEnabled?powers+' '+(abilities.single?'Full Flow stores '+types[abilities.single].name+'.':'Choose a power at full Flow.'):'Complete any puzzle to unlock Flow and a power slot.')+
 '\n'+(touch?'Tap the puzzle icon.':'J opens the puzzle.')+' Flow Charges brighten beacons for 10s.'
 const next=journey.ready?nextLevel(session.mode):journey.next,trial=race.won&&openedTrial(session.mode)
 $('autorun').title='Hold back to stop, including at a portal'
 $('overlay').querySelector('p').textContent=choose?completed()+' / '+names.length+' cleared · Each skill check opens one Master Trial.':race.won?formatTime(race.elapsed)+'  •  '+race.score+' / '+rings.length+' rings\nBest time '+formatTime(best(session.mode)||race.elapsed)+(trial?'\nMaster Trial open · '+trial.title:''):advice
 if(choose)levelList(changeMode,formatTime)
 const advance=next&&canEnter(next)
 $('resume').textContent=choose||tracking?'Back':finalLesson?'Continue':race.won?(advance?'Next level':'Choose level'):'Resume'
 $('resume').onclick=()=>tracking||choose?menu():!race.won?resume():finalLesson?enterPlayground():advance?changeMode(next):menu('levels')
 $('return').hidden=choose||tracking||race.won;$('return').onclick=()=>{resume();requestRespawn()}
 $('restart').hidden=choose||tracking||finalLesson;$('restart').onclick=()=>changeMode(session.mode)
}

const portal=makePortal(scene,destination=>{
 region.selectedWorld=destination
 build(0)
 // Always arrive at the other portal, including the return to Highland Park.
 pos.set(navigation.portalPad.x,navigation.portalPad.y,navigation.portalPad.z)
 ground=navigation.portalPad;safe={...navigation.portalPad,surface:navigation.portalPad}
 camY=apex=pos.y
 yaw=runner.rotation.y=region.isles?.79:region.rift?-.785:-1.59
 pitch=region.rift?.068:.19
 if(!journey.seen(destination))startTour()
})
const closet=wardrobe([...areas,trails],coinAreas,sliceAreas,(index,pattern)=>{
 wear(index)
 gear.apply(pattern,index)
 showDesign(guide,index)
},()=>race.won?menu():resume(),()=>{
 try{
 for(const key of practiceRecords)localStorage.removeItem(key)
 for(const key of Object.keys(localStorage))if(key.startsWith('skybound-rift-run-')||key.startsWith('skybound-isles-run-'))localStorage.removeItem(key)
 clearTimes();clearLessons()
 }catch{$('saveWarning').hidden=false}
 tide.reset()
 region.selectedWorld=0
 journey.reset()
 updateAccess()
 changeMode(1)
},index=>journey.seen(index))
const journey=onboarding(closet.counts,tide.stats)
const tour=worldTour()
function updateAccess(){
 for(const id of ['modes','progress','outfits'])$(id).hidden=!journey.ready
}
function beginGuide(){
 session.paused=true;resetInput()
 const guide=()=>newLesson(session.mode)?teach(session.mode,names[session.mode-1],resume,autoRun):resume()
 if(journey.phase==='welcome')introduction('welcome',()=>{journey.advance('training');guide()})
 else guide()
}
function enterPlayground(){
 journey.advance('tour')
 changeMode(0)
}
function startTour(){
 session.paused=true;resetInput()
 transition.wipe=0
 camera.fov=baseFov(camera.aspect)
 tide.showPieces(false)
 tour.start(region.worldIndex)
}
function playgroundCards(){
 session.paused=true;resetInput()
 if(journey.phase==='explore')introduction('explore',()=>{journey.advance('modes');playgroundCards()})
 else introduction('modes',()=>{
 journey.advance('ready')
 updateAccess()
 resume()
 })
}
function advanceTour(dt){
 tour.advance(dt)
 if(tour.returning&&portal.busy)portal.tick(dt,pos,false,closet.counts)
 if(tour.active)return
 journey.visited(region.worldIndex)
 tide.showPieces(true)
 if(journey.ready){
 resume()
 if(region.worldIndex)closet.arrival(region.worldIndex)
 }else playgroundCards()
}
function startGame(){
 updateAccess()
 if(journey.phase==='welcome'||journey.phase==='training'){
 if(journey.next){
 build(journey.next)
 beginGuide()
 }else{
 // Closing the game on Wall Garden's result must not skip Continue.
 build(journey.last)
 race.won=true;race.elapsed=best(session.mode);race.score=journey.rings
 menu()
 }
 return
 }
 build(0)
 if(journey.phase==='tour')startTour()
 else if(!journey.ready)playgroundCards()
}
function openRewards(){
 if(session.mode||!journey.ready||session.paused||transition.wipe||crash||portal.busy)return
 session.paused=true;resetInput()
 closet.rewards(region.worldIndex)
}
$('score').onclick=openRewards
$('milestones').onclose=()=>{resume();$('score').blur()}
function openOutfits(event){
 if(!journey.ready||transition.wipe||session.paused||crash||portal.busy)return
 session.paused=true;resetInput()
 closet.open(event?.currentTarget===$('unlocked')||event?.code==='KeyO',region.selectedWorld)
}
function openChart(){
 if(session.mode||transition.wipe||session.paused||crash||portal.busy)return
 session.paused=true;resetInput();tide.show()
}
$('puzzle').onclose=()=>{if(!$('puzzle').open)resume()}
$('puzzleButton').onclick=openChart
$('outfits').onclick=openOutfits
$('unlocked').onclick=e=>$('unlocked').dataset.slot?openRewards():openOutfits(e)
$('levels').onclick=()=>{if(!transition.wipe&&!portal.busy)menu('levels')}
$('free').onclick=()=>{if(journey.ready&&!transition.wipe&&!portal.busy)session.mode?changeMode(0):resume()}
$('pause').onclick=()=>{if(!transition.wipe&&!portal.busy)menu()}
window.onblur=()=>{if(!session.paused&&race.started&&!transition.wipe&&!portal.busy)menu();resetInput()}
let pivot=null
function setTouchSprint(active){
 touchSprint=active
 $('sprint').setAttribute('aria-pressed',String(active))
}
function toggleSprint(){setTouchSprint(!touchSprint)}
$('sprint').onclick=toggleSprint
function forwardPress(code,time){
 if(code!=='KeyW'&&code!=='ArrowUp')return
 if(keys.has(code))return
 if(autoRun&&code==='KeyW'){
 // Keep W available for manual steering during flight and Super Run.
 if(autoAdvancing())toggleSprint()
 return
 }
 if(lastForward?.code===code&&time-lastForward.time<=270){
 sprintKey=code;lastForward=null
 }else lastForward={code,time}
}
// A turn at the playable boundary also turns the input frame inland.
function turn(dt){
 const p=pivot
 p.t=Math.min(1,p.t+dt/.165)
 const f=T.MathUtils.smoothstep(p.t,0,1)
 yaw=p.yawStart+f*p.angle
 const angle=p.from+f*p.angle
 const v=Math.min(19,p.speed*(1-.26*Math.sin(f*Math.PI))+1.3*f)
 vx=Math.sin(angle)*v;vz=Math.cos(angle)*v;runner.rotation.y=angle+Math.PI
 if(p.t===1){pivot=null;contact=0}
}
window.onkeydown=e=>{
 if(tour.active||$('lesson').open||$('milestones').open)return
 if(portal.busy)return
 if($('puzzle').open){
 if(e.code==='KeyJ'&&!e.repeat)$('puzzle').close()
 return
 }
 if($('resetPrompt').open)return
 if(closet.active){
 if(e.code==='KeyO'&&!e.repeat)$('wardrobe').close()
 return
 }
 if(e.code==='KeyO'&&!e.repeat){openOutfits(e);return}
 if(transition.wipe&&!session.paused)return
 if(e.code==='Escape'&&!e.repeat){if(session.paused&&$('overlay').matches('.tracking,.selecting'))menu();else if(session.paused&&!race.won)resume();else menu();return}
 if(session.paused)return
 if(e.code==='Space')e.preventDefault()
 if(e.repeat)return
 forwardPress(e.code,e.timeStamp)
 keys.add(e.code)
 if(e.code==='KeyE')toggleSuit()
 if(e.code==='KeyQ')toggleGlider()
 if(e.code==='KeyM')$('map').click()
 if(e.code==='Space')pressJump()
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')pressPower(e.code)
 if(e.code==='Digit3'||e.code==='Numpad3')choose('surf')
 if(e.code==='KeyJ')openChart()
 if(e.code==='Digit1'||e.code==='Numpad1')choose('jump')
 if(e.code==='Digit2'||e.code==='Numpad2')choose('dash')
 if(e.code==='KeyR')requestRespawn()
}
window.onkeyup=e=>{
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')releasePower(e.code)
 if(e.code===sprintKey)sprintKey=''
 keys.delete(e.code)
}
const canvas=renderer.domElement
canvas.onpointerdown=e=>{if(transition.wipe||portal.busy)return;drag=e.pointerId;canvas.setPointerCapture(drag)}
canvas.onpointermove=e=>{
 if(e.pointerId!==drag)return
 yaw-=e.movementX*.006;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-1.18,1.15)
}
canvas.onlostpointercapture=()=>drag=null
const stick=$('stick')
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(stickId!==e.pointerId)return
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-55,z=e.clientY-r.top-55,d=Math.max(38,Math.hypot(x,z))
 stickX=x/d;stickZ=z/d
 stick.firstChild.style.transform='translate('+stickX*35+'px,'+stickZ*35+'px)'
}
stick.onlostpointercapture=()=>{stickX=stickZ=0;stickId=null;stick.firstChild.style.transform=''}
$('jump').onpointerdown=pressJump
$('activate').onpointerdown=e=>{
 $('activate').setPointerCapture(e.pointerId)
 pressPower(e.pointerId)
}
$('activate').onpointerup=e=>releasePower(e.pointerId)
$('activate').onpointercancel=$('activate').onlostpointercapture=e=>{
 if(powerHold===e.pointerId&&!deferredRelease)cancelHold()
}
let edgeTime=0,wall=null,runTime=0,kickLock=0,climb=null
let action='',actionTime=0,runMessage=false
function feedback(text,duration=.55,duringRun=false){action=text;actionTime=duration;runMessage=duringRun}
function inside(p,point=pos){if(p.kind==='bend')return inCurve(p,point);if(p.radius)return Math.hypot(point.x-p.x,point.z-p.z)<p.radius;return Math.abs(point.x-p.x)<p.w/2+.23&&Math.abs(point.z-p.z)<p.d/2+.23}
const STEP_HEIGHT=.8, HEAD_HEIGHT=1.96
function canStep(p,feet=pos.y){
 return ground&&vy<=0&&p.kind!=='tree'&&p.y>=feet&&p.y<=feet+(p.autoStep?1.1:STEP_HEIGHT)+.0001
}
function underDeck(p,y){
 return p.bottom!==undefined?y+HEAD_HEIGHT<p.bottom:p.kind==='bridge'&&p.y-y>2.6
}
function shiftAxis(point,axis,delta,allowStep){
 if(!delta)return false
 const old=point[axis]
 point[axis]=T.MathUtils.clamp(old+delta,-region.limit,region.limit)
 let blocked=false
 for(const p of localPlatforms(point)){
 if(p.kind==='bend'||p.y<=point.y+.001||allowStep&&canStep(p)||!inside(p,point)||underDeck(p,point.y))continue
 const cross=axis==='x'?'z':'x'
 const extent=p.radius?Math.sqrt(Math.max(0,p.radius**2-(point[cross]-p[cross])**2))+.001:(axis==='x'?p.w:p.d)/2+.231
 const edge=p[axis]-Math.sign(delta)*extent
 if((edge-old)*Math.sign(delta)>=-.002){
 point[axis]=edge
 blocked=true
 }
 }
 return blocked
}
function move(axis,delta){
 if(!shiftAxis(pos,axis,delta,true))return
 approach=Math.max(approach,Math.hypot(vx,vz))
 if(axis==='x')vx=0
 else vz=0
}
function nearbyWall(dx,dz,sprinting=false){
 let best=Infinity,hit=null
 for(const p of localPlatforms()){
 if(p.kind==='bend'||p.kind==='tree'||p.y<pos.y+.025||underDeck(p,pos.y))continue
 const x=pos.x-p.x,z=pos.z-p.z
 const ex=Math.abs(x)-p.w/2,ez=Math.abs(z)-p.d/2
 const axis=ex>ez?'x':'z',gap=Math.max(ex,ez)
 const n=Math.sign(axis==='x'?x:z)
 if(gap<.18||gap>.92||Math.min(ex,ez)>.18)continue
 const inward=-n*(axis==='x'?dx:dz)
 // Extend the catch slightly for a parallel sprint on a high wall.
 // Never extend vault reach or pull a head-on approach onto a wall.
 const assist=sprinting&&p.striped&&p.y-pos.y>HEAD_HEIGHT&&Math.abs(inward)<.55&&Math.abs(axis==='x'?vz:vx)>4.2
 if(inward<-.2||!assist&&(gap>.56||gap>.42&&inward<.2))continue
 // At a corner prefer a reachable lip to a closer sheer wall.
 const reachable=p.y-pos.y<=HEAD_HEIGHT&&apex-pos.y<HARD_FALL
 const rank=gap+(reachable?0:1)
 if(rank>=best)continue
 best=rank;hit={p,axis,n,inward,reachable,gap}
 }
 return hit
}
function edgeReady(speed){
 if(speed<3||!ground)return false
 const x=pos.x+vx/speed*1.18,z=pos.z+vz/speed*1.18
 if(ground===seaFloor)return false
 if(ground===fieldFloor){
 const ahead=height(x+vx/speed*2,z+vz/speed*2)
 return ahead<pos.y-.7
 }
 if(ground.kind==='start')return false
 return Math.abs(x-ground.x)>ground.w/2||Math.abs(z-ground.z)>ground.d/2
}
function finishLanding(floor){
 pos.y=floor.y
 if(boostJump)collectRings()
 hover=null
 boostJump=autoChute=false
 if(!ground&&!session.mode&&floor.kind!=='ramp'&&floor!==seaFloor&&floor.kind!=='tree'&&floor.kind!=='pad'&&floor.kind!=='field'&&crash===null){
 safe={x:floor.x,y:floor.y,z:floor.z,surface:floor}
 }
 if(!ground){wallTime=runTime=0;kicked=false;contact=0;impact=Math.min(1,Math.abs(vy)/14)}
 vy=0
 const landed=ground!==floor;ground=floor
 if(superKicked){superKicked=false;kickLock=0}
 if(landed){
 if(floor.launch){
 // Grant the course move before the next input event.
 abilities.tick(0,pos,floor,true)
 }
 land(floor)
 cutAway=false
 }
}
function mantle(dt){
 const c=climb
 c.t=Math.min(1,c.t+dt/c.duration)
 const f=T.MathUtils.smoothstep(c.t,0,1)
 pos.y=T.MathUtils.lerp(c.y,c.p.y,f)
 pos[c.axis]=c.from-c.n*c.travel*(.3*c.t+.7*f)
 camY=T.MathUtils.damp(camY,pos.y,14,dt)
 body.rotation.x=-.55*(1-f)
 for(const l of limbs)l.arm.rotation.x=2.7*(1-f)
 if(c.t===1){climb=null;finishLanding(c.p);apex=pos.y;approach=0}
}
function land(p){
 if(race.won)return
 if(airSchool()&&p!==race.start&&p.kind!=='finish'&&!p.takeoff){requestRespawn();return}
 if(p.waveLanding){
 endSurf();vx=vz=0
 if(p.waterStart)yaw=runner.rotation.y=p.heading
 }
 if(!session.mode){
 if(p===seaFloor||p===fieldFloor||p.kind==='tree')return
 if(region.isles&&p.climbRoute){
 if(p.station&&p!==race.summitSave){
 race.summitStage=p.station;race.summitSave=race.checkpoint=p
 toast(isleSites[p.climbRoute][0]+' · Checkpoint '+p.station)
 }
 return
 }
 practiceLanding(p)
 if(p.kind==='pad'){vy=15;contact=1;ground=null;grace=buffer=0;return}
 race.checkpoint=p.summit?race.summitSave||p:race.summitSave&&nearSummit(p.x,p.z)?race.summitSave:p
 }else reachGate(p)
}
function boundaries(dt){
 if(race.won)return false
 const hoop=session.mode&&gateAt()
 const missed=hoop?.hoop&&(pos.y<hoop.y-hoop.radius-5||
 hoop.dive&&(pos.x-hoop.x)*hoop.nx+(pos.z-hoop.z)*hoop.nz>8)
 const missedFloor=session.mode&&ground===fieldFloor&&session.mode!==16&&pos.distanceToSquared(race.start)>64
 if(transition.wipe||session.mode&&!crash&&(missed||missedFloor||outside(pos,race.start,route,session.mode))){
 const before=transition.wipe
 transition.wipe+=dt
 if(before<.47&&transition.wipe>=.47){
 const time=transition.wipe
 spawn(!!crash)
 transition.wipe=time
 }
 if(transition.wipe>=.95){
 transition.wipe=0
 if(transition.pendingGuide){
 transition.pendingGuide=false;beginGuide()
 }
 }
 return true
 }
 if(hover)return false
 const edge=Math.max(Math.abs(pos.x),Math.abs(pos.z))
 if(edge<region.limit-9)transition.returning=false
 if(edge<region.limit-7||pivot?.edge||crash||climb)return false
 if(transition.returning&&edge<region.limit-4)return false
 if(!(Math.abs(pos.x)>=region.limit-7&&pos.x*vx>0||Math.abs(pos.z)>=region.limit-7&&pos.z*vz>0))return false
 transition.returning=true
 const speed=Math.hypot(vx,vz)
 // Rotate the input frame too, so holding forward continues back inland.
 if(flight||swimming){
 yaw+=Math.PI;vx=-vx;vz=-vz
 }else{
 pivot={from:Math.atan2(vx,vz),angle:Math.PI,speed,t:0,edge:true,yawStart:yaw}
 feedback('Turn back',.65)
 }
 return false
}
let deferredRelease=false
function step(dt){
 if(portal.cinematic){
 portal.tick(dt,pos,false,closet.counts)
 if(!portal.cinematic){
 closet.afterReveal()
 if(deferredRelease){deferredRelease=false;releasePower()}
 }
 return
 }
 if(boundaries(dt))return
 if(race.won){
 victoryLeft=Math.max(0,victoryLeft-dt)
 if(!victoryLeft){menu();return}
 }
 if(!session.mode){
 const still=ground===navigation.portalPad&&!crash&&!hover&&!climb&&!pivot&&!buffer&&Math.hypot(vx,vz)<.08&&
 !stickX&&!['KeyA','KeyD','ArrowLeft','ArrowRight'].some(k=>keys.has(k))&&
 (autoRun?keys.has('KeyS')||keys.has('ArrowDown')||stickZ>.3:!stickZ&&!['KeyW','KeyS','ArrowUp','ArrowDown'].some(k=>keys.has(k)))
 portal.tick(dt,pos,still,closet.counts)
 if(portal.busy){resetInput();return}
 }
 movePlayer(dt)
 const water=waterAt(pos.x,pos.z)
 spray.step(dt,pos,water,ground===fieldFloor&&pos.y<water-.015&&wet(pos.x,pos.z),swimming&&pos.y>=water-1.1,vx,vz)
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY&&!transition.wipe&&!crash){
 pos.y=lavaY;camY=pos.y;wreck(true)
 }
 if(!transition.wipe&&!crash&&!race.won){
 if(region.worldIndex)trials.descent.step(dt,pos,flight==='glide'||flight==='land'||flight==='chute'&&suit.visible,toast)
 if(session.mode)checkProgress()
 else checkPracticeGates()
 }
}
// Take the contact normal as the new forward direction. Preserve the
// outbound arc even with forward held, until the runner is clear of the wall.
function superWallKick(nx,nz){
 park.reset()
 const up=Math.min(26.4,Math.max(24,Math.hypot(vx,vy,vz)*1.18))
 yaw=surfYaw=runner.rotation.y=Math.atan2(-nx,-nz)
 vx=18*nx;vz=18*nz;vy=up
 apex=pos.y;ground=wall=null
 grade=wallTime=runTime=buffer=edgeTime=grace=0
 superKicked=kicked=true;kickLock=1.18
 chargeFX.fire('surf',1)
 feedback('Super wall kick',.82,true)
}
// Ride a continuous tangent. A jump or a head-on impact never starts a climb.
function rideRamp(dt,dx,dz){
 if(!surfTime)return false
 if(park.flying&&park.catchReturn(pos,vy))yaw+=Math.PI
 if(!park.riding&&(!ground||ground!==seaFloor||!park.enter(pos,vx,vz)))return false
 const v=park.advance(pos,dt,dx,dz,buffer>0)
 surfTime=Math.max(.001,surfTime-dt*Math.max(0,Math.sin(v.tilt))*1.65)
 ground=null;grace=wallTime=edgeTime=buffer=0
 apex=pos.y;camY=T.MathUtils.damp(camY,pos.y,18,dt)
 if(v.kick){
 superWallKick(v.nx,v.nz)
 body.rotation.x=0
 return true
 }
 vx=v.x;vz=v.z;vy=v.y;surfYaw=runner.rotation.y=Math.atan2(-vx,-vz)
 phase+=dt*32
 body.rotation.x=v.launch?0:v.tilt-.18
 for(const {leg,arm,k} of limbs){leg.rotation.x=k*Math.sin(phase);arm.rotation.x=-k*Math.sin(phase)}
 collectRings()
 return true
}
function movePlayer(dt){
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 yaw+=(down('KeyZ')-down('KeyX'))*dt*2.5
 const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stickX
 const back=down('KeyS','ArrowDown')+stickZ
 const z=autoAdvancing()?(back>.3?0:-1):back-down('KeyW','ArrowUp')
 const input=Math.hypot(x,z)
 const dx=input?(x*Math.cos(yaw)+z*Math.sin(yaw))/input:0
 const dz=input?(z*Math.cos(yaw)-x*Math.sin(yaw))/input:0
 if(input||buffer>0)race.started=true
 if(race.started&&session.mode&&!race.won)race.elapsed+=dt
 actionTime-=dt;kickLock-=dt
 if(crash){tumble(dt);return}
 if(!session.mode&&race.summitStage<mountainPath.length){
 const p=mountainPath[race.summitStage]
 if(pos.distanceTo(new T.Vector3(p.x,p.y,p.z))<(region.rift?5.4:7.5)){
 race.summitStage++;race.summitSave=race.checkpoint=p
 toast(p.name+'  '+race.summitStage+' / 5')
 }
 }
 if(trials.attempt){
 const q=trials.attempt.run.points[trials.attempt.next]
 if(Math.hypot(pos.x-q.x,pos.z-q.z)>(q.wave?60:47))trials.attempt=null
 else trials.attempt.time+=dt
 }
 pickups(dt)
 abilities.tick(dt,pos,ground,!swimming&&!flight&&!hover)
 if(hover){
 if(abilities.auto)yaw=abilities.auto.angle
 hoverStep(dt)
 if(abilities.auto&&abilities.charge>=abilities.duration-1e-8)releasePower('auto')
 return
 }
 if(dash){dashStep();return}
 if(autoChute&&vy<=0)openQuickChute()
 if(swimming){
 if(session.mode&&!race.won){requestRespawn();return}
 swim(dt,dx,dz)
 if(race.won)camY=Math.max(camY,waterline)
 collectRings();return
 }
 if(flight){fly(dt,x,z);if(!crash)collectRings();return}
 if(rideRamp(dt,dx,dz))return
 if(ground){
 apex=pos.y
 if(!session.mode&&ground.kind!=='ramp'&&ground!==seaFloor&&ground.kind!=='tree'&&ground.kind!=='pad'){
 const p=ground
 if(p===fieldFloor||Math.abs(pos.x-p.x)<p.w/2-.14&&Math.abs(pos.z-p.z)<p.d/2-.14)safe={x:pos.x,y:pos.y,z:pos.z,surface:p}
 }
 }else apex=Math.max(apex,pos.y)
 approach=Math.max(0,approach-dt*9)
 if(climb){mantle(dt);return}
 let speed=Math.hypot(vx,vz)
 const alignment=speed?(vx*dx+vz*dz)/speed:1
 // Hold the pace through jumps. Letting go, a
 // reversal or getting blocked sheds the run-up for precision movement.
 const sprint=touchSprint||keys.has(sprintKey)
 if(!sprint)pace=0
 else if(surfTime>0)pace=1
 else if(!pivot){
 if(!input||alignment<0||ground&&speed<2)pace=Math.max(0,pace-5*dt)
 else if(speed>6&&alignment>.55)pace=Math.min(1,pace+dt/RAMP_SECONDS)
 }
 const target=(sprint?T.MathUtils.lerp(JOG,RUN,pace):WALK)*Math.min(1,input)
 if(pivot)turn(dt)
 else if(surfTime>0&&park.flying){
 // Keep the launch vector. Steering only adds a small correction in the air.
 if(input&&(!park.vertical||x||z>0)){vx+=dx*dt*2.4;vz+=dz*dt*2.4}
 }
 else if(surfTime>0&&kickLock<=0){
 const heading=input?Math.atan2(-dx,-dz):yaw
 const angle=heading-surfYaw
 const turnLimit=(ground?4.7:3.65)*dt
 surfYaw+=T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-turnLimit,turnLimit)
 speed=SURF_SPEED*(1+.18*T.MathUtils.clamp(grade,0,1))
 vx=-Math.sin(surfYaw)*speed;vz=-Math.cos(surfYaw)*speed
 }
 else if(kickLock<=0&&!ground){
 // Steering is a bounded acceleration perpendicular to travel. Opposing
 // input brakes along the existing heading before any reversal.
 const strength=Math.min(1,input)
 if(speed<7){
 const blend=1-Math.exp(-6.4*dt)
 vx+=(dx*target-vx)*blend;vz+=(dz*target-vz)*blend
 }else{
 const lateral=(vx*dz-vz*dx)/speed
 const angle=lateral*strength*dt*(speed>11?12:26)/speed
 const gain=Math.max(0,alignment)*Math.min(32,Math.max(0,target-speed)*6.4)
 const carry=speed+dt*(strength*(gain+Math.min(0,alignment)*12)-(1-strength)*speed*.85)
 const heading=Math.atan2(vz,vx)+angle
 vx=Math.cos(heading)*carry;vz=Math.sin(heading)*carry
 }
 }else if(input&&kickLock<=0){
 const blend=1-Math.exp(-16*dt)
 const carry=!sprint||contact>.18||input<.7?target:Math.max(speed,target)
 vx+=(dx*carry-vx)*blend
 vz+=(dz*carry-vz)*blend
 if(speed>target&&alignment<.55){
 const brake=Math.exp(-dt*4)
 vx*=brake;vz*=brake
 }
 }else if(kickLock<=0){
 const drag=Math.exp(-17*dt)
 vx*=drag;vz*=drag
 }
 if(ground){grace=.14;contact+=dt}
 edgeTime=Math.max(0,edgeTime-dt)
 if(edgeReady(speed))edgeTime=.15
 const bend=!ground&&curves.length?contactCurve(pos,sprint):null
 const hit=!ground?nearbyWall(dx,dz,sprint):null
 // Do not let the wall-kick grace period steal a buffered vault.
 if(wall&&wall.p.y-pos.y<=HEAD_HEIGHT)wallTime=0
 if(hit?.reachable){
 wallTime=0
 const into=-hit.n*(hit.axis==='x'?vx:vz)
 const rise=hit.p.y-pos.y
 // A rising jump which already clears the lip keeps its natural arc.
 if(vy<=3&&(hit.inward>.2||into>1||buffer>0&&!input)){
 const carry=Math.max(speed,approach,5)*.97
 const duration=.09+.038*rise
 const travel=Math.min(2.3,Math.max(.85,carry*duration*.9),hit.axis==='x'?hit.p.w:hit.p.d)
 climb={...hit,t:0,y:pos.y,from:pos[hit.axis],duration,travel}
 const forward=Math.max(.45,hit.inward)
 const side=hit.axis==='x'?dz:dx
 const scale=carry/Math.hypot(forward,side)
 vx=(hit.axis==='x'?-hit.n*forward:side)*scale
 vz=(hit.axis==='z'?-hit.n*forward:side)*scale
 vy=buffer=grace=edgeTime=0
 feedback('Vault',.25);return
 }
 }else if(bend&&!kicked){
 wall=bend;wallTime=.16
 const {tx,tz,nx,nz,p}=bend
 const tangent=vx*tx+vz*tz,along=dx*tx+dz*tz
 if(sprint&&Math.abs(tangent)>4.2&&Math.abs(tangent)>=speed*.55&&along*Math.sign(tangent)>.55&&runTime<1.3){
 const carry=Math.sign(tangent)*Math.max(9,Math.abs(tangent))
 // Keep the camera and the runner tangent to the inside of the arc.
 yaw-=p.side*carry*dt/(p.r-.27)
 vx=carry*tx;vz=carry*tz
 runTime+=dt;vy=Math.max(vy,2.4-3.4*runTime)
 feedback('Wall run',.14)
 }
 }else if(hit&&!kicked){
 wall=hit;wallTime=.16
 const tangent=wall.axis==='x'?vz:vx
 const along=wall.axis==='x'?dz:dx
 if(sprint&&Math.abs(tangent)>4.2&&along*Math.sign(tangent)>.55&&Math.abs(tangent)>=speed*.55&&wall.inward<.84&&runTime<1.3){
 runTime+=dt
 vy=Math.max(vy,2.4-3.4*runTime)
 const pull=wall.p.striped?-wall.n*Math.max(0,wall.gap-.31)*10:0
 if(wall.axis==='x'){vx=pull;vz=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 else{vz=pull;vx=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 feedback('Wall run',.14)
 }else if(vy<0&&apex-pos.y<3)vy=Math.max(vy,-6)
 }
 if(buffer>0&&surfTime&&!kicked){
 const face=ground?nearbyWall(vx/speed,vz/speed):hit
 if(face&&!face.reachable&&face.p.kind!=='ramp'&&(ground||runTime>0||face.inward>.35)){
 superWallKick(face.axis==='x'?face.n:0,face.axis==='z'?face.n:0)
 }else if(ground===fieldFloor&&grade>1.5){
 const nx=height(pos.x-.26,pos.z)-height(pos.x+.26,pos.z)
 const nz=height(pos.x,pos.z-.26)-height(pos.x,pos.z+.26)
 const n=Math.hypot(nx,nz)
 if(n>.65)superWallKick(nx/n,nz/n)
 }
 }
 if(buffer>0&&grace>0){
 const fast=contact<(speed>11?.32:.18)&&speed>6.6&&alignment>.65
 const edge=edgeTime>0&&alignment>.3
 const v=Math.hypot(vx,vz)
 if(!surfTime&&v>0&&(fast||edge)){
 const gain=Math.min(19,v+(fast?1.55:0)+(edge?1.9:0))/v
 vx*=gain;vz*=gain
 }
 chain=fast?chain+1:0
 if(chain){showFlow(chain);if(!session.mode)abilities.link(chain)}
 vy=T.MathUtils.lerp(10.3,8.65,T.MathUtils.smoothstep(speed,WALK,RUN))+(edge?2.3:0)
 // Flatten a high-speed jump onto the next close landing. Aiming
 // across the inside of a bend still leaves the player a free jump.
 const line=ground?.fastLine&&runs[ground.practice-1]
 const dir=line&&trials.attempt?.run===line?trials.attempt.dir:1
 const next=line?line.points[ground.stage+dir]:
 session.mode&&ground&&!ground.rail&&!ground.railSide&&!ground.launch&&!ground.takeoff&&!airSchool()?route[ground.order||0]:null
 if(next&&alignment>.8&&speed>(session.mode?10:8)){
 const range=Math.hypot(next.x-pos.x,next.z-pos.z)
 const along=((next.x-pos.x)*dx+(next.z-pos.z)*dz)/range
 if(along>.72&&(!session.mode||!next.aerial&&!next.wave&&range<15.6)){
 const seconds=T.MathUtils.clamp(range/Math.hypot(vx,vz),.57,.93)
 vy=T.MathUtils.clamp(12*seconds+(next.y-pos.y)/seconds,5.6,dir<0?14.9:11.2)
 }
 }
 if(edge)feedback('Edge jump')
 ground=null;grace=buffer=edgeTime=0
 }else if(buffer>0&&wallTime>0&&!kicked){
 if(wall.p.kind==='bend'){vx+=wall.nx*9;vz+=wall.nz*9}
 else if(wall.axis==='x')vx=wall.n*9
 else vz=wall.n*9
 vy=11.4;kicked=true;kickLock=.19;wallTime=buffer=0
 feedback(runTime?'Wall leap':'Wall kick')
 }
 wallTime=Math.max(0,wallTime-dt)
 if(contact>.34||speed<4)chain=0
 impact=Math.max(0,impact-dt*5)
 buffer=Math.max(0,buffer-dt);grace-=dt
 const lastY=pos.y,lastX=pos.x,lastZ=pos.z
 // Project a grounded stride onto the terrain, including the descent.
 // The speed budget is measured along the slope, not in map coordinates.
 // Use the next triangle's grade directly so changes of mesh resolution
 // can't make a traversable face suddenly block the run.
 const follow=surfTime>0&&ground&&(
 ground===fieldFloor||ground===seaFloor||Math.abs(lastY-height(lastX,lastZ))<=STEP_HEIGHT)
 let stride=dt
 const distance=Math.hypot(vx,vz)*dt
 if(follow&&distance>.001){
 const x=lastX+vx*dt,z=lastZ+vz*dt
 const y=wet(x,z)?waterAt(x,z):height(x,z)
 const startY=ground===seaFloor?ground.y:height(lastX,lastZ)
 const slope=(y-startY)/distance
 if(Math.abs(slope)<=9)stride/=Math.hypot(1,slope)
 }
 move('x',vx*stride);move('z',vz*stride)
 if(curves.length)slideCurve(pos,lastX,lastZ)
 vy-=24*dt;pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 const strideDistance=Math.hypot(pos.x-lastX,pos.z-lastZ)
 const level=waterAt(pos.x,pos.z)
 const overWater=fieldFloor.y<level&&wet(pos.x,pos.z)
 const rise=(overWater?level:fieldFloor.y)-lastY
 const slope=rise/Math.max(.001,strideDistance)
 // True wall faces still collide in shiftAxis. A near-vertical cliff or an
 // airborne approach never enters ground grip. Water ramps have their own arc.
 const grip=follow&&strideDistance>.001&&Math.abs(slope)<=9
 grade=grip?T.MathUtils.damp(grade,slope,19,dt):0
 if(grip&&rise>0)surfTime=Math.max(.001,surfTime-rise*.085)
 if(!grip&&(!session.mode||session.mode>3)&&fieldFloor.y>Math.max(lastY,pos.y)+1.15*strideDistance+.001&&(session.mode||region.worldIndex||highlandDetail(pos.x,pos.z).distance>3.2)){
 // Check beyond this physics tick so a steep hillside cannot become
 // an endless succession of tiny steps.
 const dist=Math.max(.001,Math.hypot(pos.x-lastX,pos.z-lastZ))
 const lowLip=ground&&vy<=0&&fieldFloor.y-lastY<=STEP_HEIGHT&&
 height(pos.x+(pos.x-lastX)*.85/dist,pos.z+(pos.z-lastZ)*.85/dist)<=lastY+STEP_HEIGHT
 if(!lowLip){
 pos.x=lastX;pos.z=lastZ;vx=vz=0
 fieldFloor.y=height(lastX,lastZ)
 }
 }
 let floor=null
 for(const p of localPlatforms()){
 if(!inside(p))continue
 if(p.bottom!==undefined&&lastY+HEAD_HEIGHT<=p.bottom&&pos.y+HEAD_HEIGHT>p.bottom){
 pos.y=p.bottom-HEAD_HEIGHT;vy=0
 }
 const walking=ground&&vy<=0&&(p.road&&Math.abs(lastY-p.y)<.55||p.y>lastY&&canStep(p,lastY))&&fieldFloor.y<=p.y+.02
 if((walking||lastY>=p.y&&pos.y<=p.y)&&(!floor||p.y>floor.y))floor=p
 }
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(!floor&&!ground)floor=gateLanding(lastY)
 if(vy<=0&&(pos.y<=level||grip)&&(!floor||floor.y<level)&&overWater){
 if(surfTime>0){seaFloor.y=level;floor=seaFloor}
 else if(deepWater(pos.x,pos.z)){splash(apex-level);return}
 }
 if(!floor&&(grip||pos.y<=fieldFloor.y||ground===fieldFloor&&vy<=0&&lastY-fieldFloor.y<.19))floor=fieldFloor
 if(floor){
 if(park.flying)park.reset()
 if(!ground&&floor!==seaFloor&&apex-floor.y>=HARD_FALL){pos.y=floor.y;wreck();return}
 finishLanding(floor)
 }else ground=null
 const velocity=Math.hypot(vx,vz)
 if(velocity>.2){
 const angle=Math.atan2(-vx,-vz)-runner.rotation.y
 runner.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*dt*18
 }
 phase+=velocity*dt*1.65
 const swing=ground?Math.sin(phase)*Math.min(velocity*.09,.92):.68+vy*.018
 body.position.y=ground?Math.abs(swing)*.095:0
 body.scale.y=1-.16*impact
 body.rotation.x=Math.atan(grade)*.81-velocity*.015
 body.rotation.z=pivot?.angle?Math.sign(pivot.angle)*Math.sin(pivot.t*Math.PI)*.27:0
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=swing*k;arm.rotation.x=-swing*k
 arm.rotation.z=k*(ground?.1:.86)
 }
 collectRings()
 camY=T.MathUtils.damp(camY,ground?pos.y:Math.max(pos.y-1,Math.min(camY,pos.y+.6)),9,dt)
}
function takeRing(r){
 if(!r.visible)return
 r.visible=false;race.score++;update()
 if(r.area)r.area.found++
 if(race.score===rings.length)toast(region.isles?'All slices collected!':region.rift?'All coins collected!':'All rings collected!')
 if(!session.mode){
 if(!region.isles&&race.score===threshold){portal.reveal();drag=null}
 closet.collect(r);portal.update(closet.counts)
 if(region.isles&&race.score===worlds[2].goal)toast('350 slices · Outer ring charged')
 }
}
function collectRings(){
 if(race.won)return
 const landed=ground&&contact<.36
 const radius=boostJump&&!dash?4:landed?2.85:2.25
 const vertical=dash?4:2.12
 for(const r of rings){
 if(!r.visible||Math.abs(pos.y+1-r.position.y)>vertical)continue
 if((pos.x-r.position.x)**2+(pos.z-r.position.z)**2<=radius*radius)takeRing(r)
 }
}
const chart=document.createElement('canvas')

const radar=$('radar').getContext('2d')
$('map').onclick=()=>{
 const expanded=$('map').classList.toggle('large')
 $('map').setAttribute('aria-expanded',String(expanded))
}
const dashTrail=group(scene)
guide.renderOrder=dashTrail.renderOrder=3
const dotShape=new T.SphereGeometry(.086,8,6)
const dotInk=new T.MeshBasicMaterial({color:0xc38aff,transparent:true,opacity:.52,depthWrite:false})
const dashDots=Array.from({length:14},()=>{
 const dot=new T.Mesh(dotShape,dotInk)
 dashTrail.add(dot)
 return dot
})
// The ghost sweeps out to minimum range during the initial charge grace period.
// Once released it stays in world space, even if the camera turns.
function showDashAim(){
 dashTrail.visible=guide.visible=!!(hover&&abilities.armed==='dash'||dash)&&!race.won
 $('ready').classList.remove('aligned')
 if(!guide.visible)return
 const path=dash||plotDash(abilities.distance,yaw)
 const end=dashPath[path.count]
 guide.rotation.y=path.heading
 const progress=dash?path.count:T.MathUtils.smoothstep(abilities.charge,0,.1)*path.count
 const i=Math.floor(progress)
 guide.position.lerpVectors(dashPath[i],dashPath[Math.min(i+1,path.count)],progress-i)
 // Sample the actual path so dots follow slopes and disappear as we pass them.
 dashDots.forEach((dot,n)=>{
 const t=progress*(n+1)/(dashDots.length+1)
 dot.visible=t>path.index
 if(!dot.visible)return
 const j=Math.floor(t)
 dot.position.lerpVectors(dashPath[j],dashPath[j+1],t-j)
 dot.position.y+=.13
 })
 if(dash)return
 const goal=session.mode&&(hover?.from?.dashTo||route[race.nextGate-1])
 const {x,z}=end
 if(!goal||(!goal.sequence&&goal.required!=='dash'))return
 if(Math.abs(x-goal.x)<goal.w/2&&Math.abs(z-goal.z)<goal.d/2&&end.y>=goal.y){
 $('ready').classList.add('aligned')
 }
}

function hud(){
 document.body.classList.toggle('aiming',!!hover)
 abilities.draw(yaw,chain,surfTime,surfSpan,runIncline())
 drawPowerButton(abilities.armed,flight,abilities.auto)
 const gate=session.mode?gateAt():null
 const compact=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const context={mode:session.mode,gate,won:race.won,ground,flight,boostJump,compact,usingPower:!!(hover||dash)}
 drawPractice(context,{
  nextGate:race.nextGate,surfTime,superKicked,park,
  armed:abilities.armed,stack:abilities.stack,launch:!!ground?.waterStart&&hasLagoon(session.mode),
  attempt:trials.attempt,worldIndex:region.worldIndex,descentLabel:trials.descent.label,
  climbSite:region.isles&&ground?.climbRoute&&sliceAreas[ground.climbRoute]
 })
 showDashAim()
 const pull=drawTarget({gate,pos,yaw,camera,crash,flight})
 const floor=below()
 const surfaceLevel=waterAt(pos.x,pos.z)
 const elevated=ground&&ground!==fieldFloor
 drawFlight(context,{
  deploy,autoChute,vy,swimming,crash,pull,canFly:canFly(),
  y:pos.y,clearance:pos.y-floor,surfaceLevel,
  afloat:deepWater(pos.x,pos.z)&&floor===surfaceLevel,
  terrain:elevated?Math.max(height(pos.x,pos.z),wet(pos.x,pos.z)?surfaceLevel:-Infinity):null
 })
 drawFeedback({crash,flowFlash,action,actionTime,surfTime,runMessage})
 for(const b of bolts){b.o.position.y=b.y+.17*Math.sin(performance.now()*.004);b.o.rotation.y=yaw+.4*Math.sin(performance.now()*.003)}

 drawMap(radar,$('place'),{pos,yaw,flight,large:$('map').classList.contains('large')},
  session.mode?{mode:session.mode,start:race.start,route,nextGate:race.nextGate,total:gateCount()}:{
   atlas:navigation.atlas,here:localArea(),target:trials.descent.target,attempt:trials.attempt,summitStage:race.summitStage,items:abilities.items,
   rings,score:race.score,portalActive:portal.active
  })
}

// Screen-space streaks stay at the periphery and behind all controls.
const wind=document.createElement('canvas')
wind.id='wind'
document.body.prepend(wind)
const air=wind.getContext('2d')
let airflow=0,drift=0
function speedEffects(speed,dt){
 chargeFX.draw(dt,abilities)
 const intensity=T.MathUtils.smoothstep(speed,8.6,17)
 chase.updateLens(dt,{
  speed,intensity,hover,armed:abilities.armed,fraction:abilities.fraction,
  running:surfTime>0,zoom:portal.zoom
 })
 const w=innerWidth,h=innerHeight
 if(wind.width!==w||wind.height!==h){wind.width=w;wind.height=h}
 const previousFlow=airflow
 airflow=T.MathUtils.damp(airflow,intensity,10,dt)
 if(airflow<.005&&previousFlow<.005)return
 air.clearRect(0,0,w,h)
 drift+=dt*(.85+airflow*1.1)
 const cx=w*.5,cy=h*.47
 for(let i=0;i<44;i++){
 const t=(drift*(.78+(i*7%13)/25)+i*.618)%1
 const angle=i*2.4+Math.floor(drift*(.78+(i*7%13)/25)+i*.618)*.83
 const x=Math.cos(angle),y=Math.sin(angle)
 const extent=Math.min(cx/Math.abs(x),h*.5/Math.abs(y))
 const r=extent*(.58+.61*t)
 const length=extent*(.06+airflow*(.08+(i%5)*.025))
 const width=.55+(i%4)*.37
 air.fillStyle='rgba(238,252,255,'+(.62*airflow*Math.sin(t*Math.PI))+')'
 air.beginPath()
 air.moveTo(cx+x*(r-length),cy+y*(r-length))
 air.lineTo(cx+x*r-y*width,cy+y*r+x*width)
 air.lineTo(cx+x*(r+length*.32),cy+y*(r+length*.32))
 air.lineTo(cx+x*r+y*width,cy+y*r-x*width)
 air.fill()
 }
}
let previous=performance.now(),acc=0
function frame(now){
 waterMaterial.uniforms.time.value=now*.001
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 // Paint one fully covered frame before constructing the new scene.
 if(transition.pendingLevel!==null){
 if(transition.wipe<.47){
 transition.wipe=Math.min(.47,transition.wipe+dt)
 drawWipe(transition.wipe)
 requestAnimationFrame(frame)
 return
 }
 const level=transition.pendingLevel
 transition.pendingLevel=null
 build(level)
 transition.pendingGuide=newLesson(level)
 acc=0;transition.wipe=.48
 if(!level&&journey.phase==='tour')startTour()
 }else if(tour.active){advanceTour(dt)}else if(!session.paused){
 acc+=dt
 while(acc>=1/120&&!session.paused){step(1/120);acc-=1/120}
 if(session.mode)$('time').textContent=formatTime(race.elapsed)
 rings.forEach((r,i)=>r.rotation.y=region.isles?yaw+.61*Math.sin(now*.0024+i):region.rift?now*.002+i:Math.sin(now*.002+i)*.76)
 }
 fieldFloor.y=height(pos.x,pos.z)
 let floor=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&p.y<=pos.y&&p.y>floor.y)floor=p
 if(ground===seaFloor)floor=seaFloor
 shadow.visible=!!floor
 if(floor){
 shadow.position.set(pos.x+.1,floor.y+.065,pos.z+.08)
 shadow.scale.set(.55,.39,1)
 }
 const speed=dash?43:park.riding?24:Math.hypot(vx,vz)
 $('speed').textContent=speed.toFixed(1)
 speedEffects(speed,session.paused||portal.cinematic?0:dt)
 const normalFov=camera.fov
 const aim=chase.follow(session.paused?0:dt,{
  pos,camY,yaw,pitch,impact,flight,pull:portal.pull,
  incline:surfTime?(park.riding?park.tilt:Math.atan(grade)):0
 })
 runner.visible=camera.position.distanceTo(aim)>1.18
 portal.draw(session.paused?0:dt,runner,shadow,camera)
 if(tour.active)tour.frame(camera,aim,runner,shadow)
 else if(portal.cutaway)portal.frameCamera(camera)
 else if(portal.pull){camera.fov+=14*portal.pull;camera.updateProjectionMatrix()}
 drawEruption(region.isles,now*.001)
 motionTrail(session.paused?0:dt,surfTime>0&&!crash&&!hover&&!dash)
 tide.draw(now*.001,pos,yaw,surfTime,crash?.burning?crash.time:null)
 const altitude=tour.active?camera.position.y:pos.y
 scene.fog.density=session.mode?T.MathUtils.lerp(session.mode<=3?.0062:.0045,.00245,T.MathUtils.smoothstep(pos.y,40,220)):region.isles?T.MathUtils.lerp(.0068,.00152,T.MathUtils.smoothstep(altitude,60,176)):(region.rift?.00285:.0034)-.0021*T.MathUtils.smoothstep(altitude,60,150)
 waterMaterial.uniforms.mist.value=scene.fog.density
 sky.position.copy(camera.position)
 const focus=tour.active?camera.position:portal.cutaway?portal.root.position:pos
 if(shadowCenter.distanceTo(focus)>24){
 shadowCenter.copy(focus);sun.target.position.copy(focus);sun.position.copy(focus).add(new T.Vector3(-32,65,30));renderer.shadowMap.needsUpdate=true
 }
 hud()
 if(portal.cutaway)dashTrail.visible=guide.visible=false
 drawCelebration(victoryLeft)
 drawWipe(tour.active?tour.wipe:portal.wipe||transition.wipe)
 renderer.render(scene,camera)
 // Obstructions and cinematics only override the lens for this render.
 camera.fov=normalFov
 requestAnimationFrame(frame)
}
const {collectible,platform,flag}=createPlatforms({
 region,coinGeometry,ringGeometry,session,gold,world,rings,areas,platforms,group,blocks,
 box,white,mesh,wood,plank,stone,cream,rand,navy,orange,mint
})
const {roadBridge,smallSpans,speedways}=createRoads({
 platforms,box,blocks,cream,navy,orange,wood,mesh,group,plank,region,areas,trails,height,
 mint,rock,collectible,practice
})
const {castle,waterfront,village}=createSettlements({
 platform,box,blocks,rock,collectible,practice,platforms,flag,region,trails,group,mesh,
 wood,plank,navy,orange,cream,height
})
const {canyon,summit}=createMountain({
 collectible,height,platform,roadBridge,peakX,peakZ,mountainPath,stations,fieldFloor,
 group,blocks,highland,stationDistances,box,navy,mint,orange,breaks,pathLength,wood,
 lowClouds,rand,rock,white
})
const {playground}=createLandmarks({
 waterfront,speedways,smallSpans,region,areas,platform,box,blocks,mint,collectible,
 platforms,practice,flag,mesh,rock,height,wood,orange,trails,castle,canyon,white,regions,
 group,cream,village,summit
})
const {finishMark,gate,gateHoop}=createMarkers({mesh,blocks,white,navy,box,orange,group,mint})
const {slalom,skyRace,canyonBed}=createSkyRaces({
 session,gateHoop,collectible,rings,race,platform,route,box,blocks,orange,gate,mint,
 mesh,white,group,navy,flag
})
const {superCourse,airRelay}=createRelays({
 race,platform,route,group,blocks,box,navy,abilities,gate,orange,mint,white,collectible,
 mesh
})
const {flightSchool,cloudCircuit}=createFlightSchool({
 race,platform,box,blocks,orange,gateHoop,collectible,rings,flag,mesh,white,gate,route
})
const {course}=createCourses({
 platform,box,blocks,mint,collectible,race,platforms,group,orange,navy,mesh,white,gate,
 route,flightSchool,slalom,abilities,cloudCircuit,airRelay,superCourse,skyRace,flag
})
const {field}=createLandscape({
 session,platforms,airSchool,scene,grid,region,heights,rand,regions,peakX,peakZ,alpineHeight,
 canyonBed,fillWater,paving,waterMaterial
})
const {build}=createWorldBuilder({
 closet,trials,abilities,transition,region,grid,wideGrid,localX,localZ,isleAir,riftAir,
 drawEruption,scenery,clouds,tradeClouds,sky,scene,sun,session,$,blocks,bolts,world,
 rings,platforms,areas,trails,sliceAreas,coinAreas,runs,race,route,random,field,lowClouds,
 platform,mountainPath,box,mesh,rock,group,height,practice,rand,collectible,flag,playground,
 cloudBatch,course,park,gate,tide,finishMark,mint,gateCount,navigation,roads,vegetation,
 indexIsles,lightning,chart,wet,traverse,batch,shadowCenter,renderer,portal,update,
 spawn,resume
})
const chase=new FollowCamera(camera,{height,localPlatforms,inside})

startGame()
requestAnimationFrame(frame)

